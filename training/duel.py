"""Reproducible head-to-head evaluation using frozen public weights and paired fresh starts."""
import gzip
import json
import math
import random
from collections import Counter
from pathlib import Path
from multiprocessing import Pool
from game import Board, canonical, sample
from league import elo, play
from dataset import stage

RESULTS=Path('public/results')
SEED=729143
PAIR=('spatial','tiny')
N=100


def starts(per_stage=N):
    rng=random.Random(SEED)
    seen=set()
    for split in ('train','validation','test'):
        rows=json.loads(gzip.decompress(Path(f'training/datasets/{split}.json.gz').read_bytes()))
        seen.update(canonical(Board(r['seq']).tokens()) for r in rows)
    positions=[]
    for low,high in [(4,8),(9,27),(28,34)]:
        for _ in range(per_stage):
            while True:
                b=sample(rng,rng.randint(low,high))
                key=canonical(b.tokens())
                if key not in seen and not b.immediate() and len(b.immediate(True))<=1 and len(b.legal())>1:
                    seen.add(key)
                    positions.append(b.seq)
                    break
    rng.shuffle(positions)
    return positions


def load_model(name):
    import torch
    from spatial import Spatial
    from model import Tiny
    model={'tiny':Tiny,'spatial':Spatial}[name]()
    data=bytearray(Path(f'public/models/{name}.bin').read_bytes())
    flat=torch.frombuffer(data,dtype=torch.float32)
    assert flat.numel()==sum(t.numel() for t in model.parameters())
    torch.nn.utils.vector_to_parameters(flat,model.parameters())
    return model.eval()


def policy(model):
    import torch
    @torch.inference_mode()
    def choose(tokens,legal):
        raw=model(torch.tensor([tokens]))[0].tolist()
        return max(legal,key=lambda c:raw[c])
    return choose


def setup():
    global policies
    import torch
    torch.set_num_threads(1)
    policies={name:policy(load_model(name)) for name in PAIR}


def paired(item):
    i,start=item
    return [play(start,PAIR[::direction],policies,SEED+2*i+side)
            for side,direction in enumerate((1,-1))]


def interval(games, a):
    # Each sampled unit is a whole starting position with both color assignments.
    points=lambda g:.5 if g['winner'] is None else int(g['winner']==a)
    scores=[(points(g)+points(h))/2 for g,h in zip(games[::2],games[1::2])]
    rng=random.Random(SEED)
    fractions=sorted(sum(rng.choices(scores,k=len(scores)))/len(scores) for _ in range(5000))
    return [round(400*math.log10(q/(1-q)),2) if 0<q<1 else None for q in [fractions[124],fractions[4874]]]


def run():
    positions=starts()
    games=[]
    with Pool(4,initializer=setup) as pool:
        for pair in pool.imap(paired,enumerate(positions)):
            games.extend(pair)
            if len(games)%40==0:
                print(len(games),flush=True)
    ratings=elo(games)
    assert ratings
    report=dict(pair=PAIR,seed=SEED,ratings=ratings,deltaCI=interval(games,PAIR[0]),
                starts=len(positions),stages=dict(Counter(stage(len(p)) for p in positions)),
                wins={id:sum(g['winner']==id for g in games) for id in PAIR},
                draws=sum(g['winner'] is None for g in games))
    print(report)
    for name in PAIR:
        path=RESULTS/(name+'.json')
        meta=json.loads(path.read_text())
        meta['elo']=ratings[name]
        path.write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n')
    (RESULTS/'duel.json').write_text(json.dumps(dict(**report,games=games),separators=(',',':'))+'\n')


if __name__=='__main__':
    run()
