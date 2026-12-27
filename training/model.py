"""A column-token transformer. Every parameter is learned from scratch."""
import torch
from torch import nn

D, HEADS, DEPTH, E = 32, 4, 2, 8


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.qkv = nn.Linear(D, 3*D)
        self.proj = nn.Linear(D, D)
        self.norm1 = nn.LayerNorm(D)
        self.expand = nn.Linear(D, 2*D)
        self.reduce = nn.Linear(2*D, D)
        self.norm2 = nn.LayerNorm(D)

    def forward(self, x):
        q, k, v = self.qkv(x).reshape(-1,7,3,HEADS,D//HEADS).permute(2,0,3,1,4).unbind(0)
        attention = ((q @ k.transpose(-1,-2)) * ((D//HEADS)**-0.5)).softmax(-1)
        joined = (attention @ v).transpose(1,2).reshape(-1,7,D)
        x = self.norm1(x+self.proj(joined))
        return self.norm2(x+self.reduce(self.expand(x).relu()))


class Tiny(nn.Module):
    def __init__(self):
        super().__init__()
        self.cell = nn.Embedding(3,E)
        self.column = nn.Linear(6*E,D)
        self.position = nn.Embedding(7,D)
        self.blocks = nn.Sequential(*(Block() for _ in range(DEPTH)))
        self.policy = nn.Linear(D,1)

    def forward(self, tokens):
        columns = self.cell(tokens).reshape(-1,7,6*E)
        h = self.column(columns) + self.position.weight
        return self.policy(self.blocks(h)).squeeze(-1)


def macs():
    return 7*(6*E*D + DEPTH*(8*D*D + 2*7*D) + D)
