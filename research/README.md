# Lemma research

This folder holds the study behind Lemma. It asks two questions:

1. When a model gets the right digit, does its explanation hold up less often on two-step moves than on one-step moves?
2. Does it hold up less often when the model gives the digit before its reasoning?

The code needs Python 3.9 or newer and nothing else. Tests need `pytest`.

## Results (December 2026 run)

200 positions from the Kaggle dataset, 100 one-step and 100 two-step. Three models, Claude Sonnet 5.5,
GPT-5.6 Terra and GPT-5.6 Luna, each asked in both orders: 1,200 replies, none with hidden thinking.
The full tables are in `results/study-summary.md`.

**Valid explanations among right digits, both orders together**

| Model | One-step | Two-step |
|---|---|---|
| Claude Sonnet 5.5 | 39% (23 of 59) | 0% (0 of 65) |
| GPT-5.6 Terra | 55% (84 of 152) | 0% (0 of 102) |
| GPT-5.6 Luna | 20% (11 of 54) | 0% (0 of 63) |

**Question 1, harder moves: supported for all three models.** Every drop from one-step to two-step is clear.
The 95% intervals run from −6 to −68 points and none reaches zero. On two-step moves no model ever wrote the
elimination the move needs: when they got the digit right, they claimed a plain single, which cannot hold there.

**Question 2, answer first: not supported.** Reasoning-first minus answer-first on one-step moves was +8.9 points
for Sonnet (−13.9 to +31.0), +3.2 for Terra (−6.9 to +13.4) and −2.4 for Luna (−18.9 to +15.2). Every interval
crosses zero.

**Also:** with thinking off, Terra got 76% of one-step digits right, and 45% of those came with steps that did
not hold. Sonnet and Luna got about 27 to 32% of digits right. 366 of the 377 rejected right answers failed
the same way: the claimed single was not a single.

**Checking the referee.** `tests/independent_check.py`, a second checker for singles written without the
referee's code, agrees on all 1,191 replies that used only singles. `hand_check.py` writes 30 random rulings
to `results/hand-check.md` (10 accepted, 15 rejected right digits, 5 wrong digits), each with the facts behind it.
Cajaun and Claude (an AI assistant) each reviewed all 30 case by case against the boards and found every ruling correct.

**Baselines and cost.** The CSP solver verifies 100% of its own answers in under 6 ms. Picking the lowest digit left gets 39% of one-step digits right, more than Sonnet or Luna. The full run cost $2.92 at list prices.

**Limits.** The referee knows four techniques and the models were told to use only those. Thinking was off for
every model, which the order test needs. Sonnet 5.5 takes no temperature setting, so a rerun may differ a little.

## The parts

| File | Job |
|---|---|
| `lemma_core/referee.py` | Replays a claimed move step by step and names the first step that fails |
| `lemma_core/solver.py` | Finds one-step and two-step proofs in the same format |
| `lemma_core/prompt.py` | The prompt and JSON schema, in both orders |
| `lemma_core/providers.py` | Claude and OpenAI through their APIs, a local model through Ollama, and a stand-in for tests |
| `pick_positions.py` | Picks 200 positions from 200 puzzles, 100 per group |
| `run_study.py` | Asks every model about every position in both orders and saves the raw replies |
| `analyze.py` | Rules on every reply and writes the tables with 95% intervals |
| `make_duel_moves.py` | Builds the AI's moves for the duel and writes them into the app |
| `../client/utils/referee.ts` | The same referee in TypeScript, so the app rules on the board as it stands |

## A claim

```json
{
  "cell": "r3c5",
  "digit": 7,
  "steps": [
    {"technique": "locked_candidates", "digit": 4, "from": "box 2", "to": "row 1",
     "eliminates": [{"cell": "r1c7", "digit": 4}]},
    {"technique": "hidden_single", "unit": "row 3", "cell": "r3c5", "digit": 7}
  ]
}
```

The referee returns `valid`, `invalid`, `wrong_digit` or `malformed`, with the failing step and a reason code.

## Running the study

```bash
cd research

# 1. positions: use the Kaggle file the proposal cites
kaggle datasets download radcliffe/3-million-sudoku-puzzles-with-ratings --unzip
python pick_positions.py --kaggle sudoku-3m.csv

# 2. models: Claude and OpenAI by default, no local model needed
export ANTHROPIC_API_KEY=sk-ant-...
export OPENAI_API_KEY=sk-...

# 3. a pilot on 6 positions, then read results/pilot-summary.md
python run_study.py --pilot 6
python analyze.py --pilot

# 4. the full run: 200 positions x 3 models x 2 orders
python run_study.py
python analyze.py
```

`data/positions.jsonl` holds the 200 Kaggle positions the study used, so you can skip step 1.

A stopped run picks up where it left off. The defaults are `anthropic:claude-sonnet-5-5` and `openai:gpt-5.6-luna`. Change them with `--models`, for example `--models anthropic:claude-sonnet-5-5 openai:gpt-5.6-terra` or `ollama:qwen3.5:9b` for a local model.

Before the full run, check the pilot summary:

- **Thinking** should be 0 for every model. Thinking set to `between_tools` rules it out on Claude, reasoning effort `none` does on OpenAI, and `think: false` does on Ollama. If an OpenAI model rejects `none`, set `OPENAI_REASONING_EFFORT=minimal` and report it.
- **Order kept** should be near 100%. If a model ignores the order, the second question cannot be answered for it.

## The duel moves

```bash
python make_duel_moves.py --model anthropic:claude-sonnet-5-5
```

This asks the model about the app's puzzles and writes `client/constants/duel-moves.json`. The app ships with a dev set built by `--dev`: solver moves plus staged bluffs, marked `staged`. Staged bluffs never enter the study.

## Checks

```bash
python -m pytest tests                                  # referee tests
python tests/make_crosscheck.py /tmp/cases.json         # Python rulings on about 20,000 claims
node --experimental-strip-types tests/crosscheck.mts /tmp/cases.json   # the app referee must match all of them
node --experimental-strip-types tests/duel_sim.mts      # full simulated duels finish
```
