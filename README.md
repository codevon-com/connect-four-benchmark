# FourLab · Connect Four AI Benchmark

[Open the arena](https://codevon-com.github.io/connect-four-benchmark/) · [Duels and replays](https://codevon-com.github.io/connect-four-benchmark/#duels) · [Models](https://codevon-com.github.io/connect-four-benchmark/#models) · [Methodology](https://codevon-com.github.io/connect-four-benchmark/#methodology) · [Deployment](https://github.com/codevon-com/connect-four-benchmark/actions/workflows/pages.yml)

How small can a network be while choosing optimal moves on a 7 × 6 board in a single forward pass? This repository contains an exact referee, two search-free learned baselines, recorded games and the code to repeat the experiment. Both baselines are outside the official standings.

## Try it

The arena opens paused at move 18 of [duel 92](https://codevon-com.github.io/connect-four-benchmark/#arena?duel=92&ply=18). Step forward to see the network choose column 2 and give up a forced win. Select the warning to return to the decision. Green, gray and red refer to the player to move. When two networks play, the chart follows the side to move. When only one network plays, the chart shows its policy on either turn.

- [Play Spatial](https://codevon-com.github.io/connect-four-benchmark/#arena?p=&red=human&yellow=spatial), [play Column](https://codevon-com.github.io/connect-four-benchmark/#arena?p=&red=human&yellow=tiny) or [play the Oracle](https://codevon-com.github.io/connect-four-benchmark/#arena?p=&red=human&yellow=oracle). Choose New match for other pairings. Click a column or press 1–7.
- [Watch a fresh game](https://codevon-com.github.io/connect-four-benchmark/#arena?p=&red=tiny&yellow=oracle). Space toggles play, arrows step and F toggles fullscreen. Restart clears the board. Replay at the end follows the stored history. Changing a player resets the match.
- Share position copies the one-based move history and pairing in a URL fragment. Shared positions omit clock data and future moves. The report links to all 120 paired games and one separate exhibition. Times in a replay are recorded native measurements. Live clocks measure local decisions, excluding loading and animation.

## Transformer duel

| Model | Parameters | Optimal moves | Required blocks | Elo | W / D / L |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Spatial Transformer](https://codevon-com.github.io/connect-four-benchmark/#model/spatial) | 9,149 | 95.81% | 89.02% | 1,612 | 464 / 13 / 123 |
| [Column Transformer](https://codevon-com.github.io/connect-four-benchmark/#model/tiny) | 18,937 | 88.08% | 52.93% | 1,388 | 123 / 13 / 464 |

Both networks were evaluated on the same 3,200 held-out boards. Spatial preserved the optimal outcome on 2,492 of the 2,601 recoverable boards and blocked 365 of 410 single immediate threats. It found 1,985 of 2,020 immediate wins. Its raw prediction was illegal on 22 of 3,200 boards. The original model weights are unchanged. See [the new report](public/results/spatial.json) and [decision log](public/results/spatial-decisions.json.gz).

Spatial learns four-dimensional cell embeddings, three padded 3 × 3 convolution layers with 16 channels, a width-16 projection per column, learned positions and one two-head Transformer block. A training-only head predicts immediate completion labels for both colors from each column vector. No such labels, helper rules, search or referee are available at inference. The extra head has 34 parameters, bringing the training total to 9,183. The exported solution has 36,596 bytes of weights. Its convolutions increase estimated work to 244,496 MACs and measured median latency to 0.376 ms despite the lower parameter count.

We compared two 60-epoch runs with identical seeds, initial network weights, batches, random reflections and frozen splits. Both minimize optimal-set loss. One adds 0.55 times the mean binary cross-entropy for immediate threats with triple weight on positive labels. All 25,600 train boards enter the batches. On already-lost boards the policy loss is zero. AdamW starts at 0.003 with cosine decay to 0.00008, weight decay 0.01, gradient norm clipping at 1 and batch size 256. Validation accuracy, then validation loss, selected the checkpoint before the test. Policy alone reached 94.03% on validation. The additional supervision reached 95.42% at epoch 57 and was retained. Training took 75.29 s with the extra head and 57.67 s without it on M1 Pro MPS.

The [600-game series](public/results/duel.json) uses seed 729143. We sampled 100 nonterminal positions from each of plies 4–8, 9–27 and 28–34, excluding all three previous splits and reflections. Starts have multiple legal moves, no win in one and at most one immediate opposing threat. Each start is played twice with colors reversed. Every action, its clock, the exact seven-column scores and the first strategic error per player are recorded. The Duels page filters replays by start and winner. Select a first error to inspect the preceding decision or switch colors to see the paired game.

For two players we fit the Elo expected-score equation to all games, centering the pair at 1,500. The difference is 400 log10(s / (1 − s)), where s is wins plus half the draws divided by games. This order-independent fit gives Spatial a lead of 224 points. The 95% percentile interval is 194–256 points from 5,000 bootstrap resamples of entire start pairs. This rating is specific to the pairing and sample. Games played interactively never alter the published results.

## First experiment

Column Transformer (previously Tiny Transformer v0) has 18,937 trainable FP32 parameters, zero fixed parameters, 75,748 weight bytes and an estimated 131,936 MACs per decision. Learned eight-dimensional cell embeddings are flattened per column and projected into seven width-32 vectors with learned positions. Two four-head transformer blocks use residual post-normalization and a 64-wide ReLU feed-forward network. A shared linear readout returns seven logits. Inputs are bottom-up within each column, from left to right. Empty, own and opponent tokens are 0, 1 and 2.

| Test metric | Count | Rate |
| --- | ---: | ---: |
| Optimal outcome preserved | 2,291 / 2,601 | 88.08% |
| Win preserved | 2,208 / 2,476 | 89.18% |
| Draw preserved | 83 / 125 | 66.40% |
| Outcome worsened | 310 / 2,601 | 11.92% |
| Immediate win played | 1,784 / 2,020 | 88.32% |
| Single immediate threat blocked | 217 / 410 | 52.93% |
| Invalid before masking | 239 / 3,200 | 7.47% |

The headline denominator excludes 599 already-lost boards. Any column with the best attainable outcome counts, even if a faster win exists. Immediate wins and blocks test the specific tactical action. The block denominator includes positions that remain lost even after the block. The [complete report](public/results/tiny.json) contains raw counts by phase and difficulty, timings, hyperparameters, shapes, learning curves and unreported fields as null. [All test decisions](public/results/decisions.json.gz) and [all game logs](public/results/games.json) are public.

| Opponent | Wins | Draws | Losses |
| --- | ---: | ---: | ---: |
| Perfect Solver | 2 | 4 | 54 |
| Uniform random | 55 | 0 | 5 |

Both opponents use the same 30 starts, ten per phase, switching sides on each start. The starts come from test positions with at least a draw available, 4–34 drops and no immediate win. In control games 35 and 53 Column inherited a winning position against perfect defense. In the distinct empty-board exhibition the Oracle won. Game logs include opening prefixes, seed, first outcome drops, move times, all column scores and winner. The archive stores zero-based column indices in numeric fields and one-based digits in histories.

This sample favors tactical positions. Only 125 recoverable test positions are draws. These results neither establish perfect play nor determine the smallest possible network. Public splits permit replication. Future competitive scoring needs a sealed holdout, artifact freeze and an audit of runtime code, constants and training provenance.

## Local site

Use Node 22.14+ with npm. No remote APIs or keys are required.

```sh
npm ci
npm run dev
# http://localhost:5173/connect-four-benchmark/
npm test
npm run build
npx playwright install chromium
npm run e2e
```

React, TypeScript, Vite and Tailwind produce a static dist directory. Hash routing and the Vite base path support deep links on GitHub Pages. The model runs in [plain TypeScript](src/inference/tiny.ts) with FP32 arrays and JavaScript accumulators. The network receives only cell tokens. The legality mask is applied after inference. The heavier search runs in a separate Web Worker. GitHub Actions tests pushes to main and pull requests and deploys passing main builds. Run the browser suite against the public deployment with the following command.

```sh
SITE_URL=https://codevon-com.github.io/connect-four-benchmark/ npm run e2e
```

## Reproduce the experiment

Use Python 3.12, a C11 compiler and the pinned Python packages. Run at the repository root on macOS or Linux. The measured run used Python 3.12.3, PyTorch 2.16.0 on Apple M1 Pro MPS, 16 GiB unified memory. CPU and CUDA fallbacks are supported. Floating-point kernels, library versions and load can change weights, ties and timings. Use a separate worktree to preserve the published artifacts. The commands regenerate the public weights and results.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r training/requirements.txt
sh training/build.sh
python training/dataset.py
python training/train.py
python training/evaluate.py
node --experimental-strip-types training/latency.mjs tiny
# The remaining experiments use the frozen archives under training/datasets.
python training/train_spatial.py
python training/evaluate_spatial.py
node --experimental-strip-types training/latency.mjs spatial
# To repeat only the duel, build the C library first and use the published weights.
python training/duel.py
PYTHONPATH=training python -m unittest discover -s tests -v
npm test
```

1. The C core compiles to output/oracle.so and public/oracle.wasm via cc and Zig. The smaller official opening book is included and checked by SHA-256.
2. Seed 427062. Draw target plies uniformly within six strata (0, 1–3, 4–8, 9–15, 16–27, 28–39) with counts 1, 100, 2,500, 700, 15,899 and 12,800. Shuffle legal columns, take the first nonterminal move and retry dead ends. Deduplicate using the lesser of the board tokens and their column reflection before shuffling and splitting 25,600 / 3,200 / 3,200. All legal columns receive exact labels. Tags include immediate wins, single threats, traps losing in four plies, unique winning choices, sole escapes and multiple optima.
3. The trainer reads only train and validation. Drop already-lost boards (20,670 training and 2,579 validation examples remain). Flip a batch and its target columns with probability 0.5. Minimize negative log probability mass on the whole optimal set after masking full columns. AdamW, LR 0.003, weight decay 0.01, cosine decay, batch 256, 35 epochs. Elapsed training including per-epoch evaluation was 30.01 seconds. Lowest validation loss selected epoch 18 with 91.10% training and 88.06% validation accuracy.
4. Evaluation loads the frozen CPU checkpoint, runs the held-out split, then plays matches. The browser never needs PyTorch. Float32 little-endian tensors are concatenated in the report's ordered shapes. Tests check token order, PyTorch logits and every held-out decision before and after masking.
5. Latency measures the TypeScript runtime in Node 22.14.0 at batch one, cycling 40 pre-tokenized fixtures, 500 warmups and 5,000 timed calls including masking. Column median 0.2287 ms, p95 0.3072 ms, 4,162 inferences/s. One million decisions would take about 240 seconds at this rate. The process RSS high-water mark includes Node. Estimated MACs count projections and attention products. The 80,313-byte solution includes weights, compact shape/config JSON and inference source, excluding platform and UI. No auxiliary lookup tables belong to the network.

Frozen split archives under training/datasets preserve ordering. To skip generation, decompress each JSON gzip file into output/data under the same name without .gz and write the dataset object of public/results/tiny.json to output/data/counts.json. Run training/archive.py only to intentionally replace the published splits. Retraining can change the featured match, so the browser regression tests refer to this specific published run.

## Exactness and extension points

See [solver validation](docs/solver.md) and [adding models](docs/models.md). The referee uses Pascal Pons' [Connect4 Game Solver](https://github.com/PascalPons/connect4) and [tutorial](http://blog.gamesolver.org/). The study was inspired by [Addition Under Pressure](https://papail.io/blog/addition-under-pressure/), [AdderBoard](https://github.com/anadim/AdderBoard), [Tracr](https://github.com/google-deepmind/tracr) and [Böck's strong solution](https://arxiv.org/abs/2507.05267).

AGPL-3.0-or-later. See [license](LICENSE) and [attribution](NOTICE.md). Modified network deployments must offer users the corresponding source under the applicable terms.
