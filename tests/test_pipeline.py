"""Run via PYTHONPATH=training python -m unittest discover -s tests."""
import gzip
import json
import unittest
from pathlib import Path
from game import Board, canonical, result
from dataset import counts
from metrics import metrics
from league import elo

DATA = Path('training/datasets')
RESULTS = Path('public/results')


def exhaustive(history):
    """Independent literal array minimax. No bitboards, pruning, book or shared game code."""
    board = [[] for _ in range(7)]
    for n, move in enumerate(history):
        board[int(move)-1].append(n%2)

    def score(c,n):
        if len(board[c])==6:
            return -100
        row = len(board[c])
        board[c].append(n%2)
        for dx,dy in [(1,0),(0,1),(1,1),(-1,1)]:
            total=1
            for step in [1,-1]:
                x,y=c+step*dx,row+step*dy
                while 0<=x<7 and 0<=y<len(board[x]) and board[x][y]==n%2:
                    total+=1
                    x+=step*dx
                    y+=step*dy
            if total>=4:
                board[c].pop()
                return (43-n)//2
        value = 0 if n==41 else -max(score(i,n+1) for i in range(7))
        board[c].pop()
        return value
    return [score(i,len(history)) for i in range(7)]


class Pipeline(unittest.TestCase):
    def test_independent_endgames(self):
        rows=json.loads(gzip.decompress((DATA/'test.json.gz').read_bytes()))
        quiet=[r for r in rows if len(r['seq'])>=35 and not r['immediate']]
        selected=quiet[:40]+[r for r in rows if len(r['seq'])>=35][:80]
        self.assertGreaterEqual(len(selected),100)
        for row in selected:
            self.assertEqual(exhaustive(row['seq']),Board(row['seq']).scores(),row['seq'])

    def test_integrity(self):
        summary=json.loads((RESULTS/'tiny.json').read_text())['dataset']
        seen=set()
        for split in ['train','validation','test']:
            rows=json.loads(gzip.decompress((DATA/(split+'.json.gz')).read_bytes()))
            self.assertEqual(counts(rows),summary[split])
            for row in rows:
                b=Board(row['seq'])
                key=canonical(b.tokens())
                self.assertNotIn(key,seen)
                seen.add(key)
                valid=[i for i,s in enumerate(row['scores']) if s!=-100]
                self.assertEqual(valid,b.legal())
                self.assertEqual(row['immediate'],b.immediate())
                values=list(map(result,row['scores']))
                self.assertEqual(row['best'],max(values))
                self.assertEqual(row['optimal'],[i for i,v in enumerate(values) if v==max(values)])
            for key in ('traps','uniqueWin','soleEscape'):
                self.assertGreater(summary[split][key],0)
        self.assertEqual(len(seen),32000)

    def test_metrics(self):
        decisions=json.loads(gzip.decompress((RESULTS/'decisions.json.gz').read_bytes()))
        measured=metrics(decisions)
        self.assertEqual(measured,json.loads((RESULTS/'tiny.json').read_text())['metrics'])
        good=next(r for r in decisions if r['best']==1 and len(r['optimal'])>1)
        drop=next(r for r in decisions if r['best']==0 and r['choice'] not in r['optimal'])
        lost=next(r for r in decisions if r['best']==-1)
        sample=metrics([dict(good,choice=good['optimal'][-1]),drop,lost])
        self.assertEqual(sample['accuracy']['rate'],.5)
        self.assertEqual(sample['blunder']['rate'],.5)
        self.assertEqual(sample['lost'],1)
        self.assertIsNone(elo(json.loads((RESULTS/'games.json').read_text())))

    def test_duel(self):
        from duel import starts, interval
        series=json.loads((RESULTS/'duel.json').read_text())
        games=series['games']
        expected=starts()
        self.assertEqual([g['start'] for g in games[::2]],expected)
        self.assertEqual([g['start'] for g in games[1::2]],expected)
        self.assertEqual(elo(games[::-1]),series['ratings'])
        self.assertEqual(interval(games,series['pair'][0]),series['deltaCI'])
        self.assertEqual(len({canonical(Board(s).tokens()) for s in expected}),300)
        data=json.loads(gzip.decompress((RESULTS/'spatial-decisions.json.gz').read_bytes()))
        self.assertEqual(metrics(data),json.loads((RESULTS/'spatial.json').read_text())['metrics'])
