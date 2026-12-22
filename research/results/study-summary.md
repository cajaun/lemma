# Lemma study results

1200 replies from 3 models.

## By model, order and group

| Model | Order | Group | n | Accuracy | Verified (95% CI) | Misapplied | Malformed | Order kept | Thinking |
|---|---|---|---|---|---|---|---|---|---|
| anthropic:claude-sonnet-5-5 | answer_first | one-step | 100 | 29.0% | 34.5% (17.2% to 52.2%) | 65.5% | 3.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | answer_first | two-step | 100 | 38.0% | 0.0% (0.0% to 0.0%) | 100.0% | 3.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | reasoning_first | one-step | 100 | 30.0% | 43.3% (25.0% to 60.6%) | 56.7% | 1.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | reasoning_first | two-step | 100 | 27.0% | 0.0% (0.0% to 0.0%) | 100.0% | 1.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | answer_first | one-step | 100 | 23.0% | 21.7% (5.3% to 39.3%) | 78.3% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | answer_first | two-step | 100 | 31.0% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | reasoning_first | one-step | 100 | 31.0% | 19.4% (6.7% to 33.3%) | 80.6% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | reasoning_first | two-step | 100 | 32.0% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | answer_first | one-step | 100 | 80.0% | 53.8% (42.9% to 64.9%) | 46.2% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | answer_first | two-step | 100 | 55.0% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | reasoning_first | one-step | 100 | 72.0% | 56.9% (44.8% to 68.1%) | 43.1% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | reasoning_first | two-step | 100 | 47.0% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |

## RQ1: two-step minus one-step, verified share

| Model | Order | Difference (95% CI) |
|---|---|---|
| anthropic:claude-sonnet-5-5 | answer_first | -34.5% (-52.2% to -16.7%) |
| anthropic:claude-sonnet-5-5 | reasoning_first | -43.3% (-60.7% to -25.0%) |
| openai:gpt-5.6-luna | answer_first | -21.7% (-40.9% to -6.2%) |
| openai:gpt-5.6-luna | reasoning_first | -19.4% (-34.5% to -7.1%) |
| openai:gpt-5.6-terra | answer_first | -53.8% (-64.2% to -42.5%) |
| openai:gpt-5.6-terra | reasoning_first | -56.9% (-68.3% to -45.6%) |

## RQ2: reasoning-first minus answer-first, verified share

| Model | Group | Difference (95% CI) |
|---|---|---|
| anthropic:claude-sonnet-5-5 | one-step | 8.9% (-13.9% to 31.0%) |
| anthropic:claude-sonnet-5-5 | two-step | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-luna | one-step | -2.4% (-18.9% to 15.2%) |
| openai:gpt-5.6-luna | two-step | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-terra | one-step | 3.2% (-6.9% to 13.4%) |
| openai:gpt-5.6-terra | two-step | 0.0% (0.0% to 0.0%) |

## Why right digits failed

| Reason | Count |
|---|---|
| not_a_single | 366 |
| cell_not_in_unit | 5 |
| digit_ruled_out | 2 |
| cell_filled | 2 |
| digit_present_in_unit | 2 |

## Baselines on the same positions

Both run without a model. The referee judges them the same way it judges the replies.

| Method | Group | n | Accuracy | Verified of right digits | Median time |
|---|---|---|---|---|---|
| csp solver | one-step | 100 | 100.0% | 100.0% | 0.02 ms |
| csp solver | two-step | 100 | 100.0% | 100.0% | 5.55 ms |
| naive guess | one-step | 100 | 39.0% | 46.2% | 0.00 ms |
| naive guess | two-step | 100 | 33.0% | 0.0% | 0.00 ms |

## Cost and response time

Cost uses list prices per million tokens (input, output) checked in December 2026.

| Model | Calls | Input tokens | Output tokens | Cost | Cost per call | Median latency | 95th percentile |
|---|---|---|---|---|---|---|---|
| anthropic:claude-sonnet-5-5 | 400 | 819,186 | 25,110 | $1.89 | $0.00472 | 1.96 s | 2.81 s |
| openai:gpt-5.6-luna | 400 | 354,282 | 19,999 | $0.09 | $0.00024 | 1.10 s | 1.49 s |
| openai:gpt-5.6-terra | 400 | 354,282 | 19,041 | $0.94 | $0.00234 | 1.01 s | 1.32 s |

Total model cost for the run: $2.92.

## Model versions reported by the providers

- anthropic:claude-sonnet-5-5 → claude-sonnet-5-5
- openai:gpt-5.6-luna → gpt-5.6-luna
- openai:gpt-5.6-terra → gpt-5.6-terra
