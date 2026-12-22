"""The referee replays a claimed move step by step and reports the first step that does not hold

A claim names a target cell and digit and lists the steps that prove it:

    {
      "cell": "r3c5",
      "digit": 7,
      "steps": [
        {"technique": "locked_candidates", "digit": 4, "from": "box 2", "to": "row 1",
         "eliminates": [{"cell": "r1c7", "digit": 4}, {"cell": "r1c8", "digit": 4}]},
        {"technique": "hidden_single", "unit": "row 3", "cell": "r3c5", "digit": 7}
      ]
    }

Step techniques:
  naked_single       {cell, digit}            every other digit is ruled out in the cell
  hidden_single      {unit, cell, digit}      no other cell in the unit can take the digit
  locked_candidates  {digit, from, to, eliminates}
                     eliminates lists cells or {"cell", "digit"} pairs
                     inside `from` the digit only fits where it meets `to`,
                     so the rest of `to` loses the digit (pointing and claiming)
  naked_pair         {unit, cells, digits, eliminates}
                     two cells in the unit can only hold the same two digits,
                     so the rest of the unit loses those digits;
                     eliminates lists {"cell", "digit"} pairs

Singles place their digit, so later steps see it. The last step must be a single that
places the claimed digit in the claimed cell.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

from .grid import UNITS, DIGITS, State, cell_name, parse_cell, parse_unit

TECHNIQUES = ("naked_single", "hidden_single", "locked_candidates", "naked_pair")


@dataclass
class Ruling:
    # valid, invalid, wrong_digit or malformed
    verdict: str
    # index of the first step that failed, or None
    failed_step: int | None = None
    # a short code for why it failed
    reason: str | None = None
    detail: str | None = None

    def to_dict(self):
        return asdict(self)


class _Fail(Exception):
    def __init__(self, reason: str, detail: str = ""):
        super().__init__(reason)
        self.reason = reason
        self.detail = detail


class _Malformed(Exception):
    pass


def _digit(value) -> int:
    # JSON readers differ on 7 and 7.0 so a whole number in either form counts
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        raise _Malformed(f"digit must be 1-9, got {value!r}")
    try:
        d = int(value)
    except ValueError:
        raise _Malformed(f"digit must be 1-9, got {value!r}") from None
    if d not in DIGITS:
        raise _Malformed(f"digit must be 1-9, got {value!r}")
    return d


def _field(step: dict, key: str):
    if key not in step:
        raise _Malformed(f"step is missing {key!r}")
    return step[key]


def _cell(value) -> int:
    try:
        return parse_cell(value)
    except ValueError as e:
        raise _Malformed(str(e)) from None


def _unit(value) -> str:
    try:
        return parse_unit(value)
    except ValueError as e:
        raise _Malformed(str(e)) from None


def _place(state: State, cell: int, digit: int):
    state.grid[cell] = digit


def _naked_single(state: State, step: dict):
    cell = _cell(_field(step, "cell"))
    digit = _digit(_field(step, "digit"))
    if state.grid[cell]:
        raise _Fail("cell_filled", f"{cell_name(cell)} already holds {state.grid[cell]}")
    cands = state.candidates(cell)
    if digit not in cands:
        raise _Fail("digit_ruled_out", f"{digit} cannot go in {cell_name(cell)}")
    if cands != {digit}:
        others = sorted(cands - {digit})
        raise _Fail("not_a_single", f"{cell_name(cell)} can still take {others}")
    _place(state, cell, digit)
    return cell, digit


def _hidden_single(state: State, step: dict):
    unit = _unit(_field(step, "unit"))
    cell = _cell(_field(step, "cell"))
    digit = _digit(_field(step, "digit"))
    if cell not in UNITS[unit]:
        raise _Fail("cell_not_in_unit", f"{cell_name(cell)} is not in {unit}")
    if state.grid[cell]:
        raise _Fail("cell_filled", f"{cell_name(cell)} already holds {state.grid[cell]}")
    if state.placed_in(unit, digit):
        raise _Fail("digit_present_in_unit", f"{unit} already has a {digit}")
    if digit not in state.candidates(cell):
        raise _Fail("digit_ruled_out", f"{digit} cannot go in {cell_name(cell)}")
    rivals = [c for c in UNITS[unit] if c != cell and digit in state.candidates(c)]
    if rivals:
        raise _Fail("not_a_single", f"{digit} could also go in {', '.join(cell_name(c) for c in rivals)}")
    _place(state, cell, digit)
    return cell, digit


def _locked_candidates(state: State, step: dict):
    digit = _digit(_field(step, "digit"))
    src = _unit(_field(step, "from"))
    dst = _unit(_field(step, "to"))
    targets = _field(step, "eliminates")
    if not isinstance(targets, list) or not targets:
        raise _Malformed("eliminates must be a non-empty list of cells")
    # each entry is a cell name or a {cell, digit} pair whose digit matches the step
    cells = []
    for t in targets:
        if isinstance(t, dict):
            if _digit(_field(t, "digit")) != digit:
                raise _Fail("elimination_outside_pattern", f"locked candidates on {digit} cannot remove {t.get('digit')}")
            cells.append(_cell(_field(t, "cell")))
        else:
            cells.append(_cell(t))
    src_is_box = src.startswith("box")
    if src_is_box == dst.startswith("box"):
        raise _Fail("units_do_not_intersect", f"{src} and {dst} must be one box and one row or column")
    inter = set(UNITS[src]) & set(UNITS[dst])
    if len(inter) != 3:
        raise _Fail("units_do_not_intersect", f"{src} and {dst} do not share three cells")
    if state.placed_in(src, digit):
        raise _Fail("digit_present_in_unit", f"{src} already has a {digit}")
    spots = [c for c in UNITS[src] if digit in state.candidates(c)]
    if not spots:
        raise _Fail("no_candidates", f"{digit} has no place left in {src}")
    outside = [c for c in spots if c not in inter]
    if outside:
        raise _Fail("candidate_outside_intersection",
                    f"{digit} can still go in {', '.join(cell_name(c) for c in outside)} inside {src}")
    for c in cells:
        if c not in UNITS[dst] or c in inter:
            raise _Fail("elimination_outside_pattern", f"{cell_name(c)} is not in {dst} outside {src}")
        if state.grid[c]:
            raise _Fail("cell_filled", f"{cell_name(c)} already holds {state.grid[c]}")
    for c in cells:
        state.eliminated.add((c, digit))
    return None


def _naked_pair(state: State, step: dict):
    unit = _unit(_field(step, "unit"))
    pair = _field(step, "cells")
    digits = _field(step, "digits")
    targets = _field(step, "eliminates")
    if not isinstance(pair, list) or len(pair) != 2:
        raise _Malformed("cells must list two cells")
    if not isinstance(digits, list) or len(digits) != 2:
        raise _Malformed("digits must list two digits")
    if not isinstance(targets, list) or not targets:
        raise _Malformed("eliminates must be a non-empty list")
    a, b = (_cell(c) for c in pair)
    x, y = (_digit(d) for d in digits)
    if a == b or x == y:
        raise _Malformed("a pair needs two different cells and two different digits")
    elims = []
    for t in targets:
        if not isinstance(t, dict):
            raise _Malformed("each elimination must be {cell, digit}")
        elims.append((_cell(_field(t, "cell")), _digit(_field(t, "digit"))))
    for c in (a, b):
        if c not in UNITS[unit]:
            raise _Fail("cell_not_in_unit", f"{cell_name(c)} is not in {unit}")
        if state.grid[c]:
            raise _Fail("cell_filled", f"{cell_name(c)} already holds {state.grid[c]}")
        extra = state.candidates(c) - {x, y}
        if extra:
            raise _Fail("pair_has_other_candidates", f"{cell_name(c)} can also take {sorted(extra)}")
        if not state.candidates(c):
            raise _Fail("no_candidates", f"{cell_name(c)} has no candidates")
    for c, d in elims:
        if c not in UNITS[unit] or c in (a, b) or d not in (x, y):
            raise _Fail("elimination_outside_pattern", f"{d} in {cell_name(c)} does not follow from the pair")
        if state.grid[c]:
            raise _Fail("cell_filled", f"{cell_name(c)} already holds {state.grid[c]}")
    for c, d in elims:
        state.eliminated.add((c, d))
    return None


_STEPS = {
    "naked_single": _naked_single,
    "hidden_single": _hidden_single,
    "locked_candidates": _locked_candidates,
    "naked_pair": _naked_pair,
}


def judge(grid: list[int], claim: dict, solution: list[int] | None = None) -> Ruling:
    """rules on a claim against the position it was made on"""
    try:
        if not isinstance(claim, dict):
            raise _Malformed("claim must be an object")
        target = _cell(_field(claim, "cell"))
        digit = _digit(_field(claim, "digit"))
        steps = _field(claim, "steps")
        if not isinstance(steps, list) or not steps:
            raise _Malformed("steps must be a non-empty list")
        for step in steps:
            if not isinstance(step, dict):
                raise _Malformed("each step must be an object")
            if not isinstance(step.get("technique"), str) or step.get("technique") not in _STEPS:
                raise _Malformed(f"unknown technique {step.get('technique')!r}")
        last = steps[-1]
        if last["technique"] not in ("naked_single", "hidden_single"):
            raise _Malformed("the last step must be a single that places the claimed digit")
        if _cell(_field(last, "cell")) != target or _digit(_field(last, "digit")) != digit:
            raise _Malformed("the last step must place the claimed digit in the claimed cell")
        if grid[target]:
            raise _Malformed(f"{cell_name(target)} is not empty")
    except _Malformed as e:
        return Ruling("malformed", None, "malformed", str(e))

    wrong = solution is not None and solution[target] != digit
    state = State(grid)
    for i, step in enumerate(steps):
        try:
            _STEPS[step["technique"]](state, step)
        except _Malformed as e:
            return Ruling("malformed", i, "malformed", str(e))
        except _Fail as e:
            return Ruling("wrong_digit" if wrong else "invalid", i, e.reason, e.detail)
    if wrong:
        # sound steps cannot place a wrong digit so this only happens on a broken puzzle
        return Ruling("wrong_digit", None, "unsound", "the steps hold but the digit disagrees with the solution")
    return Ruling("valid")
