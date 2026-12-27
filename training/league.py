"""Round robin runner. Players receive tokens and legality only, except for the referee."""
import itertools
import math
import random
import time
from game import Board, CENTER, result
from dataset import SEED


def starts(test, count=10, seed=SEED, difficulties=('unique','multiple','block')):
    rng = random.Random(seed)
    positions = []
    for phase in ['opening','middle','late']:
        group = [row for row in test if row['stage']==phase and row['difficulty'] in difficulties
                 and row['best']>=0 and len(row['seq'])>=4 and len(row['seq'])<=34]
        positions.extend(rng.sample(group,count))
    return positions


def play(start, pair, policies, seed):
    rng = random.Random(seed)
    b, moves, errors = Board(start), [], {}
    while b.legal():
        player = pair[len(b.seq)%2]
        begin = time.perf_counter_ns()
        scores = b.scores()
        oracle_ms = (time.perf_counter_ns()-begin)/1e6
        legal = b.legal()
        if player == 'oracle':
            c = max(CENTER, key=lambda i: scores[i])
            ms = oracle_ms
        else:
            inputs = b.tokens()
            begin = time.perf_counter_ns()
            c = rng.choice(legal) if player=='random' else policies[player](inputs,legal)
            ms = (time.perf_counter_ns()-begin)/1e6
        assert c in legal
        best = max(map(result,scores))
        if result(scores[c]) < best:
            errors.setdefault(player, len(b.seq)+1)
        moves.append(dict(c=c, scores=scores, ms=round(ms,5)))
        b.play(c)
    return dict(start=start, seq=b.seq, pair=pair, seed=seed, moves=moves, firstError=errors,
                winner=pair[(len(b.seq)-1)%2] if b.won else None)


def league(positions, policies, seed=SEED, include_controls=False):
    for pair in itertools.combinations([*policies,'oracle','random'],2):
        if not include_controls and pair==('oracle','random'):
            continue
        for i,row in enumerate(positions):
            for side in [0,1]:
                yield play(row['seq'],pair[::-1] if side else pair,policies,seed+2*i+side)


def elo(games, k=16):
    """A pooled two-player fit or sequential multi-player Elo. Controls do not count."""
    field = {p for g in games for p in g['pair']} - {'oracle','random'}
    pool = [g for g in games if set(g['pair']) <= field]
    if len(field)<2 or len({g['start'] for g in pool})<10:
        return None
    if len(field)==2:
        a,b=sorted(field)
        fraction=sum(.5 if g['winner'] is None else int(g['winner']==a) for g in pool)/len(pool)
        if not 0 < fraction < 1:
            return None  # No finite unregularized solution.
        offset=200*math.log10(fraction/(1-fraction))
        return {a:1500+offset,b:1500-offset}
    rating = dict.fromkeys(field,1500.)
    for game in pool:
        a,b = game['pair']
        actual = .5 if game['winner'] is None else float(game['winner']==a)
        adjustment = k*(actual-1/(1+10**((rating[b]-rating[a])/400)))
        rating[a] += adjustment
        rating[b] -= adjustment
    return rating
