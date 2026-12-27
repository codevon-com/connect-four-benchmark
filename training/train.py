from datetime import datetime, timezone
import json
import platform
import subprocess
import time
from pathlib import Path
import torch
from dataset import ROOT, SEED
from game import Board
from model import Tiny, D, E, HEADS, DEPTH, macs

BATCH, EPOCHS, LR = 256, 35, .003
DEVICE = 'mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu'


def data(name):
    rows = json.loads((ROOT / (name+'.json')).read_text())
    rows = [r for r in rows if r['best']>=0]
    return (torch.tensor([Board(r['seq']).tokens() for r in rows], device=DEVICE),
            torch.tensor([[c in r['optimal'] for c in range(7)] for r in rows], device=DEVICE, dtype=torch.bool),
            torch.tensor([[s!=-100 for s in r['scores']] for r in rows], device=DEVICE, dtype=torch.bool))


def objective(logits, target, legal):
    logp = logits.masked_fill(~legal,-torch.inf).log_softmax(1)
    return -torch.logsumexp(logp.masked_fill(~target,-torch.inf),1).mean()


@torch.no_grad()
def evaluate(model, split):
    x,y,legal = split
    logits = torch.cat([model(batch) for batch in x.split(512)])
    moves = logits.masked_fill(~legal,-torch.inf).argmax(1)
    return dict(loss=objective(logits,y,legal).item(), accuracy=y.gather(1,moves[:,None]).float().mean().item())


def train():
    torch.set_num_threads(4)
    torch.manual_seed(SEED)
    net = Tiny().to(DEVICE)
    train_data, validation = data('train'), data('validation')
    x,y,legal = train_data
    optimizer = torch.optim.AdamW(net.parameters(), lr=LR, weight_decay=.01)
    schedule = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, EPOCHS)
    curve, best, selected = [], float('inf'), 0
    start = time.perf_counter()
    for epoch in range(1,EPOCHS+1):
        for idx in torch.randperm(len(x)).split(BATCH):
            idx = idx.to(DEVICE)
            inputs, targets, mask = x[idx], y[idx], legal[idx]
            if torch.rand(()).item() < .5:
                inputs = inputs.view(-1,7,6).flip(1).reshape(-1,42)
                targets, mask = targets.flip(1), mask.flip(1)
            optimizer.zero_grad(set_to_none=True)
            loss = objective(net(inputs),targets,mask)
            loss.backward()
            optimizer.step()
        schedule.step()
        curve.append(dict(epoch=epoch, train=evaluate(net,train_data), validation=evaluate(net,validation)))
        print(curve[-1], round(time.perf_counter()-start,1), flush=True)
        if curve[-1]['validation']['loss'] < best:
            best = curve[-1]['validation']['loss']
            selected = epoch
            torch.save(net.cpu().state_dict(),'output/tiny.pt')
            net.to(DEVICE)
    duration = time.perf_counter()-start
    net.cpu().load_state_dict(torch.load('output/tiny.pt',map_location='cpu',weights_only=True))
    net.eval()
    blob, shapes = bytearray(), {}
    for name,t in net.state_dict().items():
        shapes[name] = list(t.shape)
        blob.extend(t.numpy().astype('<f4').tobytes())
    Path('public/models/tiny.bin').write_bytes(blob)
    hardware = subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'], text=True).strip() if platform.system()=='Darwin' else platform.platform()
    meta = dict(date=datetime.now(timezone.utc).date().isoformat(), hardware=hardware,
                runtime='PyTorch '+str(torch.__version__)+' · '+DEVICE.upper(), python=platform.python_version(),
                seed=SEED, batch=BATCH, epochs=EPOCHS, checkpoint=selected, lr=LR, seconds=duration,
                architecture=dict(dim=D, embedding=E, heads=HEADS, depth=DEPTH, hidden=2*D),
                shapes=shapes, params=sum(p.numel() for p in net.parameters()), fixed=0,
                bytes=len(blob), precision='FP32', macs=macs(), curve=curve,
                optimizer='AdamW · cosine decay', weightDecay=.01, loss='Negative log optimal-set mass')
    Path('output/run.json').write_text(json.dumps(meta,indent=2))


if __name__ == '__main__':
    train()
