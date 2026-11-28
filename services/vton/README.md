# Photo Try-On service — own implementation

This is an API contract, not an inference implementation. FASHN VTON source is read-only reference under `references/photo/`. Do not install/import the local FASHN project. Review actual source, license and checkpoints first. Implement architecture, preprocessing, checkpoint loading, inference and postprocessing in owned modules here, with compatible legally usable weights if selected. Training from scratch is not required if compatible weights can be used. Do not promise compatibility before testing.

Run contract only (optional): create Python venv, install `fastapi uvicorn`, then from this directory run `python -m uvicorn app:app --host 127.0.0.1 --port 8001`. Set `VTON_URL=http://127.0.0.1:8001` in root `.env`. `/health` reports inference_ready false; `/try-on` returns 501, never fake results. The Node proxy passes 501 to the UI.

Before inference: image decode/type/dimension limits, explicit consent, short-lived private data, concurrency limits and timeout, no image logging, GPU memory tests, documented dependencies, license notices and visual acceptance tests. Weights not bundled. FASHN is clothing-only; jewelry image try-on is separate research.

## Checkpoint preflight

From the repository root, run python services/vton/checkpoint.py path/to/model.safetensors --verify-sha256 for an already available local file. It checks the selected tensor shapes, block counts and byte ranges. Optional hashing verifies the exact published FASHN v1.5 file. It never downloads weights or starts CUDA. See [hardware and licenses](../../docs/VTON_ENGINE.md).
