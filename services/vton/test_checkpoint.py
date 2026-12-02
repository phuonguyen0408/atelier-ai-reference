"""Lightweight checkpoint.py and core utilities tests (no PyTorch needed)."""

import tempfile
from pathlib import Path

from .checkpoint import PUBLISHED_SHA256, EXPECTED_SHAPES, EXPECTED_BLOCKS


def test_checkpoint_constants():
    """Verify checkpoint validation constants are properly defined."""
    # SHA256 hash must be 64-character hex string
    assert isinstance(PUBLISHED_SHA256, str)
    assert len(PUBLISHED_SHA256) == 64
    assert all(c in "0123456789abcdef" for c in PUBLISHED_SHA256.lower())

    # Expected tensor shapes for MMDiT architecture
    assert "x_embedder.proj.weight" in EXPECTED_SHAPES
    assert EXPECTED_SHAPES["x_embedder.proj.weight"] == [1280, 7, 12, 12]
    assert EXPECTED_SHAPES["garment_embedder.proj.weight"] == [1280, 4, 12, 12]
    assert EXPECTED_SHAPES["y_embedder.weight"] == [4, 1280]
    assert EXPECTED_SHAPES["patch_mixer_token"] == [1, 1, 432]

    # Block counts must match FASHN v1.5 architecture
    assert EXPECTED_BLOCKS["double_blocks"] == 8
    assert EXPECTED_BLOCKS["single_blocks"] == 16
    assert EXPECTED_BLOCKS["x_patch_mixer"] == 4

    print("✓ Checkpoint validation constants verified")


def test_invalid_safetensors_header():
    """Test that invalid safetensors headers are rejected."""
    from .checkpoint import inspect_checkpoint
    import sys

    with tempfile.NamedTemporaryFile(suffix=".safetensors", delete=False) as tmp:
        # Write incomplete header (too short)
        tmp.write(b"\x04\x00\x00\x00")
        tmp.flush()
        tmp_path = Path(tmp.name)

    try:
        inspect_checkpoint(tmp_path)
        assert False, "Should have raised ValueError"
    except ValueError as e:
        assert "Invalid safetensors header" in str(e) or "Incomplete" in str(e)
        print(f"✓ Rejected invalid header: {e}")
    finally:
        tmp_path.unlink()


if __name__ == "__main__":
    test_checkpoint_constants()
    test_invalid_safetensors_header()
    print("\n✅ All checkpoint tests passed!")
