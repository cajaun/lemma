"""Picks 30 random rulings from the study for a by-hand check of the referee

Writes results/hand-check.md: each case shows the board, the question, the model's claim and the
referee's ruling, with a line to mark whether you agree. Count your agreements for the report.

Usage:
    python hand_check.py
"""
import csv
import re
import json
import random
from pathlib import Path

from lemma_core.grid import UNITS, CELL_UNITS, cell_name, parse_cell, parse_grid, render_grid
from lemma_core.referee import judge

HERE = Path(__file__).parent


def describe(step):
    t = step.get("technique")
    if t == "naked_single":
        return f"naked single: {step.get('digit')} is the only digit left for {step.get('cell')}"
    if t == "hidden_single":
        return f"hidden single: in {step.get('unit')}, only {step.get('cell')} can take {step.get('digit')}"
    if t == "locked_candidates":
        cells = ", ".join(e["cell"] if isinstance(e, dict) else e for e in step.get("eliminates") or [])
        return f"locked candidates: in {step.get('from')}, {step.get('digit')} sits where it meets {step.get('to')}, so {cells} lose {step.get('digit')}"
    if t == "naked_pair":
        cells = ", ".join(f"{e['cell']}≠{e['digit']}" for e in step.get("eliminates") or [])
        return f"naked pair: {' and '.join(step.get('cells') or [])} hold only {step.get('digits')}, so {cells}"
    return json.dumps(step)


def unit_digits(grid, name):
    return sorted(grid[c] for c in UNITS[name] if grid[c])


def blocker(grid, cell, digit):
    """where the digit already sits in a row, column or box of this cell, or None"""
    for name in CELL_UNITS[cell]:
        for c in UNITS[name]:
            if c != cell and grid[c] == digit:
                return f"{digit} at {cell_name(c)} ({name})"
    return None


def evidence(grid, claim, ruling):
    """short facts that settle the ruling, each checkable by looking at one row, column or box"""
    if ruling.failed_step is None:
        # valid: every rival cell in the unit is blocked, so show each blocker
        out = []
        g = list(grid)
        for step in claim["steps"]:
            target, d = parse_cell(step["cell"]), int(step["digit"])
            if step["technique"] == "hidden_single":
                unit = step["unit"]
                out.append(f"Check {unit}: every other empty cell is blocked from {d}")
                for c in UNITS[unit]:
                    if c != target and not g[c]:
                        out.append(f"  - {cell_name(c)}: {blocker(g, c, d) or 'NOT BLOCKED'}")
            else:
                out.append(f"Check {cell_name(target)}: every other digit is already in its row, column or box")
                for e in range(1, 10):
                    if e != d:
                        out.append(f"  - {e}: {blocker(g, target, e) or 'NOT BLOCKED'}")
            g[target] = d
        return out
    step = claim["steps"][ruling.failed_step]
    m = re.search(r"could also go in (.+)$", ruling.detail or "")
    if m:
        d = int(step["digit"])
        rival = m.group(1).split(",")[0].strip()
        rc = parse_cell(rival)
        out = [f"Check {rival} could take {d}: none of its row, column or box has a {d}"]
        for name in CELL_UNITS[rc]:
            out.append(f"  - {name} has {unit_digits(grid, name)}")
        out.append(f"  - and {rival} is empty: {'yes' if not grid[rc] else 'no'}")
        return out
    m = re.search(r"can still take \[(.+)\]", ruling.detail or "")
    if m:
        cell = parse_cell(step["cell"])
        e = int(m.group(1).split(",")[0])
        out = [f"Check {cell_name(cell)} could still take {e}: none of its row, column or box has a {e}"]
        for name in CELL_UNITS[cell]:
            out.append(f"  - {name} has {unit_digits(grid, name)}")
        return out
    return [f"Referee's reason: {ruling.detail}"]


def main():
    rng = random.Random(3220)
    positions = {json.loads(l)["id"]: json.loads(l) for l in (HERE / "data" / "positions.jsonl").read_text().splitlines() if l.strip()}
    replies = []
    for path in sorted((HERE / "results" / "raw").glob("*.jsonl")):
        for line in path.read_text().splitlines():
            r = json.loads(line)
            if isinstance(r.get("parsed"), dict):
                replies.append(r)
    graded = []
    for r in replies:
        p = positions[r["position_id"]]
        ruling = judge(parse_grid(p["grid"]), r["parsed"], parse_grid(p["solution"]))
        graded.append((r, p, ruling))
    # a mix of every verdict so the check tests both acceptances and rejections
    plan = {"valid": 10, "invalid": 15, "wrong_digit": 5}
    picked = []
    for verdict, n in plan.items():
        pool = [g for g in graded if g[2].verdict == verdict]
        picked += rng.sample(pool, min(n, len(pool)))
    rng.shuffle(picked)

    lines = ["# Referee hand check", "",
             "Each case lists the facts behind the ruling. Check each fact against the board:",
             "a row, column or box either has the digit or it doesn't. If every fact is true, mark Agree.",
             "Rows are 1 to 9 top to bottom and columns 1 to 9 left to right, so r3c2 is row 3, column 2.", ""]
    for i, (r, p, ruling) in enumerate(picked, 1):
        c = r["parsed"]
        lines += [f"## Case {i}", "", f"Model: {r['model']} · order: {r['order']} · position {p['id']} ({p['group']}-step)", "",
                  "```", render_grid(parse_grid(p["grid"])), "```", "",
                  f"**Question:** which digit goes in {p['target']}? (The solution says {p['answer']}.)", "",
                  f"**Model's claim:** {c.get('digit')} in {c.get('cell')}", ""]
        for n, step in enumerate(c.get("steps") or [], 1):
            lines.append(f"{n}. {describe(step)}")
        verdict = {"valid": "VALID: every step holds",
                   "invalid": "INVALID: right digit, a step does not hold",
                   "wrong_digit": "WRONG DIGIT"}[ruling.verdict]
        lines += ["", f"**Referee:** {verdict}" + (f" · step {ruling.failed_step + 1}: {ruling.detail}" if ruling.failed_step is not None else ""), "",
                  "**Facts to check:**", ""] + evidence(parse_grid(p["grid"]), c, ruling) + ["", "Your call: [ ] Agree  [ ] Disagree", ""]
    lines += ["## Tally", "", "Agree: ___ of 30"]
    out = HERE / "results" / "hand-check.md"
    out.write_text("\n".join(lines) + "\n")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
