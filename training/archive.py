"""Archive the original compact arrays, preserving the split and exact training order."""
import gzip
from pathlib import Path

splits = ('train','validation','test')


def archive():
    data = Path('output/data')
    store = Path('training/datasets')
    store.mkdir(exist_ok=True)
    for name in splits:
        blob = (data/(name+'.json')).read_bytes()
        (store/(name+'.json.gz')).write_bytes(gzip.compress(blob,mtime=0))


if __name__=='__main__':
    archive()
