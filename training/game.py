"""Python replay and sampling. All evaluations come from the native Oracle."""
import ctypes as ct
import hashlib
from pathlib import Path

BOOK = Path('public/7x6.book').read_bytes()
assert hashlib.sha256(BOOK).hexdigest() == '38f9834317c37d9516e45a21da598569a5d1556595686593d14c2e63f59c1f38'
lib = ct.CDLL('./output/oracle.so')
lib.book.restype = ct.c_void_p
ct.memmove(lib.book(), BOOK, len(BOOK))
lib.score.argtypes = [ct.c_uint64, ct.c_uint64, ct.c_int, ct.c_int]
CENTER = [3, 2, 4, 1, 5, 0, 6]


def connected(x):
    for d in [1, 6, 7, 8]:
        pair = x & (x >> d)
        if pair & (pair >> (2*d)):
            return True
    return False


class Board:
    def __init__(self, seq=''):
        self.seq, self.us, self.all, self.won = '', 0, 0, False
        for m in seq:
            self.play(int(m)-1)

    def legal(self):
        return [] if self.won else [c for c in range(7) if not self.all & (32 << (7*c))]

    def bit(self, c):
        base = 1 << (7*c)
        return (self.all + base) & (63*base)

    def play(self, c):
        move = self.bit(c)
        assert 0 <= c < 7 and move and not self.won
        self.won = connected(self.us | move)
        self.us ^= self.all
        self.all |= move
        self.seq += str(c+1)
        return self

    def tokens(self):
        return [1 if self.us & (1 << i) else 2 if self.all & (1 << i) else 0
                for i in range(49) if i % 7 != 6]

    def scores(self):
        assert self.legal()
        return [lib.score(self.us, self.all, len(self.seq), c) for c in range(7)]

    def immediate(self, other=False):
        stones = self.us ^ (self.all if other else 0)
        return [c for c in self.legal() if connected(stones | self.bit(c))]


def sample(rng, ply):
    while True:
        board = Board()
        for _ in range(ply):
            allowed = board.legal()
            rng.shuffle(allowed)
            c = next((c for c in allowed if not connected(board.us | board.bit(c))), None)
            if c is None:
                break
            board.play(c)
        if len(board.seq) == ply:
            return board


def canonical(tokens):
    return min(bytes(tokens), b''.join(bytes(tokens[c:c+6]) for c in range(36,-1,-6))).hex()


def result(x):
    return (x > 0) - (x < 0) if x != -100 else -2
