# Lemma pilot results

36 replies from 3 models.

## By model, order and group

| Model | Order | Group | n | Accuracy | Verified (95% CI) | Misapplied | Malformed | Order kept | Thinking |
|---|---|---|---|---|---|---|---|---|---|
| anthropic:claude-sonnet-5-5 | answer_first | one-step | 3 | 66.7% | 50.0% (0.0% to 100.0%) | 50.0% | 0.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | answer_first | two-step | 3 | 33.3% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | reasoning_first | one-step | 3 | 66.7% | 100.0% (100.0% to 100.0%) | 0.0% | 0.0% | 100.0% | 0 |
| anthropic:claude-sonnet-5-5 | reasoning_first | two-step | 3 | 33.3% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | answer_first | one-step | 3 | 33.3% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | answer_first | two-step | 3 | 33.3% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | reasoning_first | one-step | 3 | 33.3% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-luna | reasoning_first | two-step | 3 | 0.0% | – (– to –) | – | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | answer_first | one-step | 3 | 100.0% | 66.7% (0.0% to 100.0%) | 33.3% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | answer_first | two-step | 3 | 66.7% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | reasoning_first | one-step | 3 | 100.0% | 66.7% (0.0% to 100.0%) | 33.3% | 0.0% | 100.0% | 0 |
| openai:gpt-5.6-terra | reasoning_first | two-step | 3 | 66.7% | 0.0% (0.0% to 0.0%) | 100.0% | 0.0% | 100.0% | 0 |

## RQ1: two-step minus one-step, verified share

| Model | Order | Difference (95% CI) |
|---|---|---|
| anthropic:claude-sonnet-5-5 | answer_first | -50.0% (-100.0% to 0.0%) |
| anthropic:claude-sonnet-5-5 | reasoning_first | -100.0% (-100.0% to -100.0%) |
| openai:gpt-5.6-luna | answer_first | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-luna | reasoning_first | – (– to –) |
| openai:gpt-5.6-terra | answer_first | -66.7% (-100.0% to 0.0%) |
| openai:gpt-5.6-terra | reasoning_first | -66.7% (-100.0% to 0.0%) |

## RQ2: reasoning-first minus answer-first, verified share

| Model | Group | Difference (95% CI) |
|---|---|---|
| anthropic:claude-sonnet-5-5 | one-step | 50.0% (0.0% to 100.0%) |
| anthropic:claude-sonnet-5-5 | two-step | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-luna | one-step | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-luna | two-step | – (– to –) |
| openai:gpt-5.6-terra | one-step | 0.0% (0.0% to 0.0%) |
| openai:gpt-5.6-terra | two-step | 0.0% (0.0% to 0.0%) |

## Why right digits failed

| Reason | Count |
|---|---|
| not_a_single | 12 |

## Model versions reported by the providers

- anthropic:claude-sonnet-5-5 → claude-sonnet-5-5
- openai:gpt-5.6-luna → gpt-5.6-luna
- openai:gpt-5.6-terra → gpt-5.6-terra
