"""Optional differential test using a separately built upstream executable and full book."""
import json
import random
import subprocess
import sys
from game import Board, sample
from dataset import SEED


def compare(exe, book):
    rng = random.Random(SEED)
    seqs = [sample(rng, n).seq for n in range(40) for _ in range(4)]
    lines = subprocess.check_output([exe, '-b', book, '-a'],input='\n'.join(seqs)+'\n',text=True)
    assert len(lines.splitlines()) == len(seqs)
    for s,line in zip(seqs,lines.splitlines()):
        expected = [int(v) if v!='-1000' else -100 for v in line.split()[-7:]]
        actual = Board(s).scores()
        assert expected == actual, (s,expected,actual)
    print(len(seqs),'positions identical across all columns')


if __name__=='__main__':
    compare(*sys.argv[1:])
