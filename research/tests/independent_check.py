"""A second checker for singles, written without the referee's code, run over every study reply

Agreement here shows the referee's rulings do not depend on one implementation.

Usage:
    python tests/independent_check.py
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent.parent
sys.path.insert(0, str(HERE))
from lemma_core.grid import parse_grid  # noqa: E402
from lemma_core.referee import judge  # noqa: E402


def cells_of(kind, n):
    n -= 1
    if kind == "row":
        return [n * 9 + c for c in range(9)]
    if kind == "col":
        return [r * 9 + n for r in range(9)]
    br, bc = (n // 3) * 3, (n % 3) * 3
    return [(br + i) * 9 + bc + j for i in range(3) for j in range(3)]


def peers(i):
    r, c = divmod(i, 9)
    s = set(cells_of("row", r + 1)) | set(cells_of("col", c + 1)) | set(cells_of("box", (r // 3) * 3 + c // 3 + 1))
    s.discard(i)
    return s


def can(g, i, d):
    return g[i] == 0 and all(g[p] != d for p in peers(i))


def cell(s):
    m = re.fullmatch(r"\s*r\s*([1-9])\s*c\s*([1-9])\s*", str(s), re.I)
    return (int(m[1]) - 1) * 9 + int(m[2]) - 1


def unit(s):
    m = re.fullmatch(r"\s*(row|r|column|col|c|box|block|b)\s*([1-9])\s*", str(s), re.I)
    kind = {"r": "row", "row": "row", "c": "col", "col": "col", "column": "col", "b": "box", "box": "box", "block": "box"}[m[1].lower()]
    return cells_of(kind, int(m[2]))


def holds(grid, claim):
    g = list(grid)
    for st in claim["steps"]:
        i, d = cell(st["cell"]), int(st["digit"])
        if not can(g, i, d):
            return False
        if st["technique"] == "naked_single":
            if any(can(g, i, e) for e in range(1, 10) if e != d):
                return False
        else:
            u = unit(st["unit"])
            if i not in u or any(can(g, j, d) for j in u if j != i):
                return False
        g[i] = d
    return True


def main():
    pos = {json.loads(l)["id"]: json.loads(l) for l in (HERE / "data" / "positions.jsonl").read_text().splitlines() if l.strip()}
    same = differ = skipped = 0
    for f in sorted((HERE / "results" / "raw").glob("*.jsonl")):
        for line in f.read_text().splitlines():
            r = json.loads(line)
            c, p = r.get("parsed"), pos[r["position_id"]]
            if not isinstance(c, dict) or not c.get("steps") or any(
                s.get("technique") not in ("naked_single", "hidden_single") for s in c["steps"]
            ):
                skipped += 1
                continue
            g, sol = parse_grid(p["grid"]), parse_grid(p["solution"])
            ruling = judge(g, c, sol)
            if ruling.verdict == "malformed":
                skipped += 1
                continue
            try:
                mine = holds(g, c)
            except Exception:
                skipped += 1
                continue
            if mine == (ruling.verdict == "valid"):
                same += 1
            else:
                differ += 1
    print(f"agrees on {same} of {same + differ} single-step claims, differs on {differ}, skipped {skipped}")
    sys.exit(1 if differ else 0)


if __name__ == "__main__":
    main()
