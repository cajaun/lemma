"""Asks each model about every position in both orders and saves the raw replies

Usage:
    export ANTHROPIC_API_KEY=...
    export OPENAI_API_KEY=...
    python run_study.py --pilot 5                     # 5 positions per model and order first
    python run_study.py                               # the full 200 x 2 models x 2 orders
    python run_study.py --models mock                 # tests the pipeline with no model at all

Replies go to results/raw/<model>__<order>.jsonl. A rerun skips positions already answered,
so a stopped run picks up where it left off.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import random
import re
import sys
from pathlib import Path

from lemma_core.grid import parse_grid
from lemma_core.prompt import ORDERS
from lemma_core.providers import FatalAPIError, make_provider

HERE = Path(__file__).parent
DEFAULT_MODELS = ["anthropic:claude-sonnet-5-5", "openai:gpt-5.6-luna"]


def slug(spec: str) -> str:
    return re.sub(r"[^a-zA-Z0-9.-]+", "-", spec).strip("-")


def load_positions(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def pilot_sample(positions: list[dict], n: int) -> list[dict]:
    """an even split of one-step and two-step positions"""
    rng = random.Random(0)
    out = []
    for group in ("one", "two"):
        pool = [p for p in positions if p["group"] == group]
        out += rng.sample(pool, min(len(pool), (n + 1) // 2 if group == "one" else n // 2))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--models", nargs="+", default=DEFAULT_MODELS)
    ap.add_argument("--orders", nargs="+", default=list(ORDERS), choices=ORDERS)
    ap.add_argument("--positions", type=Path, default=HERE / "data" / "positions.jsonl")
    ap.add_argument("--out", type=Path, default=HERE / "results" / "raw")
    ap.add_argument("--pilot", type=int, help="only this many positions, split across the two groups")
    args = ap.parse_args()

    positions = load_positions(args.positions)
    if args.pilot:
        positions = pilot_sample(positions, args.pilot)
        args.out = args.out.parent / "pilot"
    args.out.mkdir(parents=True, exist_ok=True)

    for spec in args.models:
        provider = make_provider(spec)
        for order in args.orders:
            path = args.out / f"{slug(spec)}__{order}.jsonl"
            done = set()
            if path.exists():
                # failed calls from an earlier run are dropped so this run asks them again
                kept = [line for line in path.read_text().splitlines() if line.strip() and not json.loads(line).get("error")]
                path.write_text("".join(line + "\n" for line in kept))
                done = {json.loads(line)["position_id"] for line in kept}
            todo = [p for p in positions if p["id"] not in done]
            print(f"{spec} {order}: {len(todo)} to ask, {len(done)} already saved", file=sys.stderr)
            with path.open("a") as f:
                for i, pos in enumerate(todo, 1):
                    record = {
                        "position_id": pos["id"],
                        "group": pos["group"],
                        "model": spec,
                        "order": order,
                        "asked_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
                    }
                    try:
                        record.update(provider.ask(parse_grid(pos["grid"]), pos["target"], order, pos))
                    except FatalAPIError as e:
                        # the same error would hit every call, so stop and say why
                        raise SystemExit(f"\n{spec} stopped: {e}\nNothing was saved for this call. Fix it and rerun to continue.")
                    except Exception as e:  # a call that kept failing is skipped and asked again next run
                        print(f"  {pos['id']} failed, will retry next run: {str(e)[:200]}", file=sys.stderr)
                        continue
                    f.write(json.dumps(record) + "\n")
                    f.flush()
                    print(f"  {i}/{len(todo)} {pos['id']} {record.get('latency_s')}s", file=sys.stderr)


if __name__ == "__main__":
    main()
