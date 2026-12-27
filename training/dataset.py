"""Build disjoint labeled datasets. Only counters/labels, never predictions, determine the split."""
from collections import Counter
from multiprocessing import Pool
from pathlib import Path
import json
import random
from game import Board, canonical, result, sample

SEED = 427062
ROOT = Path('output/data')


def label(seq):
    b = Board(seq)
    scores = b.scores()
    values = list(map(result, scores))
    best = max(values)
    opt = [i for i, v in enumerate(values) if v == best]
    wins = b.immediate()
    blocks = b.immediate(True)
    forced = not wins and len(blocks) == 1
    # A trap permits a forced loss in four plies, without losing in two.
    trap = len(seq) <= 38 and best >= 0 and not wins and not blocks and -((40-len(seq))//2) in scores
    difficulty = 'immediate' if wins else 'block' if forced else 'unique' if len(opt)==1 else 'multiple'
    return dict(seq=seq, scores=scores, immediate=wins, block=blocks[0] if forced else None,
                trap=trap, difficulty=difficulty, stage=stage(len(seq)), best=best, optimal=opt)


def stage(n):
    return 'opening' if n <= 8 else 'middle' if n <= 27 else 'late'


def counts(rows):
    return dict(positions=len(rows), stage=dict(Counter(r['stage'] for r in rows)),
                difficulty=dict(Counter(r['difficulty'] for r in rows)),
                traps=sum(r['trap'] for r in rows),
                uniqueWin=sum(r['best']==1 and len(r['optimal'])==1 for r in rows),
                soleEscape=sum(r['best']==0 and len(r['optimal'])==1 for r in rows),
                lost=sum(r['best']==-1 for r in rows))


def generate():
    rng = random.Random(SEED)
    ROOT.mkdir(exist_ok=True, parents=True)
    seen, sequences = set(), []
    for size, low, high in [(1,0,0),(100,1,3),(2500,4,8),(700,9,15),(15899,16,27),(12800,28,39)]:
        while size:
            b = sample(rng, rng.randint(low, high))
            key = canonical(b.tokens())
            if key in seen:
                continue
            seen.add(key)
            sequences.append(b.seq)
            size -= 1
    rng.shuffle(sequences)
    with Pool(5) as pool:
        rows=[]
        for i,row in enumerate(pool.imap(label, sequences, chunksize=8)):
            rows.append(row)
            if i%1000==0:
                print(i, flush=True)
    summary={}
    for name, split in [('train',rows[:25600]),('validation',rows[25600:28800]),('test',rows[28800:])]:
        summary[name] = counts(split)
        (ROOT / (name+'.json')).write_text(json.dumps(split, separators=(',',':')))
    print(summary)
    (ROOT / 'counts.json').write_text(json.dumps(summary,indent=2))


if __name__ == '__main__':
    generate()
