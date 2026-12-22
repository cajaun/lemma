"""Finds proofs in the claim format with the four referee techniques"""
from __future__ import annotations

from .grid import DIGITS, PEERS, UNITS, State, cell_name

LINES = [name for name in UNITS if not name.startswith("box")]
BOXES = [name for name in UNITS if name.startswith("box")]


def single_step(state: State, cell: int) -> dict | None:
    """a step that places the cell's digit right now, preferring a naked single"""
    if state.grid[cell]:
        return None
    cands = state.candidates(cell)
    if len(cands) == 1:
        return {"technique": "naked_single", "cell": cell_name(cell), "digit": next(iter(cands))}
    for d in sorted(cands):
        for unit in sorted(UNITS, key=lambda n: ("box", "row", "col").index(n.split()[0])):
            cells = UNITS[unit]
            if cell not in cells or state.placed_in(unit, d):
                continue
            if all(c == cell or d not in state.candidates(c) for c in cells):
                return {"technique": "hidden_single", "unit": unit, "cell": cell_name(cell), "digit": d}
    return None


def elimination_steps(state: State) -> list[dict]:
    """every locked candidates and naked pair step that removes at least one live candidate"""
    steps = []
    for box in BOXES:
        for line in LINES:
            inter = set(UNITS[box]) & set(UNITS[line])
            if len(inter) != 3:
                continue
            for d in DIGITS:
                for src, dst in ((box, line), (line, box)):
                    if state.placed_in(src, d):
                        continue
                    spots = [c for c in UNITS[src] if d in state.candidates(c)]
                    if not spots or any(c not in inter for c in spots):
                        continue
                    hits = [c for c in UNITS[dst] if c not in inter and d in state.candidates(c)]
                    if hits:
                        steps.append({
                            "technique": "locked_candidates", "digit": d, "from": src, "to": dst,
                            "eliminates": [{"cell": cell_name(c), "digit": d} for c in hits],
                        })
    for unit, cells in UNITS.items():
        open_cells = [c for c in cells if not state.grid[c]]
        for i, a in enumerate(open_cells):
            ca = state.candidates(a)
            if len(ca) != 2:
                continue
            for b in open_cells[i + 1:]:
                if state.candidates(b) != ca:
                    continue
                x, y = sorted(ca)
                hits = [(c, d) for c in open_cells if c not in (a, b) for d in (x, y) if d in state.candidates(c)]
                if hits:
                    steps.append({
                        "technique": "naked_pair", "unit": unit, "cells": [cell_name(a), cell_name(b)],
                        "digits": [x, y],
                        "eliminates": [{"cell": cell_name(c), "digit": d} for c, d in hits],
                    })
    return steps


def apply_elimination(state: State, step: dict) -> State:
    from .grid import parse_cell
    nxt = state.copy()
    for e in step["eliminates"]:
        nxt.eliminated.add((parse_cell(e["cell"]), e["digit"]))
    return nxt


def classify(grid: list[int], cell: int) -> tuple[str, list[dict]] | None:
    """'one' when the cell is a single now, 'two' when one elimination makes it a single"""
    state = State(grid)
    first = single_step(state, cell)
    if first:
        return "one", [first]
    for elim in elimination_steps(state):
        after = apply_elimination(state, elim)
        last = single_step(after, cell)
        if last:
            return "two", [elim, last]
    return None


def claim_for(grid: list[int], cell: int) -> dict | None:
    found = classify(grid, cell)
    if not found:
        return None
    steps = found[1]
    return {"cell": cell_name(cell), "digit": steps[-1]["digit"], "steps": steps}


def solvable_with_ladder(grid: list[int], limit: int = 2000) -> bool:
    """true when singles plus the two elimination techniques finish the grid"""
    from .grid import parse_cell
    state = State(grid)
    for _ in range(limit):
        if all(state.grid):
            return True
        placed = False
        for c in range(81):
            step = single_step(state, c)
            if step:
                state.grid[c] = step["digit"]
                placed = True
                break
        if placed:
            continue
        elims = elimination_steps(state)
        if not elims:
            return False
        state = apply_elimination(state, elims[0])
    return False


def peers_of(cell: int) -> list[int]:
    return PEERS[cell]
