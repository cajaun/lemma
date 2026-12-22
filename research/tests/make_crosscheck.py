"""Writes a corpus of boards and claims with the Python rulings for the TypeScript port to match"""
import copy
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from lemma_core.grid import cell_name, parse_grid  # noqa: E402
from lemma_core.referee import judge  # noqa: E402
from lemma_core.solver import classify  # noqa: E402

rng = random.Random(11)
bank = json.loads((Path(__file__).parent.parent / "data" / "app-puzzles.json").read_text())
JUNK = [None, "x", 3, [], {}, {"cell": "r1c1"}, {"cell": "r1c1", "digit": "7", "steps": "no"},
        {"cell": "r1c1", "digit": 7.0, "steps": [{"technique": "toString", "cell": "r1c1", "digit": 7}]},
        {"cell": "R1 C1", "digit": " 7 ", "steps": [{"technique": ["naked_single"]}]}]


def mutate(claim, grid):
    m = copy.deepcopy(claim)
    step = rng.choice(m["steps"])
    k = rng.randrange(10)
    if k == 0:
        m["digit"] = m["steps"][-1]["digit"] = rng.randint(1, 9)
    elif k == 1 and "digit" in step:
        step["digit"] = rng.choice([rng.randint(0, 10), str(rng.randint(1, 9)), 4.0, True])
    elif k == 2 and "unit" in step:
        step["unit"] = rng.choice(["row", "col", "box", "column", "b", "r"]) + f" {rng.randint(1, 9)}"
    elif k == 3 and "from" in step:
        step["from"], step["to"] = step["to"], step["from"]
    elif k == 4 and "eliminates" in step:
        e = rng.choice(step["eliminates"])
        if isinstance(e, dict):
            e["cell"] = cell_name(rng.randrange(81))
    elif k == 5 and "eliminates" in step:
        step["eliminates"] = [e["cell"] if isinstance(e, dict) else e for e in step["eliminates"]]
    elif k == 6 and "cells" in step:
        step["cells"][0] = cell_name(rng.randrange(81))
    elif k == 7:
        m["steps"] = m["steps"][-1:]
    elif k == 8:
        step["technique"] = rng.choice(["naked_single", "hidden_single", "locked_candidates", "naked_pair"])
    else:
        m["cell"] = cell_name(rng.randrange(81))
    return m


cases = []
for level in bank.values():
    for puzzle, solution in level:
        grid, sol = parse_grid(puzzle), parse_grid(solution)
        # the start position and a midgame board with some right digits filled
        mid = list(grid)
        for c in rng.sample([c for c in range(81) if not grid[c]], k=10):
            mid[c] = sol[c]
        for board in (grid, mid):
            for cell in range(81):
                if board[cell]:
                    continue
                found = classify(board, cell)
                if not found:
                    continue
                claim = {"cell": cell_name(cell), "digit": found[1][-1]["digit"], "steps": found[1]}
                for c in [claim] + [mutate(claim, board) for _ in range(3)]:
                    cases.append({"grid": "".join(map(str, board)), "solution": solution, "claim": c})
        for j in JUNK:
            cases.append({"grid": puzzle, "solution": solution, "claim": j})

for case in cases:
    r = judge(parse_grid(case["grid"]), case["claim"], parse_grid(case["solution"]))
    case["expected"] = {"verdict": r.verdict, "failedStep": r.failed_step, "reason": r.reason}
    found = classify(parse_grid(case["grid"]), next(i for i, ch in enumerate(case["grid"]) if ch == "0"))
    case["classify_first_empty"] = None if not found else {"group": found[0], "steps": found[1]}

Path(sys.argv[1]).write_text(json.dumps(cases))
print(len(cases), "cases")
