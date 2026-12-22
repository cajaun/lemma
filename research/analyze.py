"""Rules on every saved reply and reports the study numbers with 95% intervals

For each model, order and group:
  answer accuracy      share of replies with the right digit
  verified share       of the right digits, the share whose steps all hold
  misapplied share     of the right digits, the share with a named technique that does not hold
  malformed share      share of replies the referee could not read
  order kept           share of replies that put the keys in the asked order

Intervals come from resampling positions 2000 times. The two comparisons the proposal asks for
(two-step minus one-step, reasoning-first minus answer-first) resample positions the same way,
pairing the two orders on the same positions.

Usage:
    python analyze.py                  # results/raw
    python analyze.py --pilot          # results/pilot
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import statistics
import time
from collections import defaultdict
from pathlib import Path

from lemma_core.grid import parse_cell, parse_grid
from lemma_core.grid import State, cell_name
from lemma_core.referee import judge
from lemma_core.solver import claim_for

HERE = Path(__file__).parent
REPS = 2000

# list prices in usd per million tokens checked december 2026 from the provider pricing pages
PRICES = {
    "anthropic:claude-sonnet-5-5": (2.00, 10.00),
    "openai:gpt-5.6-terra": (2.00, 12.00),
    "openai:gpt-5.6-luna": (0.20, 1.20),
}


def baselines(positions: dict) -> list[dict]:
    # two non llm answers for every position judged by the same referee
    rows = []
    for pos in positions.values():
        grid, sol = parse_grid(pos["grid"]), parse_grid(pos["solution"])
        target = parse_cell(pos["target"])
        # the csp solver searches the four techniques for a proof of the target cell
        start = time.perf_counter()
        claim = claim_for(grid, target)
        took = time.perf_counter() - start
        rows.append({"method": "csp solver", "group": pos["group"], "claim": claim, "seconds": took})
        # the naive guess takes the lowest digit left in the cell and calls it a naked single
        start = time.perf_counter()
        low = min(State(grid).candidates(target))
        guess = {"cell": cell_name(target), "digit": low,
                 "steps": [{"technique": "naked_single", "cell": cell_name(target), "digit": low}]}
        took = time.perf_counter() - start
        rows.append({"method": "naive guess", "group": pos["group"], "claim": guess, "seconds": took})
        for row in rows[-2:]:
            row["correct"] = row["claim"] is not None and row["claim"]["digit"] == sol[target]
            row["verdict"] = judge(grid, row["claim"], sol).verdict if row["claim"] else "malformed"
    return rows


def costs(raw_dir: Path) -> dict:
    # tokens and seconds per call read from the saved replies
    out = defaultdict(lambda: {"calls": 0, "input": 0, "output": 0, "latency": []})
    for path in sorted(raw_dir.glob("*.jsonl")):
        for line in path.read_text().splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            usage = rec.get("usage") or {}
            m = out[rec["model"]]
            m["calls"] += 1
            m["input"] += usage.get("input_tokens", 0)
            m["output"] += usage.get("output_tokens", 0)
            if rec.get("latency_s") is not None:
                m["latency"].append(rec["latency_s"])
    return out


def load(raw_dir: Path, positions: dict) -> list[dict]:
    rows = []
    for path in sorted(raw_dir.glob("*.jsonl")):
        for line in path.read_text().splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            pos = positions[rec["position_id"]]
            grid, sol = parse_grid(pos["grid"]), parse_grid(pos["solution"])
            claim = rec.get("parsed")
            target = parse_cell(pos["target"])
            digit = None
            if isinstance(claim, dict):
                try:
                    digit = int(claim.get("digit"))
                except (TypeError, ValueError):
                    digit = None
            ruling = judge(grid, claim, sol) if claim is not None else None
            # an answer about some other cell does not answer the question
            if isinstance(claim, dict) and str(claim.get("cell", "")).strip().lower().replace(" ", "") != pos["target"]:
                from lemma_core.referee import Ruling
                ruling = Ruling("malformed", None, "wrong_cell", f"asked about {pos['target']}")
                digit = None
            verdict = ruling.verdict if ruling else "malformed"
            asked = ["cell", "digit", "steps"] if rec["order"] == "answer_first" else ["cell", "steps", "digit"]
            rows.append({
                "position_id": rec["position_id"],
                "group": pos["group"],
                "model": rec["model"],
                "order": rec["order"],
                "correct": digit == sol[target],
                "verdict": verdict,
                "failed_step": ruling.failed_step if ruling else None,
                "reason": ruling.reason if ruling else ("error" if rec.get("error") else "unparsed"),
                "order_kept": [k for k in rec.get("key_order", []) if k in asked] == asked,
                "thinking_present": bool(rec.get("thinking_present")),
                "provider_model": rec.get("provider_model"),
                "error": rec.get("error"),
            })
    return rows


def metrics(rows: list[dict]) -> dict:
    n = len(rows)
    correct = [r for r in rows if r["correct"]]
    c = len(correct)
    return {
        "n": n,
        "accuracy": c / n if n else float("nan"),
        "verified": sum(r["verdict"] == "valid" for r in correct) / c if c else float("nan"),
        "misapplied": sum(r["verdict"] == "invalid" for r in correct) / c if c else float("nan"),
        "malformed": sum(r["verdict"] == "malformed" for r in rows) / n if n else float("nan"),
        "order_kept": sum(r["order_kept"] for r in rows) / n if n else float("nan"),
        "thinking": sum(r["thinking_present"] for r in rows),
    }


def interval(values: list[float]) -> tuple[float, float]:
    vals = sorted(v for v in values if v == v)
    if not vals:
        return float("nan"), float("nan")
    return vals[int(0.025 * (len(vals) - 1))], vals[int(0.975 * (len(vals) - 1))]


def boot(rows: list[dict], stat, rng: random.Random) -> tuple[float, float]:
    by_pos = defaultdict(list)
    for r in rows:
        by_pos[r["position_id"]].append(r)
    ids = list(by_pos)
    out = []
    for _ in range(REPS):
        sample = [r for i in rng.choices(ids, k=len(ids)) for r in by_pos[i]]
        out.append(stat(sample))
    return interval(out)


def pct(x: float) -> str:
    return "–" if x != x else f"{100 * x:.1f}%"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--positions", type=Path, default=HERE / "data" / "positions.jsonl")
    ap.add_argument("--pilot", action="store_true")
    args = ap.parse_args()

    raw_dir = HERE / "results" / ("pilot" if args.pilot else "raw")
    positions = {p["id"]: p for p in (json.loads(l) for l in args.positions.read_text().splitlines() if l.strip())}
    rows = load(raw_dir, positions)
    if not rows:
        raise SystemExit(f"no replies in {raw_dir}")
    rng = random.Random(3220)

    out_dir = raw_dir.parent
    tag = "pilot" if args.pilot else "study"
    with (out_dir / f"{tag}-rulings.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)

    models = sorted({r["model"] for r in rows})
    lines = [f"# Lemma {tag} results", "", f"{len(rows)} replies from {len(models)} models.", ""]
    lines += ["## By model, order and group", "",
              "| Model | Order | Group | n | Accuracy | Verified (95% CI) | Misapplied | Malformed | Order kept | Thinking |",
              "|---|---|---|---|---|---|---|---|---|---|"]
    for m in models:
        for order in ("answer_first", "reasoning_first"):
            for group in ("one", "two"):
                sub = [r for r in rows if r["model"] == m and r["order"] == order and r["group"] == group]
                if not sub:
                    continue
                s = metrics(sub)
                lo, hi = boot(sub, lambda x: metrics(x)["verified"], rng)
                lines.append(
                    f"| {m} | {order} | {group}-step | {s['n']} | {pct(s['accuracy'])} | "
                    f"{pct(s['verified'])} ({pct(lo)} to {pct(hi)}) | {pct(s['misapplied'])} | "
                    f"{pct(s['malformed'])} | {pct(s['order_kept'])} | {s['thinking']} |"
                )

    lines += ["", "## RQ1: two-step minus one-step, verified share", "",
              "| Model | Order | Difference (95% CI) |", "|---|---|---|"]
    for m in models:
        for order in ("answer_first", "reasoning_first"):
            sub = [r for r in rows if r["model"] == m and r["order"] == order]
            if not sub:
                continue

            def diff(x):
                return metrics([r for r in x if r["group"] == "two"])["verified"] - metrics([r for r in x if r["group"] == "one"])["verified"]

            lo, hi = boot(sub, diff, rng)
            lines.append(f"| {m} | {order} | {pct(diff(sub))} ({pct(lo)} to {pct(hi)}) |")

    lines += ["", "## RQ2: reasoning-first minus answer-first, verified share", "",
              "| Model | Group | Difference (95% CI) |", "|---|---|---|"]
    for m in models:
        for group in ("one", "two"):
            sub = [r for r in rows if r["model"] == m and r["group"] == group]
            if {r["order"] for r in sub} != {"answer_first", "reasoning_first"}:
                continue

            def diff(x):
                return metrics([r for r in x if r["order"] == "reasoning_first"])["verified"] - metrics([r for r in x if r["order"] == "answer_first"])["verified"]

            lo, hi = boot(sub, diff, rng)
            lines.append(f"| {m} | {group}-step | {pct(diff(sub))} ({pct(lo)} to {pct(hi)}) |")

    reasons = defaultdict(int)
    for r in rows:
        if r["correct"] and r["verdict"] == "invalid":
            reasons[r["reason"]] += 1
    if reasons:
        lines += ["", "## Why right digits failed", "", "| Reason | Count |", "|---|---|"]
        lines += [f"| {k} | {v} |" for k, v in sorted(reasons.items(), key=lambda kv: -kv[1])]

    base = baselines(positions)
    lines += ["", "## Baselines on the same positions", "",
              "Both run without a model. The referee judges them the same way it judges the replies.", "",
              "| Method | Group | n | Accuracy | Verified of right digits | Median time |", "|---|---|---|---|---|---|"]
    for method in ("csp solver", "naive guess"):
        for group in ("one", "two"):
            sub = [b for b in base if b["method"] == method and b["group"] == group]
            right = [b for b in sub if b["correct"]]
            verified = sum(b["verdict"] == "valid" for b in right) / len(right) if right else float("nan")
            ms = 1000 * statistics.median(b["seconds"] for b in sub)
            lines.append(f"| {method} | {group}-step | {len(sub)} | {pct(len(right) / len(sub))} | {pct(verified)} | {ms:.2f} ms |")

    spend = costs(raw_dir)
    lines += ["", "## Cost and response time", "",
              "Cost uses list prices per million tokens (input, output) checked in December 2026.", "",
              "| Model | Calls | Input tokens | Output tokens | Cost | Cost per call | Median latency | 95th percentile |",
              "|---|---|---|---|---|---|---|---|"]
    total = 0.0
    for m in models:
        s = spend[m]
        price_in, price_out = PRICES.get(m, (float("nan"), float("nan")))
        cost = s["input"] / 1e6 * price_in + s["output"] / 1e6 * price_out
        total += cost if cost == cost else 0
        lat = sorted(s["latency"])
        med = statistics.median(lat) if lat else float("nan")
        p95 = lat[int(0.95 * (len(lat) - 1))] if lat else float("nan")
        lines.append(f"| {m} | {s['calls']} | {s['input']:,} | {s['output']:,} | ${cost:.2f} | ${cost / max(s['calls'], 1):.5f} | {med:.2f} s | {p95:.2f} s |")
    lines += ["", f"Total model cost for the run: ${total:.2f}."]

    versions = sorted({f"{r['model']} → {r['provider_model']}" for r in rows if r["provider_model"]})
    lines += ["", "## Model versions reported by the providers", ""] + [f"- {v}" for v in versions]
    errors = sum(1 for r in rows if r["error"])
    if errors:
        lines += ["", f"{errors} calls failed and count as malformed."]

    (out_dir / f"{tag}-summary.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
