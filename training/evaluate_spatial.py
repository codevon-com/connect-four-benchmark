"""Score the frozen spatial model on the same holdout and paired controls as the first model."""
import gzip
import json
from pathlib import Path
import torch
from dataset import counts, SEED
from duel import load_model, policy, RESULTS
from game import Board
from league import starts, play, league
from metrics import metrics


@torch.inference_mode()
def run():
    torch.set_num_threads(1)
    model=load_model('spatial')
    meta=json.loads(Path('output/spatial-run.json').read_text())
    splits={s:json.loads(gzip.decompress(Path('training/datasets/'+s+'.json.gz').read_bytes()))
            for s in ('train','validation','test')}
    test=splits['test']
    fixtures=[]
    for i,r in enumerate(test):
        b=Board(r['seq'])
        raw=model(torch.tensor([b.tokens()]))[0].tolist()
        r['choice']=max(b.legal(),key=lambda c:raw[c])
        r['raw']=max(range(7),key=lambda c:raw[c])
        if i<40:
            fixtures.append(dict(seq=b.seq,tokens=b.tokens(),logits=raw,scores=r['scores']))
    examples=[]
    for correct in (True,False):
        examples.extend([r for r in test if r['best']>=0 and len(r['optimal'])==1 and not r['immediate']
                         and (r['choice'] in r['optimal'])==correct][:3])
    meta.update(dataset={k:counts(v) for k,v in splits.items()},metrics=metrics(test),examples=examples,
                creator='OpenAI Codex',version=None,elo=None,
                research=dict(tools=['PyTorch','Vite','Playwright'],llmCostUSD=None,trainingCostUSD=None,
                              tokens=None,researchSeconds=None,experiments=2,discarded=1,prompt=None))
    print(meta['metrics'],flush=True)
    Path('tests/spatial-parity.json').write_text(json.dumps(fixtures,separators=(',',':')))
    (RESULTS/'spatial-decisions.json.gz').write_bytes(gzip.compress(json.dumps(test,separators=(',',':')).encode(),mtime=0))
    policies={'spatial':policy(model)}
    exhibition=play('',('spatial','oracle'),policies,SEED)
    games=list(league(starts(test),policies))
    for foe in ('oracle','random'):
        group=[g for g in games if foe in g['pair']]
        meta[foe]=dict(wins=sum(g['winner']=='spatial' for g in group),
                       draws=sum(g['winner'] is None for g in group),
                       losses=sum(g['winner']==foe for g in group))
    (RESULTS/'spatial.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n')
    (RESULTS/'spatial-games.json').write_text(json.dumps([exhibition,*games],separators=(',',':')))
    print(meta['oracle'],meta['random'])


if __name__=='__main__':
    run()
