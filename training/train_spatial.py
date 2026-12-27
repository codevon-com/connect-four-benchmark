"""Fit on frozen train data, compare with policy-only training on validation, then freeze."""
from datetime import datetime, timezone
import gzip
import json
from pathlib import Path
import platform
import subprocess
import time
import torch
from torch import nn
from torch.nn import functional as F
from game import Board
from dataset import SEED
from train import DEVICE, evaluate, objective
from spatial import Spatial, D, HEADS, DEPTH, E, CHANNELS, macs

BATCH, EPOCHS, LR = 256, 60, .003
ROOT=Path('output')


def data(split):
    assert split in ('train','validation')
    rows=json.loads(gzip.decompress(Path(f'training/datasets/{split}.json.gz').read_bytes()))
    boards=[Board(r['seq']) for r in rows]
    def tensor(items):
        return torch.tensor(items,device=DEVICE)
    x=tensor([b.tokens() for b in boards])
    legal=tensor([[s!=-100 for s in r['scores']] for r in rows])
    target=tensor([[c in r['optimal'] for c in range(7)] for r in rows])
    eligible=tensor([r['best']>=0 for r in rows])
    # Training labels only. No threat flags are part of the input or the deployed network.
    threats=[]
    for b,r in zip(boards,rows):
        other=b.immediate(True)
        threats.append([[float(c in r['immediate']),float(c in other)] for c in range(7)])
    return (x,target,legal,tensor(threats)), (x[eligible],target[eligible],legal[eligible])


def fit(train_data,train_eval,validation,auxiliary):
    torch.manual_seed(SEED)
    net=Spatial().to(DEVICE)
    head=nn.Linear(D,2).to(DEVICE)
    params=list(net.parameters())+(list(head.parameters()) if auxiliary else [])
    count=sum(p.numel() for p in params)
    assert count<=10000
    print('Parameters including training head',count,flush=True)
    optim=torch.optim.AdamW(params,lr=LR,weight_decay=.01)
    sched=torch.optim.lr_scheduler.CosineAnnealingLR(optim,EPOCHS,eta_min=.00008)
    curve,selected,best=[],0,(-1.,-float('inf'))
    path=ROOT/('aux.pt' if auxiliary else 'plain.pt')
    start=time.perf_counter()
    for epoch in range(1,EPOCHS+1):
        for idx in torch.randperm(len(train_data[0])).split(BATCH):
            idx=idx.to(DEVICE)
            x,y,mask,extra=(a[idx] for a in train_data)
            if torch.rand(()).item()<.5:
                x=x.reshape(-1,7,6).flip(1).reshape(-1,42)
                y,mask,extra=(a.flip(1) for a in (y,mask,extra))
            optim.zero_grad(set_to_none=True)
            tokens=net.tokenize(x)
            logits=net.readout(tokens)
            loss=objective(logits,y,mask)
            if auxiliary:
                # One-step completions for both sides, rewarded equally in each column.
                aux=F.binary_cross_entropy_with_logits(head(tokens),extra,reduction='none')
                loss=loss+.55*(aux*(1+2*extra)).mean()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(params,1.)
            optim.step()
        sched.step()
        valid=evaluate(net,validation)
        curve.append(dict(epoch=epoch,train=evaluate(net,train_eval),validation=valid))
        candidate=(valid['accuracy'],-valid['loss'])
        if candidate>best:
            selected,best=epoch,candidate
            torch.save({k:t.detach().cpu() for k,t in net.state_dict().items()},path)
        if epoch%5==0 or epoch==1:
            print('auxiliary' if auxiliary else 'plain',epoch,valid,round(time.perf_counter()-start,1),flush=True)
    return dict(auxiliary=auxiliary,checkpoint=selected,curve=curve,seconds=time.perf_counter()-start,
                trainingParameters=count,validation=curve[selected-1]['validation'])


def train():
    ROOT.mkdir(exist_ok=True)
    torch.set_num_threads(4)
    dataset,train_eval=data('train')
    _,validation=data('validation')
    runs=[]
    for auxiliary in [True,False]:
        run=fit(dataset,train_eval,validation,auxiliary)
        runs.append(run)
        (ROOT/f'candidate-{int(auxiliary)}.json').write_text(json.dumps(run))
    selected=max(runs,key=lambda r:(r['validation']['accuracy'],-r['validation']['loss']))
    state=torch.load(ROOT/('aux.pt' if selected['auxiliary'] else 'plain.pt'),map_location='cpu',weights_only=True)
    target=Path('public/models/spatial.bin')
    target.write_bytes(b''.join(t.numpy().astype('<f4').tobytes() for t in state.values()))
    hardware=subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip() if platform.system()=='Darwin' else platform.platform()
    meta=dict(date=datetime.now(timezone.utc).date().isoformat(),hardware=hardware,
              runtime='PyTorch '+str(torch.__version__)+' · '+DEVICE.upper(),python=platform.python_version(),
              seed=SEED,batch=BATCH,epochs=EPOCHS,lr=LR,
              architecture=dict(dim=D,embedding=E,heads=HEADS,depth=DEPTH,hidden=2*D,channels=CHANNELS),
              shapes={k:list(t.shape) for k,t in state.items()},params=sum(t.numel() for t in state.values()),
              fixed=0,bytes=target.stat().st_size,precision='FP32',macs=macs(),
              optimizer='AdamW · cosine decay',weightDecay=.01,loss='Optimal-set NLL'+(' + auxiliary BCE' if selected['auxiliary'] else ''),
              selection='Highest validation accuracy, then lowest validation loss',
              trials=[{k:v for k,v in trial.items() if k!='curve'} for trial in runs],**selected)
    (ROOT/'spatial-run.json').write_text(json.dumps(meta,indent=2))
    print('Selected',selected['auxiliary'],selected['checkpoint'],selected['validation'],meta['params'])


if __name__=='__main__':
    train()
