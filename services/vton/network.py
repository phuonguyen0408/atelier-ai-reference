"""Pixel-space conditional flow network for the FASHN v1.5 checkpoint layout."""
import math

import torch
from torch import nn
from torch.nn import functional as F


def group(**members):
    return nn.ModuleDict(members)


def norm(x):
    return F.layer_norm(x, (x.shape[-1],), eps=1e-6)


class Gain(nn.Module):
    def __init__(self, size):
        super().__init__()
        self.scale = nn.Parameter(torch.ones(size))

    def forward(self, x):
        return F.rms_norm(x.float(), (x.shape[-1],), eps=1e-6).to(x.dtype) * self.scale


def gains(size):
    return group(query_norm=Gain(size), key_norm=Gain(size))


def rotary_grid(rows, cols, axes, device):
    y, x = torch.meshgrid(torch.arange(rows, device=device), torch.arange(cols, device=device), indexing="ij")
    phases = []
    for coordinates, width in zip((torch.zeros_like(x), y, x), axes):
        frequencies = 10000 ** (-torch.arange(0, width, 2, device=device).float() / width)
        phases.append(coordinates.flatten()[:, None] * frequencies)
    phase = torch.cat(phases, dim=-1)
    return phase.cos(), phase.sin()


def rotate(x, grid):
    cos, sin = grid
    even, odd = x.float().reshape(*x.shape[:-1], -1, 2).unbind(-1)
    return torch.stack((even*cos - odd*sin, even*sin + odd*cos), dim=-1).flatten(-2).to(x.dtype)


def heads(projection, normalization, count):
    batch, length, triple = projection.shape
    q, k, v = projection.reshape(batch, length, 3, count, triple // (3*count)).permute(2, 0, 3, 1, 4)
    return normalization.query_norm(q), normalization.key_norm(k), v


def attend(q, k, v, grid):
    attended = F.scaled_dot_product_attention(rotate(q, grid), rotate(k, grid), v)
    return attended.transpose(1, 2).flatten(2)


def condition(x, shift, scale):
    return norm(x) * (1 + scale) + shift


class FusedBlock(nn.Module):
    def __init__(self, size, count):
        super().__init__()
        self.count = count
        self.size = size
        self.linear1 = nn.Linear(size, 7 * size)
        self.linear2 = nn.Linear(5 * size, size)
        self.modulation = group(lin=nn.Linear(size, 3 * size))
        self.norm = gains(size // count)

    def forward(self, tokens, control, grid):
        shift, scale, weight = self.modulation.lin(control).chunk(3, -1)
        features = self.linear1(condition(tokens, shift, scale))
        projection, mlp = features.split([3*self.size, 4*self.size], dim=-1)
        context = attend(*heads(projection, self.norm, self.count), grid)
        update = self.linear2(torch.cat((context, F.gelu(mlp, approximate="tanh")), dim=-1))
        return tokens + weight * update


class PairedBlock(nn.Module):
    def __init__(self, size, count):
        super().__init__()
        self.count = count
        for prefix in ("txt", "img"):
            setattr(self, prefix+"_attn", group(qkv=nn.Linear(size, 3*size),
                    norm=gains(size//count), proj=nn.Linear(size, size)))
            setattr(self, prefix+"_mod", group(lin=nn.Linear(size, 6*size)))
            setattr(self, prefix+"_mlp", nn.Sequential(nn.Linear(size, 4*size),
                    nn.GELU(approximate="tanh"), nn.Linear(4*size, size)))

    def forward(self, garment, person, control, grid):
        parts = []
        for prefix, tokens in (("txt", garment), ("img", person)):
            attn = getattr(self, prefix+"_attn")
            mods = getattr(self, prefix+"_mod").lin(control).chunk(6, -1)
            qkv = heads(attn.qkv(condition(tokens, *mods[:2])), attn.norm, self.count)
            parts.append((attn, mods, qkv, getattr(self, prefix+"_mlp"), tokens))
        joint = [torch.cat([part[2][i] for part in parts], dim=2) for i in range(3)]
        attended = attend(*joint, grid).split([garment.shape[1], person.shape[1]], dim=1)
        updated = []
        for (attn, mods, _, mlp, tokens), context in zip(parts, attended):
            residual = tokens + mods[2] * attn.proj(context)
            updated.append(residual + mods[5] * mlp(condition(residual, *mods[3:5])))
        return updated


class TryOnFlow(nn.Module):
    def __init__(self, size=1280, count=10, axes=(16, 56, 56), depths=(4, 8, 16), patch=12):
        super().__init__()
        self.patch = patch
        self.axes = axes
        self.x_embedder = group(proj=nn.Conv2d(7, size, patch, stride=patch))
        self.garment_embedder = group(proj=nn.Conv2d(4, size, patch, stride=patch))
        self.y_embedder = nn.Embedding(4, size)
        self.t_embedder = group(mlp=group(in_layer=nn.Linear(256, size), out_layer=nn.Linear(size, size)))
        self.register_buffer("patch_mixer_token", torch.zeros(1, 1, 3*patch**2))
        self.x_patch_mixer = nn.ModuleList(FusedBlock(size, count) for _ in range(depths[0]))
        self.double_blocks = nn.ModuleList(PairedBlock(size, count) for _ in range(depths[1]))
        self.single_blocks = nn.ModuleList(FusedBlock(size, count) for _ in range(depths[2]))
        self.final_layer = group(adaLN_modulation=nn.Sequential(nn.SiLU(), nn.Linear(size, 2*size)),
                                 linear=nn.Linear(size, 3*patch**2))

    def forward(self, noise, person, garment, category, time):
        batch, _, height, width = noise.shape
        p = self.patch
        rows, cols = height//p, width//p
        grid = rotary_grid(rows, cols, self.axes, noise.device)
        joint_grid = tuple(torch.cat((a, a)) for a in grid)
        image = self.x_embedder.proj(torch.cat((noise, person), dim=1)).flatten(2).transpose(1, 2)
        cloth = self.garment_embedder.proj(garment).flatten(2).transpose(1, 2)
        frequency = torch.exp(torch.arange(128, device=noise.device) * (-math.log(10000)/128))
        phase = 1000 * time.float().reshape(batch, 1) * frequency
        embedding = torch.cat((phase.cos(), phase.sin()), dim=1).to(noise.dtype)
        mlp = self.t_embedder.mlp
        vector = mlp.out_layer(F.silu(mlp.in_layer(embedding))) + self.y_embedder(category)
        control = F.silu(vector)[:, None, :]
        for block in self.x_patch_mixer:
            image = block(image, control, grid)
        for block in self.double_blocks:
            cloth, image = block(cloth, image, control, joint_grid)
        tokens = torch.cat((cloth, image), dim=1)
        for block in self.single_blocks:
            tokens = block(tokens, control, joint_grid)
        shift, scale = self.final_layer.adaLN_modulation(vector[:, None, :]).chunk(2, -1)
        pixels = self.final_layer.linear(condition(tokens[:, cloth.shape[1]:], shift, scale))
        return pixels.reshape(batch, rows, cols, 3, p, p).permute(0, 3, 1, 4, 2, 5).reshape_as(noise)
