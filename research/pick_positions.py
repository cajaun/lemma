"""Picks the study positions: one target cell per puzzle, half one-step and half two-step

one-step  the target is a naked or hidden single in the position as given
two-step  the target is not a single yet, and one locked candidates or naked pair step makes it one

Usage:
    python pick_positions.py --kaggle sudoku-3m.csv          # the dataset the proposal cites
    python pick_positions.py                                 # falls back to generated puzzles

Download the Kaggle file with:
    kaggle datasets download radcliffe/3-million-sudoku-puzzles-with-ratings --unzip
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import sys
from pathlib import Path

from lemma_core.generate import make_puzzle
from lemma_core.grid import cell_name, parse_grid
from lemma_core.referee import judge
from lemma_core.solver import classify

HERE = Path(__file__).parent


def kaggle_puzzles(path: Path, rng: random.Random, sample: int):
    """reads a random sample of rows so the picks are not all from the top of the file"""
    with path.open() as f:
        rows = list(csv.DictReader(f))
    rng.shuffle(rows)
    for row in rows[:sample]:
        yield {
            "source": "kaggle:radcliffe/3-million-sudoku-puzzles-with-ratings",
            "source_id": row.get("id"),
            "rating": row.get("difficulty"),
            "grid": parse_grid(row["puzzle"]),
            "solution": parse_grid(row["solution"]),
        }


def generated_puzzles(rng: random.Random):
    n = 0
    while True:
        grid, solution = make_puzzle(rng)
        n += 1
        yield {"source": "generated", "source_id": f"gen-{n}", "rating": None, "grid": grid, "solution": solution}


def pick(puzzles, per_group: int, rng: random.Random):
    groups = {"one": [], "two": []}
    seen = 0
    for p in puzzles:
        seen += 1
        empty = [c for c in range(81) if not p["grid"][c]]
        rng.shuffle(empty)
        found = {"one": None, "two": None}
        for cell in empty:
            result = classify(p["grid"], cell)
            if result and found[result[0]] is None:
                found[result[0]] = (cell, result[1])
            if found["one"] and found["two"]:
                break
        # two-step targets are rarer so a puzzle goes there first when both groups have room
        for group in ("two", "one"):
            if found[group] and len(groups[group]) < per_group:
                cell, steps = found[group]
                claim = {"cell": cell_name(cell), "digit": steps[-1]["digit"], "steps": steps}
                assert judge(p["grid"], claim, p["solution"]).verdict == "valid"
                groups[group].append({
                    "group": group,
                    "source": p["source"],
                    "source_id": p["source_id"],
                    "rating": p["rating"],
                    "grid": "".join(map(str, p["grid"])),
                    "solution": "".join(map(str, p["solution"])),
                    "target": cell_name(cell),
                    "answer": steps[-1]["digit"],
                    "reference": claim,
                })
                break
        if all(len(v) >= per_group for v in groups.values()):
            break
        if seen % 25 == 0:
            print(f"  {seen} puzzles read, one-step {len(groups['one'])}, two-step {len(groups['two'])}", file=sys.stderr)
    return groups["one"] + groups["two"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--kaggle", type=Path, help="path to the Kaggle CSV")
    ap.add_argument("--per-group", type=int, default=100)
    ap.add_argument("--sample", type=int, default=20000, help="Kaggle rows to consider")
    ap.add_argument("--seed", type=int, default=3220)
    ap.add_argument("--out", type=Path, default=HERE / "data" / "positions.jsonl")
    args = ap.parse_args()

    rng = random.Random(args.seed)
    puzzles = kaggle_puzzles(args.kaggle, rng, args.sample) if args.kaggle else generated_puzzles(rng)
    if not args.kaggle:
        print("no --kaggle file given, using generated puzzles", file=sys.stderr)
    positions = pick(puzzles, args.per_group, rng)
    for i, pos in enumerate(positions):
        pos["id"] = f"p{i + 1:03d}"
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w") as f:
        for pos in positions:
            f.write(json.dumps(pos) + "\n")
    counts = {g: sum(p["group"] == g for p in positions) for g in ("one", "two")}
    print(f"wrote {len(positions)} positions to {args.out} {counts}", file=sys.stderr)


if __name__ == "__main__":
    main()
