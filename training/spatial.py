"""Convolutional tokenizer followed by a column transformer. All weights are learned."""
import torch
from torch import nn
from torch.nn import functional as F

D, HEADS, DEPTH, E, CHANNELS = 16, 2, 1, 4, 16


class Attention(nn.Module):
    def __init__(self):
        super().__init__()
        self.qkv = nn.Linear(D, 3*D)
        self.proj = nn.Linear(D, D)
        self.norm1 = nn.LayerNorm(D)
        self.expand = nn.Linear(D, 2*D)
        self.reduce = nn.Linear(2*D, D)
        self.norm2 = nn.LayerNorm(D)

    def forward(self, x):
        q, k, v = self.qkv(x).reshape(-1, 7, 3, HEADS, D//HEADS).permute(2, 0, 3, 1, 4).unbind(0)
        weights = ((q @ k.transpose(-1,-2)) * ((D//HEADS)**-0.5)).softmax(-1)
        context = (weights @ v).transpose(1,2).reshape(-1,7,D)
        x = self.norm1(x + self.proj(context))
        return self.norm2(x + self.reduce(F.relu(self.expand(x))))


class Spatial(nn.Module):
    def __init__(self):
        super().__init__()
        self.cell = nn.Embedding(3, E)
        self.stem = nn.ModuleList([nn.Conv2d(n,CHANNELS,3,padding=1) for n in (E,CHANNELS,CHANNELS)])
        self.column = nn.Linear(6*CHANNELS, D)
        self.position = nn.Embedding(7, D)
        self.blocks = nn.Sequential(Attention())
        self.policy = nn.Linear(D,1)

    def tokenize(self, tokens):
        # Spatial coordinates are column and height, in that order.
        x = self.cell(tokens).reshape(-1,7,6,E).permute(0,3,1,2)
        for layer in self.stem:
            x = F.relu(layer(x))
        return self.column(x.permute(0,2,3,1).reshape(-1,7,6*CHANNELS))

    def readout(self, columns):
        h = self.blocks(columns + self.position.weight)
        return self.policy(h).squeeze(-1)

    def forward(self,tokens):
        return self.readout(self.tokenize(tokens))


def macs():
    return 42*9*CHANNELS*(E+2*CHANNELS) + 7*(6*CHANNELS*D+8*D*D+2*7*D+D)
