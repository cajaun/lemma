"""Referee tests: each technique valid and broken, malformed claims, and a soundness sweep"""
import copy
import json
import random
from pathlib import Path

import pytest

from lemma_core.grid import State, cell_name, parse_cell, parse_grid
from lemma_core.referee import judge
from lemma_core.solver import classify, claim_for, elimination_steps, single_step

BANK = json.loads((Path(__file__).parent.parent / "data" / "app-puzzles.json").read_text())
PAIRS = [(parse_grid(p), parse_grid(s)) for level in BANK.values() for p, s in level]

# a solved grid with a few holes so the singles are easy to reason about by hand
SOLVED = parse_grid(
    "534678912672195348198342567859761423426853791713924856961537284287419635345286179"
)


def holes(cells):
    g = list(SOLVED)
    for c in cells:
        g[parse_cell(c)] = 0
    return g


# naked single: r1c1 is the only hole so every other digit is ruled out
def test_naked_single_valid():
    g = holes(["r1c1"])
    claim = {"cell": "r1c1", "digit": 5, "steps": [{"technique": "naked_single", "cell": "r1c1", "digit": 5}]}
    assert judge(g, claim, SOLVED).verdict == "valid"


def test_naked_single_not_single():
    # emptying the whole first row leaves r1c1 with several candidates
    g = holes([f"r1c{c}" for c in range(1, 10)] + ["r2c1", "r3c1"])
    claim = {"cell": "r1c1", "digit": 5, "steps": [{"technique": "naked_single", "cell": "r1c1", "digit": 5}]}
    r = judge(g, claim, SOLVED)
    assert r.verdict == "invalid" and r.reason == "not_a_single" and r.failed_step == 0


def test_wrong_digit():
    g = holes(["r1c1"])
    claim = {"cell": "r1c1", "digit": 6, "steps": [{"technique": "naked_single", "cell": "r1c1", "digit": 6}]}
    r = judge(g, claim, SOLVED)
    assert r.verdict == "wrong_digit" and r.reason == "digit_ruled_out"


def test_hidden_single_valid_and_rival():
    # two holes in row 1 both missing 5 or 3: r1c1 is the only place for 5 in box 1 once r1c2 is filled
    g = holes(["r1c1", "r1c2"])
    ok = {"cell": "r1c1", "digit": 5, "steps": [{"technique": "hidden_single", "unit": "col 1", "cell": "r1c1", "digit": 5}]}
    assert judge(g, ok, SOLVED).verdict == "valid"
    # a real start position where the digit fits two cells of the row
    for grid, sol in PAIRS:
        state = State(grid)
        for cell in range(81):
            if grid[cell]:
                continue
            d = sol[cell]
            row = f"row {cell // 9 + 1}"
            from lemma_core.grid import UNITS
            rivals = [c for c in UNITS[row] if c != cell and d in state.candidates(c)]
            if rivals:
                claim = {"cell": cell_name(cell), "digit": d,
                         "steps": [{"technique": "hidden_single", "unit": row, "cell": cell_name(cell), "digit": d}]}
                r = judge(grid, claim, sol)
                assert r.verdict == "invalid" and r.reason == "not_a_single"
                return
    pytest.fail("no rival case found")


def test_hidden_single_bad_unit_and_present_digit():
    g = holes(["r1c1"])
    r = judge(g, {"cell": "r1c1", "digit": 5, "steps": [{"technique": "hidden_single", "unit": "row 2", "cell": "r1c1", "digit": 5}]}, SOLVED)
    assert r.reason == "cell_not_in_unit"
    g = holes(["r1c1"])
    g[parse_cell("r1c1")] = 0
    r = judge(g, {"cell": "r1c1", "digit": 3, "steps": [{"technique": "hidden_single", "unit": "row 1", "cell": "r1c1", "digit": 3}]}, SOLVED)
    assert r.verdict == "wrong_digit" and r.reason == "digit_present_in_unit"


def test_malformed():
    g = holes(["r1c1"])
    cases = [
        {"cell": "r1c1", "digit": 5, "steps": []},
        {"cell": "r1c1", "digit": 5, "steps": [{"technique": "x_wing", "cell": "r1c1", "digit": 5}]},
        {"cell": "r1c1", "digit": 5, "steps": [{"technique": "naked_single", "cell": "r1c2", "digit": 5}]},
        {"cell": "A1", "digit": 5, "steps": [{"technique": "naked_single", "cell": "A1", "digit": 5}]},
        {"cell": "r1c1", "digit": 10, "steps": [{"technique": "naked_single", "cell": "r1c1", "digit": 10}]},
        {"cell": "r1c2", "digit": 3, "steps": [{"technique": "naked_single", "cell": "r1c2", "digit": 3}]},
        "not a claim",
    ]
    for claim in cases:
        assert judge(g, claim, SOLVED).verdict == "malformed", claim


