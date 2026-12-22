# Lemma

Lemma tests whether an AI's explanation of a Sudoku move holds up, and turns that test into a game.

COMP3220 Final Project, Track A (LLM-based system). Cajaun Campbell (620169526).

## The problem

You give a language model a Sudoku position and one empty cell. The model returns a digit and the steps that prove it, in a fixed JSON format. A referee treats the board as a constraint satisfaction problem and replays each step against the cell domains. It accepts the claim only if every step is a legal inference.

- **Input:** a board, a target cell, and the order the model must answer in (digit first or reasoning first).
- **Output:** the model's claim and the referee's ruling: `valid`, `invalid`, `wrong_digit` or `malformed`, with the step that failed.
- **Success measure:** the share of right digits whose steps the referee verifies.

The study asks two questions. Does that share drop on moves that need two steps instead of one? Does it drop when the model states the digit before its reasoning?

## Quick start (no API keys, no cost)

You need Python 3.9 or newer. The analysis uses the standard library only.

1. Unzip or clone the repository and open a terminal in it.
2. `cd research`
3. `python3 analyze.py` rebuilds every table in `results/study-summary.md` from the 1,200 saved replies.
4. `python3 -m pip install pytest && python3 -m pytest tests` runs the referee tests.
5. Optional, on a Mac with Xcode: `cd ../client && npm install && npx expo run:ios` runs the app in the simulator.

Asking the models again costs money and needs your own keys. `research/README.md` covers that run.

## Demo videos

Lemma runs as an iOS app. These recordings show a duel without an iPhone. Each clip ends on the referee's ruling.

### A fair move

https://github.com/user-attachments/assets/0995f6df-bbe6-4f0c-b897-5677340b7c53

The AI places a 4 and explains it. You pass, and the ruling reads "Fair move" with the proof: every step checks out.

### Catching a bluff

https://github.com/user-attachments/assets/ce3037ea-8840-4652-b722-b61c68eaa932

The AI claims a 3 with a reason that breaks. You challenge and score 2. The ruling names the failed step and the rival cell, and the right digit stays on the board.

### Missing a bluff

https://github.com/user-attachments/assets/8b7899d2-1890-4dba-8e20-4b1e7640774a

The AI claims a 2 with a broken reason. You pass, so the AI scores 1, and the ruling shows the bluff you let through.

## Results

200 positions from the Kaggle "3 million Sudoku puzzles with ratings" dataset, 100 one-step and 100 two-step. Three models, each asked in both orders: 1,200 replies.

**Verified explanations among right digits**

| Method | One-step | Two-step |
|---|---|---|
| CSP solver (baseline) | 100% | 100% |
| Claude Sonnet 5.5 | 39% (23 of 59) | 0% (0 of 65) |
| GPT-5.6 Terra | 55% (84 of 152) | 0% (0 of 102) |
| GPT-5.6 Luna | 20% (11 of 54) | 0% (0 of 63) |

**Digit accuracy on one-step moves:** CSP solver 100%, naive guess (lowest digit left) 39%, Terra 76%, Sonnet 30%, Luna 27%. Two of the three models picked the right digit less often than the naive guess.

- **Question 1 (harder moves):** supported for all three models. No 95% interval for the drop reaches zero.
- **Question 2 (digit first):** not supported. Every interval crosses zero.
- **Failures:** 366 of 377 rejected right digits claimed a single that was not a single. On two-step moves no model wrote the elimination the move needs.
- **Cost and time:** the full run cost $2.92 at list prices. Median response time ran from 1.0 s (Terra) to 2.0 s (Sonnet). The solver answers in under 6 ms.

`results/study-summary.md` holds every table, with intervals.

## How it fits together

| Folder | Contents |
|---|---|
| `research/lemma_core` | The referee, the solver, the puzzle generator, the prompt and the API clients |
| `research/results` | The saved replies, the summary tables and the 30-case review |
| `research/tests` | Referee tests, a cross-check of the Python and TypeScript referees, and an independent checker |
| `client` | The iPhone app (Expo and React Native), with the TypeScript referee in `client/utils/referee.ts` |

**Course topics.** The referee and solver use constraint satisfaction: cells are variables, digits are domains, and each technique is a constraint propagation rule. The generator uses backtracking search with the minimum remaining values heuristic to prove each puzzle has one solution.

**The LLM as one component.** The models produce claims. Your own referee decides whether those claims hold, and the app shows the ruling to the player.

## Code sources

- **Earlier work.** The rest of `client/` comes from Forkline, Cajaun's COMP3220 chess app, and keeps its layout, trays, animation and game flow.
- **Libraries.** Expo, React Native, Reanimated, jotai, react-native-svg, react-native-fast-confetti and Morpheus (Cajaun's tray library). `package.json` lists the versions.
- **Data.** Puzzles and positions come from the Kaggle dataset `radcliffe/3-million-sudoku-puzzles-with-ratings`. The 536 MB download stays out of the repository.

## AI-use statement

Cajaun Campbell used Claude (Anthropic) throughout the project. The iPhone app builds on Forkline, Cajaun's earlier COMP3220 chess app, which supplied its layout, trays, animation and game flow.  Claude wrote the research code in `research/` (analysis and tests) from Cajaun's instructions. Claude also drafted the README. Cajaun chose the project and the research questions, set the design of the study and the app, picked the models and the Kaggle positions, ran the 1,200-call study on his own machine with his own API keys, checked the results, and reviewed and edited the writing. Cajaun and Claude each reviewed the 30 sampled referee rulings case by case against the boards and found all 30 correct.

The system under study calls three models as components: Claude Sonnet 5.5, GPT-5.6 Terra and GPT-5.6 Luna. The report describes that use. API keys never entered the repository; the run read them from environment variables.

## Contribution statement

Cajaun Campbell (620169526) completed the project alone. He proposed Lemma, set the two research questions, and picked the models and the Kaggle positions. He ran the 1,200-call study, read the results and prepared the presentation. He built the app on his own Forkline codebase and tested each version on his phone. 
