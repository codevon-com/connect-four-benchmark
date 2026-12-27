# Oracle

A 64-bit integer contains seven 7-bit columns. The top bit in each column is a sentinel. Adding the mask of bottom cells to occupancy identifies the next drop in each column. Connect-four steps are 1, 6, 7 and 8. The TypeScript board owns history, legality, game termination and replay. The C ABI expects a validated, nonterminal board.

For each legal drop, score returns an immediate win or negates the exact opponent score. Positive wins, zero draws, negative loses and -100 marks full columns. We maximize the signed score then break exact ties center-first (4, 3, 5, 2, 6, 1, 7). The report compares the signs of legal scores only. At ply n, an immediate win scores floor((43-n)/2). For a nonzero legal value s, the remaining drops equal 44 − 2|s| − n − p, where p is 1 for a red winner and 0 for yellow.

The recursive probe assumes there is no immediate win. It excludes moves that allow an immediate winning response, including those supporting a threat one cell higher. If none survive, the opponent wins on the next reply. This establishes the precondition recursively. After those checks a position with at most two cells left is drawn. The remaining cells bound both fastest possible wins.

Each search asks whether the value exceeds an integer threshold. A cutoff returns a proven lower bound and an exhausted node returns an upper bound. The solver narrows an inclusive interval until a single value remains. Move ordering changes cost only. Cache entries store the entire position key (current stones plus occupancy), direction and value. Replacement cannot turn a collision into a hit. Each column encodes its height and colors uniquely in the sum.

The mirrored ternary opening key through ply 16 is below 3^22. The slot modulo 2,097,169 and 16-bit suffix uniquely identify it because the moduli are coprime and their product exceeds that range. A missing entry triggers full search. The book is loaded only by the referee. No time or depth cutoff produces a playable score. Live latency varies by position and hardware. An unavailable worker cannot make an Oracle move.

## Cross-checks

The Python tests include a separate list-of-columns minimax with no pruning or shared move generation. It compares complete seven-column distance scores on late boards. The Vitest suite checks known openings, native-vs-WASM fixtures and all recorded games. A separate differential run compared 160 positions at plies 0 through 39 to the upstream C++ build with the larger book. This last comparison uses the same algorithmic lineage and complements the independent endgame reference.

After building the local solver, the optional comparison can be repeated with Git, GitHub CLI, make and a C++ compiler.

```sh
git clone https://github.com/PascalPons/connect4 output/reference
git -C output/reference checkout d6ba50d8aaf2308c769d9bf2abd42d90f34baf41
make -C output/reference
gh release download book -R PascalPons/connect4 -p 7x6.book -D output
python training/check_reference.py output/reference/c4solver output/7x6.book
```