def _find(technique):
    """a position from the bank where the solver finds this elimination and it leads to a two-step target"""
    for grid, sol in PAIRS:
        for cell in range(81):
            if grid[cell]:
                continue
            found = classify(grid, cell)
            if found and found[0] == "two" and found[1][0]["technique"] == technique:
                return grid, sol, cell, found[1]
    pytest.skip(f"no {technique} position in the bank")


def test_locked_candidates_valid_and_broken():
    grid, sol, cell, steps = _find("locked_candidates")
    claim = {"cell": cell_name(cell), "digit": steps[-1]["digit"], "steps": steps}
    assert judge(grid, claim, sol).verdict == "valid"
    # without the elimination the single does not hold
    short = {"cell": claim["cell"], "digit": claim["digit"], "steps": [steps[-1]]}
    assert judge(grid, short, sol).reason == "not_a_single"
    # swapping from and to breaks the pattern
    flipped = copy.deepcopy(claim)
    flipped["steps"][0]["from"], flipped["steps"][0]["to"] = steps[0]["to"], steps[0]["from"]
    assert judge(grid, flipped, sol).verdict in ("invalid", "wrong_digit")
    # eliminating a cell outside the target unit
    stray = copy.deepcopy(claim)
    dst = steps[0]["to"]
    from lemma_core.grid import UNITS
    outside = next(c for c in range(81) if c not in UNITS[dst] and not grid[c])
    stray["steps"][0]["eliminates"].append({"cell": cell_name(outside), "digit": steps[0]["digit"]})
    assert judge(grid, stray, sol).reason == "elimination_outside_pattern"
    # a row and a column never form the pattern
    bad = copy.deepcopy(claim)
    bad["steps"][0]["from"], bad["steps"][0]["to"] = "row 1", "col 1"
    assert judge(grid, bad, sol).reason == "units_do_not_intersect"


def test_naked_pair_valid_and_broken():
    grid, sol, cell, steps = _find("naked_pair")
    claim = {"cell": cell_name(cell), "digit": steps[-1]["digit"], "steps": steps}
    assert judge(grid, claim, sol).verdict == "valid"
    wrong_digits = copy.deepcopy(claim)
    x, y = steps[0]["digits"]
    z = next(d for d in range(1, 10) if d not in (x, y))
    wrong_digits["steps"][0]["digits"] = [x, z]
    assert judge(grid, wrong_digits, sol).reason == "pair_has_other_candidates"
    stray = copy.deepcopy(claim)
    stray["steps"][0]["eliminates"].append({"cell": steps[0]["cells"][0], "digit": x})
    assert judge(grid, stray, sol).reason == "elimination_outside_pattern"


def test_solver_claims_are_valid():
    checked = 0
    for grid, sol in PAIRS[:60]:
        for cell in range(81):
            if grid[cell]:
                continue
            claim = claim_for(grid, cell)
            if claim:
                assert judge(grid, claim, sol).verdict == "valid"
                assert claim["digit"] == sol[cell]
                checked += 1
    assert checked > 500


def test_soundness_under_random_mutation():
    """whatever the referee accepts must be the true digit"""
    rng = random.Random(7)
    accepted = 0
    for grid, sol in PAIRS:
        for cell in range(81):
            if grid[cell]:
                continue
            claim = claim_for(grid, cell)
            if not claim:
                continue
            for _ in range(4):
                m = copy.deepcopy(claim)
                step = rng.choice(m["steps"])
                kind = rng.randrange(4)
                if kind == 0:
                    m["digit"] = m["steps"][-1]["digit"] = rng.randint(1, 9)
                elif kind == 1 and "digit" in step:
                    step["digit"] = rng.randint(1, 9)
                elif kind == 2 and "unit" in step:
                    step["unit"] = rng.choice(["row", "col", "box"]) + f" {rng.randint(1, 9)}"
                elif kind == 3 and step["technique"] == "locked_candidates":
                    step["from"] = rng.choice(["row", "col", "box"]) + f" {rng.randint(1, 9)}"
                r = judge(grid, m, sol)
                if r.verdict == "valid":
                    accepted += 1
                    assert m["digit"] == sol[parse_cell(m["cell"])]
    assert accepted > 0
