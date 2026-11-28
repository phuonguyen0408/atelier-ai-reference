"""Read the local safetensors header without loading tensors or starting CUDA."""

import argparse
import hashlib
import json
from math import prod
from pathlib import Path
import re
import sys


PUBLISHED_SHA256 = "d6cd38286885bc29fa487ea9383f80ffeb95862e7747c630d42c5d3c05bdd35a"
EXPECTED_SHAPES = {
    "x_embedder.proj.weight": [1280, 7, 12, 12],
    "garment_embedder.proj.weight": [1280, 4, 12, 12],
    "y_embedder.weight": [4, 1280],
    "patch_mixer_token": [1, 1, 432],
}
EXPECTED_BLOCKS = {"double_blocks": 8, "single_blocks": 16, "x_patch_mixer": 4}


def inspect_checkpoint(path: Path, *, verify_sha=False):
    with path.open("rb") as checkpoint:
        start = checkpoint.read(8)
        header_length = int.from_bytes(start, "little")
        if len(start) != 8 or not 2 <= header_length <= 2_000_000:
            raise ValueError("Invalid safetensors header length.")
        raw = checkpoint.read(header_length)
        if len(raw) != header_length:
            raise ValueError("Incomplete safetensors header.")
        tensors = json.loads(raw)
        if not isinstance(tensors, dict):
            raise ValueError("Invalid safetensors tensor metadata.")

        for name, shape in EXPECTED_SHAPES.items():
            info = tensors.get(name)
            if not isinstance(info, dict) or info.get("shape") != shape:
                raise ValueError(f"Unexpected FASHN v1.5 tensor shape for {name}.")
            if info.get("dtype") not in {"BF16", "F32"}:
                raise ValueError(f"Unexpected FASHN v1.5 tensor type for {name}.")

        for family, count in EXPECTED_BLOCKS.items():
            pattern = re.compile(rf"^{family}\.(\d+)\.")
            indices = {int(match[1]) for key in tensors if (match := pattern.match(key))}
            if indices != set(range(count)):
                raise ValueError(f"Unexpected FASHN v1.5 layer indices for {family}.")

        available_bytes = path.stat().st_size - header_length - 8
        spans = []
        for name, info in tensors.items():
            if name == "__metadata__":
                continue
            offsets = info.get("data_offsets") if isinstance(info, dict) else None
            if (not isinstance(offsets, list) or len(offsets) != 2 or
                any(type(offset) is not int for offset in offsets) or
                not 0 <= offsets[0] < offsets[1] <= available_bytes):
                raise ValueError(f"Invalid or truncated tensor offsets for {name}.")
            shape = info.get("shape")
            item_bytes = {"BF16": 2, "F32": 4}.get(info.get("dtype"))
            if (not isinstance(shape, list) or any(type(axis) is not int or axis <= 0 for axis in shape)
                or not item_bytes or offsets[1] - offsets[0] != prod(shape) * item_bytes):
                raise ValueError(f"Invalid tensor size or type for {name}.")
            spans.append(offsets)
        end = 0
        for start, stop in sorted(spans):
            if start != end:
                raise ValueError("Safetensors data contains an overlap or gap.")
            end = stop
        if end != available_bytes:
            raise ValueError("Safetensors data contains trailing content.")
        if verify_sha:
            checkpoint.seek(0)
            if hashlib.file_digest(checkpoint, "sha256").hexdigest() != PUBLISHED_SHA256:
                raise ValueError("SHA-256 does not match the published FASHN VTON v1.5 weights.")

        return len(tensors) - int("__metadata__" in tensors)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--verify-sha256", action="store_true")
    args = parser.parse_args()
    try:
        count = inspect_checkpoint(args.file, verify_sha=args.verify_sha256)
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    print(f"Header preflight passed for {count} tensors. Loading and inference remain untested by this check.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
