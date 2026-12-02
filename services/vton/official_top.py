"""Experimental official tops adapter. No downloads during runtime; opt-in only."""
import os
import time
import cv2
import numpy as np
from PIL import Image
import torch


class CpuPositionalEmbedding(torch.nn.Module):
    """Keep official float64 RoPE math on CPU, which supports float64 on macOS."""
    def __init__(self, original):
        super().__init__()
        self.original = original

    def forward(self, ids):
        return self.original(ids.cpu()).to(ids.device)


def semantic_top_composite(person, raw, source, target):
    """Semantic lower/identity protection with a per-column generated blouse hem.

    A source dress has no semantic upper/lower split. Ownership below the new
    hem is experimental and must be visually validated, especially for tucks.
    """
    if source.shape != (person.height, person.width) or target.shape != source.shape:
        raise ValueError('Semantic masks không khớp ảnh người.')
    top = target == 3
    ys, xs = np.where(top)
    if not len(xs):
        raise ValueError('Parser không nhận diện được blouse trong kết quả.')
    columns = np.unique(xs)
    hems = [np.where(top[:, x])[0].max() for x in columns]
    hem = np.interp(np.arange(person.width), columns, hems)
    below = np.arange(person.height)[:, None] > hem[None, :]
    lower = np.isin(source, [5, 6, 7]) | ((source == 4) & below)
    protected = lower | np.isin(source, [1, 2, 8, 9, 10, 11, 13, 14, 15, 17])
    edit = (top | (source == 3) | (source == 12) | (target == 12)) & ~protected
    # Inward feather leaves every protected pixel exactly unchanged.
    alpha = np.minimum(cv2.distanceTransform(edit.astype('uint8'), cv2.DIST_L2, 5)/2, 1)
    mask = Image.fromarray(np.rint(alpha*255).astype('uint8'))
    final = Image.composite(raw.resize(person.size, Image.Resampling.LANCZOS), person, mask)
    changed = np.any(np.asarray(final) != np.asarray(person), axis=2)
    if np.any(changed & protected):
        raise RuntimeError('Semantic preservation invariant failed.')
    return final, mask, lower, protected


class OfficialTopAdapter:
    def __init__(self, weights, device, dtype):
        os.environ['HF_HUB_OFFLINE'] = '1'
        os.environ['TRANSFORMERS_OFFLINE'] = '1'
        try:
            from fashn_vton import TryOnPipeline
        except ImportError as error:
            raise RuntimeError('Official tops cần môi trường riêng đã cài dependencies.') from error
        self.pipeline = TryOnPipeline(weights_dir=str(weights), device=str(device))
        self.pipeline.tryon_model.to(dtype=dtype)
        self.pipeline.inference_dtype = dtype
        if str(device).startswith('mps'):
            model = self.pipeline.tryon_model
            model.pe_embedder = CpuPositionalEmbedding(model.pe_embedder)

    def generate(self, person, garment, seed=42, steps=30, debug=None):
        started = time.monotonic()
        raw = self.pipeline(person_image=person, garment_image=garment, category='tops',
            garment_photo_type='flat-lay', segmentation_free=True, seed=seed,
            num_timesteps=steps).images[0]
        aligned = raw.resize(person.size, Image.Resampling.LANCZOS)
        source = self.pipeline.hp_model.predict(np.asarray(person))
        target = self.pipeline.hp_model.predict(np.asarray(aligned))
        final, mask, lower, protected = semantic_top_composite(person, aligned, source, target)
        if debug:
            debug('official-top', {'images': {'raw': raw, 'raw-aligned': aligned,
                'final': final, 'alpha': mask, 'source-labels': Image.fromarray(source.astype('uint8')),
                'target-labels': Image.fromarray(target.astype('uint8')),
                'lower': Image.fromarray(lower.astype('uint8')*255),
                'protected': Image.fromarray(protected.astype('uint8')*255)}})
        return final, {'seconds': round(time.monotonic()-started, 3),
            'strategy': 'official-top-semantic-experimental', 'category': 'tops'}
