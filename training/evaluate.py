"""Run only after freezing the model. CPU-only holdout, timings and matches."""
import gzip
import json
from pathlib import Path
import torch
from game import Board
from model import Tiny
from dataset import ROOT, SEED
from metrics import metrics
from league import league, starts, play, elo

RESULTS = Path('public/results')


@torch.inference_mode()
def run():
    torch.set_num_threads(1)
    model=Tiny()
    model.load_state_dict(torch.load('output/tiny.pt',map_location='cpu',weights_only=True))
    model.eval()
    meta=json.loads(Path('output/run.json').read_text())
    test=json.loads((ROOT/'test.json').read_text())
    def policy(tokens,legal):
        raw=model(torch.tensor([tokens]))[0].tolist()
        return max(legal,key=lambda c:raw[c])

    examples=[]
    logits=[]
    for r in test:
        b=Board(r['seq'])
        raw=model(torch.tensor([b.tokens()]))[0].tolist()
        r['choice']=max(b.legal(),key=lambda c:raw[c])
        r['raw']=max(range(7),key=lambda c:raw[c])
        logits.append(raw)
    for good in [True,False]:
        candidates=[r for r in test if r['best']>=0 and len(r['optimal'])==1
                    and (r['choice'] in r['optimal'])==good and not r['immediate']]
        examples.extend(candidates[:3])

    fixture=[dict(seq=r['seq'], tokens=Board(r['seq']).tokens(), logits=l, scores=r['scores'])
             for r,l in zip(test[:40],logits)]
    Path('tests/parity.json').write_text(json.dumps(fixture,separators=(',',':')))
    with open(RESULTS/'decisions.json.gz','wb') as f:
        f.write(gzip.compress(json.dumps(test,separators=(',',':')).encode(),mtime=0))
    meta.update(dataset=json.loads((ROOT/'counts.json').read_text()), metrics=metrics(test),
                examples=examples, creator='OpenAI Codex', version=None,
                research=dict(prompt=None, tools=['PyTorch','Zig','Vite','Playwright'], tokens=None,
                              llmCostUSD=None, researchSeconds=None, experiments=1,trainingCostUSD=None,
                              discarded=None))
    policies={'tiny':policy}
    exhibition=play('',('tiny','oracle'),policies,SEED)
    print('Exhibition',exhibition['seq'],flush=True)
    games=list(league(starts(test),policies))
    meta['elo']=elo(games)
    for foe in ['oracle','random']:
        group=[g for g in games if foe in g['pair']]
        meta[foe]=dict(wins=sum(g['winner']=='tiny' for g in group),
                       draws=sum(g['winner'] is None for g in group),
                       losses=sum(g['winner']==foe for g in group))
    (RESULTS/'tiny.json').write_text(json.dumps(meta,indent=2))
    (RESULTS/'games.json').write_text(json.dumps([exhibition,*games],separators=(',',':')))
    print(meta['metrics'],meta['oracle'],meta['random'])


if __name__ == '__main__':
    run()
