"""Builds the AI's moves for the duel and writes them into the app

Each app puzzle gets a pool of claims about its start position. In a duel the app plays the next
claim whose cell is still empty and the on-device referee rules on it against the board as it stands.
When the pool runs dry the app falls back to an honest single it finds itself.

Usage:
    python make_duel_moves.py --model anthropic:claude-sonnet-5-5     # real model moves, needs ANTHROPIC_API_KEY
    python make_duel_moves.py --dev                                   # solver moves plus staged bluffs, no model

Staged bluffs are game content only. They are marked "staged" and the study never reads this file.
"""
from __future__ import annotations

import argparse
import copy
import json
import random
import sys
from pathlib import Path

from lemma_core.grid import cell_name, parse_grid
from lemma_core.providers import make_provider
from lemma_core.referee import judge
from lemma_core.solver import classify

HERE = Path(__file__).parent
APP = HERE.parent / "client"
BANK = APP / "constants" / "puzzles.json"
OUT = APP / "constants" / "duel-moves.json"


def targets(grid: list[int], rng: random.Random, limit: int) -> list[tuple[int, list[dict]]]:
    found = []
    for cell in range(81):
        if grid[cell]:
            continue
        res = classify(grid, cell)
        if res:
            found.append((cell, res[1]))
    rng.shuffle(found)
    # two-step moves first so the AI's harder claims show up early in a game
    found.sort(key=lambda t: -len(t[1]))
    return found[:limit]


def stage_bluff(claim: dict, grid: list[int], rng: random.Random) -> tuple[dict, str]:
    """a claim with one planted flaw of a kind real models make"""
    bluff = copy.deepcopy(claim)
    last = bluff["steps"][-1]
    if len(bluff["steps"]) > 1 and rng.random() < 0.5:
        # skips the elimination the single needs
        bluff["steps"] = bluff["steps"][-1:]
        return bluff, "skipped_elimination"
    if last["technique"] == "hidden_single" and rng.random() < 0.5:
        kind = last["unit"].split()[0]
        others = [u for u in ("row", "col", "box") if u != kind]
        r, c = int(last["cell"][1]), int(last["cell"][3])
        number = {"row": r, "col": c, "box": (r - 1) // 3 * 3 + (c - 1) // 3 + 1}
        new = rng.choice(others)
        last["unit"] = f"{new} {number[new]}"
        return bluff, "wrong_unit"
    if last["technique"] == "hidden_single":
        last["technique"] = "naked_single"
        last.pop("unit", None)
        return bluff, "wrong_technique"
    # a naked single claim with a digit that does not belong
    wrong = rng.choice([d for d in range(1, 10) if d != claim["digit"]])
    bluff["digit"] = wrong
    last["digit"] = wrong
    return bluff, "wrong_digit"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = ap.add_mutually_exclusive_group(required=True)
    group.add_argument("--model", help="anthropic:<model>, openai:<model> or ollama:<model>")
    group.add_argument("--dev", action="store_true")
    ap.add_argument("--per-puzzle", type=int, default=12)
    ap.add_argument("--bluff-share", type=float, default=0.3, help="dev only")
    ap.add_argument("--seed", type=int, default=17)
    args = ap.parse_args()

    rng = random.Random(args.seed)
    bank = json.loads(BANK.read_text())
    provider = make_provider(args.model) if args.model else None
    out = {"source": args.model or "dev", "puzzles": {}}
    tally = {"valid": 0, "other": 0, "staged": 0}

    for level, pairs in bank.items():
        for index, (puzzle, solution) in enumerate(pairs):
            grid, sol = parse_grid(puzzle), parse_grid(solution)
            moves = []
            for cell, steps in targets(grid, rng, args.per_puzzle):
                claim = {"cell": cell_name(cell), "digit": steps[-1]["digit"], "steps": steps}
                if provider:
                    reply = provider.ask(grid, claim["cell"], "reasoning_first")
                    parsed = reply.get("parsed")
                    if not isinstance(parsed, dict):
                        continue
                    claim = {"cell": claim["cell"], "digit": parsed.get("digit"), "steps": parsed.get("steps")}
                    source = args.model
                    staged = None
                elif rng.random() < args.bluff_share:
                    claim, staged = stage_bluff(claim, grid, rng)
                    source = "staged"
                else:
                    source, staged = "solver", None
                ruling = judge(grid, claim, sol)
                if ruling.verdict == "malformed":
                    continue
                tally["staged" if staged else ("valid" if ruling.verdict == "valid" else "other")] += 1
                moves.append({"source": source, "staged": staged, **claim, "start_verdict": ruling.verdict})
            out["puzzles"][puzzle] = moves
            print(f"{level} {index + 1}/{len(pairs)}: {len(moves)} moves", file=sys.stderr)

    OUT.write_text(json.dumps(out, separators=(",", ":")))
    print(f"wrote {OUT} {tally}", file=sys.stderr)


if __name__ == "__main__":
    main()
