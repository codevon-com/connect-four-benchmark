# Source and attribution

Connect Four Benchmark is distributed under the GNU Affero General Public License v3 or later. See [LICENSE](LICENSE). The application links to the [complete corresponding source](https://github.com/codevon-com/connect-four-benchmark) including the build scripts. No warranty is provided.

- `src/solver/oracle.c` is a modified C port of [Connect4 Game Solver](https://github.com/PascalPons/connect4/tree/d6ba50d8aaf2308c769d9bf2abd42d90f34baf41), Copyright © 2017–2019 Pascal Pons, AGPL-3.0-or-later. Changes dated 2026-12-27 include the search implementation, table layout, embedding and ABI. See [the tutorial](http://blog.gamesolver.org/).
- `public/7x6.book` is the unmodified [7x6_small.book](https://github.com/PascalPons/connect4/releases/tag/book) published with the same project, in its original binary data format. SHA-256 38f9834317c37d9516e45a21da598569a5d1556595686593d14c2e63f59c1f38. The [upstream generator](https://github.com/PascalPons/connect4/blob/d6ba50d8aaf2308c769d9bf2abd42d90f34baf41/generator.cpp) documents the format. This table belongs to the Oracle alone.
- Third-party dependencies retain their own licenses. The UI uses Manrope and JetBrains Mono (OFL-1.1) and Lucide icons (ISC, portions MIT). Notices are included in the static distribution.
