import { repo } from '../benchmark/catalog'
import { ArrowUpRight } from 'lucide-react'
export function Methodology() {
  return (
    <main className="research method">
      <h1>Methodology</h1>
      <p className="intro">
        How small can a network be and still choose the right move without searching?
      </p>
      <article>
        <h2>Why four in a row?</h2>
        <p>
          There are seven choices per turn at most. Yet one misplaced disc can give the other side a
          forced win many turns later. Both players see everything and chance plays no role. The standard
          7 × 6 game is solved. The first player can force a win from an empty board, beginning in the
          center.
        </p>
        <p>
          A forced win is a strategy that works against every reply. A draw means either player can
          prevent a loss. A forced loss assumes an optimal opponent. A finite test, even one with perfect
          accuracy, cannot prove optimal play everywhere.
        </p>
        <h2>What the Oracle knows</h2>
        <p>
          The exact solver follows Pascal Pons. It stores columns in bitboards, eliminates immediate
          tactical losses, orders moves by threats and narrows the score with null-window negamax
          searches. Alpha-beta bounds, a transposition table and a verified opening book avoid redundant
          work. Search ends at proven bounds, book entries or terminal outcomes.
        </p>
        <p>
          Each column is scored for the side to move. The board numbers and analysis tiles show the
          outcome. Hover over a tile for the distance in individual drops, with the winner rushing and
          the loser delaying. A gray dash marks a full column. Unresolved searches stay pending. A Web
          Worker isolates live search. Archived positions include the original native scores and decision
          times.
        </p>
        <h2>One forward pass</h2>
        <p>
          A neural network turns cell values into numerical vectors, combines them through weighted
          operations and emits seven scores called logits. Training adjusts those weights using examples.
          Direct construction writes the desired computation into the weights. At play time a model sees
          only the current board, viewed by the side to move.
        </p>
        <p>
          Full columns are masked before choosing the largest logit. The probability chart applies
          softmax to the legal logits for the current board, even when the other player is moving. These
          numbers describe the network’s preferences. They do not estimate its chance of winning.
        </p>
        <h2>Three independent competitions</h2>
        <p>
          <b>Learned Networks.</b> All strategy weights start random and learn from examples. Hand-coded
          solutions, tactical features and hidden inference rules are excluded.
        </p>
        <p>
          <b>Neural Surgery.</b> Authors can directly synthesize a circuit and its weights. DeepMind’s
          Tracr illustrates how to compile a program into transformer parameters.
        </p>
        <p>
          <b>Hybrid Networks.</b> Fixed operations and learned parameters cooperate. Report both counts
          separately. Every category forbids search at play time, position tables, external services and
          consulting the referee.
        </p>
        <h2>From histories to examples</h2>
        <p>
          The first run samples a target ply, shuffles legal moves at each step and takes the first move
          that keeps the game alive. This favors tactical late boards. Opening covers 0–8 drops, middle
          9–27, late 28–39. Each board and its mirror share one canonical key. Deduplication precedes the
          seeded split.
        </p>
        <p>
          Difficulty buckets are ordered. Immediate wins come first, then a single opposing threat
          requiring a block, then one optimal column or multiple choices. Traps are tagged separately
          when a recoverable quiet position contains a move losing in four drops.
        </p>
        <p>
          The training loss is the negative log of the total probability on all legal moves with the best
          outcome. The column transformer selects by validation loss. The spatial transformer compares
          two runs by validation accuracy, breaking ties by loss. Already-lost boards add no policy
          gradient. In the spatial run, an extra training-only readout learns immediate threats on both
          sides, including on lost boards. It is removed before inference. The published test split is a
          reproducibility aid. Future official runs need a fresh hidden holdout and a frozen submission
          before scoring.
        </p>
        <h2>Scoring and safeguards</h2>
        <p>
          Optimal accuracy counts decisions that preserve a win or draw, with every equivalent column
          accepted. A blunder lowers that outcome, including a win turned into a draw. Lost positions are
          reported separately. Preservation is conditional on a win or a draw being available. Fastest
          win is a secondary test of distance.
        </p>
        <p>
          Immediate wins and forced blocks measure the actual tactical move, including blocks in
          already-lost positions. Invalid rate uses the raw argmax across the full test set. Check
          exported logits against PyTorch, replay logs and audit all constants, preprocessing and model
          code before ranking.
        </p>
        <p>
          Thirty seeded starts, ten per stage, are sampled among recoverable positions with no immediate
          win, at plies 4–34. Each opponent plays each start with both color assignments. A network can
          beat the Oracle from an inherited winning position. This does not contradict the empty-board
          solution. The archive records the first lost opportunity. The separate head-to-head series uses
          300 new boards, 100 per stage, with colors reversed for 600 games. We exclude all previous
          splits and their reflections, immediate wins, double threats and starts with fewer than two
          choices. Seed 729143 fixes the sample.
        </p>
        <h2>Head-to-head Elo</h2>
        <p>
          Each win earns one point and a draw earns half. For a two-player series, the Elo gap is 400 ×
          log₁₀(s / (1 − s)), where s is the fraction of available points earned. Ratings sit equally far
          above and below 1,500. Fitting all games at once removes match-order effects. The 95%
          percentile interval resamples the 300 starting boards 5,000 times, keeping each color-reversed
          pair together. The ratings describe this pairing and start distribution only. Oracle and random
          controls are excluded. <a href="#duels">Browse the replays ↗</a>
        </p>
        <h2>Size and speed</h2>
        <p>
          Parallel operations, memory traffic and runtime overhead can make a small model slow. MACs
          count dense projections, convolution kernels and attention products. Solution size adds raw
          weights, shape and architecture JSON, and the uncompressed inference source, including masking.
          No auxiliary tables are used. Process RSS includes the host runtime. Million-decision time
          extrapolates from measured throughput.
        </p>
        <h2>Reproduce the baseline</h2>
        <p>
          Install the pinned dependencies, build both solvers, generate the splits and train. Freeze the
          selected checkpoint before running evaluation and timing. The{' '}
          <a href={repo + '#reproduce-the-experiment'}>repository guide</a> has all commands and the
          submission format.
        </p>
        <h2>References</h2>
        {[
          ['Connect 4 Solver · Pascal Pons', 'https://www.gamesolver.org/'],
          ['Solving Connect Four · algorithm tutorial', 'http://blog.gamesolver.org/'],
          ['Connect4 · AGPL source and opening book', 'https://github.com/PascalPons/connect4'],
          ['Strongly Solving 7 × 6 Connect-Four · Markus Böck', 'https://arxiv.org/abs/2507.05267'],
          [
            'Addition Under Pressure · Dimitris Papailiopoulos',
            'https://papail.io/blog/addition-under-pressure/',
          ],
          ['AdderBoard · compact arithmetic networks', 'https://github.com/anadim/AdderBoard'],
          ['Tracr · Google DeepMind', 'https://github.com/google-deepmind/tracr'],
          ['Attention Is All You Need · Vaswani et al.', 'https://arxiv.org/abs/1706.03762'],
        ].map(([label, url]) => (
          <a className="example" key={url} href={url}>
            {label}
            <ArrowUpRight size={16} />
          </a>
        ))}
      </article>
    </main>
  )
}
