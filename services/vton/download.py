#!/usr/bin/env python3
"""Download FASHN v1.5.0 checkpoint and DWPose models for local inference."""

import argparse
import os
from pathlib import Path

try:
    from huggingface_hub import hf_hub_download
except ImportError:
    print("Error: huggingface_hub is required.")
    print("Install: pip install huggingface_hub")
    exit(1)


def download_checkpoint():
    """Download FASHN v1.5.0 TryOnModel weights."""
    print("\n📥 Downloading FASHN TryOnModel (model.safetensors)...")
    print("   Source: https://huggingface.co/fashn-ai/fashn-vton-1.5")
    print("   Size: ~2 GB (may take 5-15 minutes)\n")

    try:
        path = hf_hub_download(
            repo_id="fashn-ai/fashn-vton-1.5",
            filename="model.safetensors",
            local_dir=os.getcwd()
        )
        print(f"   ✓ Saved to: {path}")
        return Path(path).parent
    except Exception as e:
        print(f"   ✗ Download failed: {e}")
        return None


def download_dwpose():
    """Download DWPose pose detection models."""
    dwpose_dir = Path("dwpose")
    dwpose_dir.mkdir(exist_ok=True)

    models = [
        ("yolox_l.onnx", "Person detection"),
        ("dw-ll_ucoco_384.onnx", "Keypoint estimation"),
    ]

    print("\n📥 Downloading DWPose models...")
    print("   Source: https://huggingface.co/fashn-ai/DWPose")
    print("   Total size: ~170 MB\n")

    for filename, desc in models:
        try:
            print(f"   • {desc} ({filename})...", end=" ", flush=True)
            path = hf_hub_download(
                repo_id="fashn-ai/DWPose",
                filename=filename,
                local_dir=str(dwpose_dir)
            )
            print("✓")
        except Exception as e:
            print(f"✗ ({e})")
            return False

    return True


def setup_env_file():
    """Create or update .env in repo root with VTON configuration."""
    env_path = Path(__file__).parent.parent.parent / ".env"
    
    weights_path = Path.cwd() / "model.safetensors"
    if not weights_path.exists():
        print(f"⚠️  Checkpoint not found at {weights_path}")
        return False

    vton_weights = Path.cwd()

    # Read existing .env or create new
    env_content = ""
    if env_path.exists():
        with open(env_path) as f:
            env_content = f.read()

    # Add or update VTON config
    if "ATELIER_VTON_WEIGHTS" in env_content:
        # Replace existing
        lines = env_content.split("\n")
        lines = [
            f"ATELIER_VTON_WEIGHTS={vton_weights}" if line.startswith("ATELIER_VTON_WEIGHTS=")
            else line
            for line in lines
        ]
        env_content = "\n".join(lines)
    else:
        # Append new
        env_content += f"\nATELIER_VTON_WEIGHTS={vton_weights}\nATELIER_VTON_DEVICE=cuda\n"

    with open(env_path, "w") as f:
        f.write(env_content)

    print(f"\n✓ Updated {env_path}")
    print(f"  ATELIER_VTON_WEIGHTS={vton_weights}")
    print(f"  ATELIER_VTON_DEVICE=cuda (or cpu)")
    return True


def verify_checkpoint():
    """Verify downloaded checkpoint structure."""
    print("\n🔍 Verifying checkpoint...")
    try:
        from checkpoint import inspect_checkpoint

        weights = Path("model.safetensors")
        if not weights.exists():
            print(f"   ✗ Checkpoint not found: {weights}")
            return False

        tensor_count = inspect_checkpoint(weights, verify_sha=False)
        print(f"   ✓ Valid FASHN v1.5 checkpoint with {tensor_count} tensors")
        return True

    except Exception as e:
        print(f"   ✗ Verification failed: {e}")
        return False


def main():
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Download to current directory
  python checkpoint.py --download
  
  # Verify existing checkpoint
  python checkpoint.py --verify model.safetensors
        """
    )
    parser.add_argument(
        "--download",
        action="store_true",
        help="Download FASHN checkpoint and DWPose models"
    )
    parser.add_argument(
        "--verify",
        type=Path,
        metavar="PATH",
        help="Verify checkpoint at PATH"
    )

    args = parser.parse_args()

    if not args.download and not args.verify:
        parser.print_help()
        return 1

    if args.verify:
        try:
            from checkpoint import inspect_checkpoint
            tensor_count = inspect_checkpoint(args.verify, verify_sha=False)
            print(f"✓ Valid checkpoint: {tensor_count} tensors")
            return 0
        except Exception as e:
            print(f"✗ Invalid checkpoint: {e}")
            return 1

    if args.download:
        weights_dir = download_checkpoint()
        if not weights_dir:
            return 1

        if not download_dwpose():
            print("\n⚠️  DWPose download failed. Inference will not work.")
            return 1

        if not verify_checkpoint():
            print("\n⚠️  Checkpoint verification failed.")
            return 1

        if not setup_env_file():
            print("\n⚠️  Failed to update .env file.")
            return 1

        print("\n✅ Setup complete!")
        print(f"\n📋 Next steps:")
        print(f"   1. Restart Node server: npm run dev")
        print(f"   2. Test endpoint: curl http://localhost:3000/api/health")
        print(f"   3. Upload photo in browser UI: http://localhost:3000/app/try-on")
        return 0

    return 0


if __name__ == "__main__":
    exit(main())
