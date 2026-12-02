# Photo Try-On Engine — Hardware & Licensing

> Cập nhật setup 29/11/2026: máy hiện tại là Apple M5, RAM 24 GB, đã cài Python 3.11.14/PyTorch 2.6.0 và nạp checkpoint qua MPS. Lệnh chạy hiện tại và checksum nằm trong [services/vton/README.md](../services/vton/README.md). Các phần thiết kế/hardware Windows bên dưới là lịch sử và không thay thế kết quả thực nghiệm trên Mac.

## Model Family

**FASHN VTON v1.5.0** (Apache-2.0 source code)

- Official repo: https://github.com/fashn-AI/fashn-vton-1.5
- Commit: `7c0f10af3f91ad4048fe9729c470a13ef905d25a`
- Reference copy: `references/photo/fashn-vton-1.5-main/`
- Read-only: Atelier AI implements own pipeline under `services/vton/` using compatible weights

---

## Checkpoint & Weights

### Primary Model

| File | License | Source | Size | SHA256 (Announced) | Loaded By |
| --- | --- | --- | --- | --- | --- |
| `model.safetensors` | Apache-2.0 | https://huggingface.co/fashn-ai/fashn-vton-1.5/blob/main/model.safetensors | ~2 GB | `0a14430...` (revision tag in repo) | `safetensors.load_file()` → `TryOnModel.load_state_dict()` |

**Architecture**: MMDiT (Multi-stream Diffusion Transformer)
- Input: 864×576 RGB (H×W)
- Patch embedding: 12-pixel patches → 72×48 grid
- Hidden size: 1280 dimensions
- Heads: 10
- Blocks: 8 double-stream + 16 single-stream + 4 patch-mixer
- Output: 864×576 RGB (denoised garment-on-person)

**Tensor validation**: 366 tensors. Shapes checked before inference.

### Pose Detection (DWPose)

| File | License | Source | Size | Loaded By |
| --- | --- | --- | --- | --- |
| `yolox_l.onnx` | Apache-2.0 | https://huggingface.co/fashn-ai/DWPose | ~52 MB | `onnxruntime.Session()` |
| `dw-ll_ucoco_384.onnx` | Apache-2.0 | https://huggingface.co/fashn-ai/DWPose | ~116 MB | `onnxruntime.Session()` |

**Output**: 133 body/hand keypoints (OpenPose format)

### Human Parser (Clothing Segmentation)

| Component | License | Restriction | Loaded By |
| --- | --- | --- | --- |
| FashnHumanParser v0.1.1+ | SegFormer-derived | Non-commercial use only (SegFormer base) | Lazy-loaded by HuggingFace hub cache |
| Data: `SegFormer` weights | NVIDIA Research | Academic + attribution required | Auto-cached |

**Note**: Human parser is used for clothing segmentation (category-dependent masking). **Non-commercial restriction applies**. For public deployment, verify license compliance or use alternative segmentation method.

---

## Hardware Requirements

### Minimum (CPU inference)

- **CPU**: Intel i7-8700K or equivalent
- **RAM**: 16 GB system + 2 GB reserved for model
- **Storage**: 2.5 GB (weights + cache)
- **Latency**: ~180–300 seconds per image (inference only; pose detection adds ~10–20s)

### Recommended (GPU inference)

#### NVIDIA (CUDA)

| GPU | VRAM | Peak Inference | Latency (30 steps) | Supported |
| --- | --- | --- | --- | --- |
| RTX 4090 | 24 GB | ~12 GB | 3–5 seconds | ✅ |
| RTX 4080 | 16 GB | ~10 GB | 4–7 seconds | ✅ |
| RTX 4070 Ti | 12 GB | ~9 GB | 6–10 seconds | ✅ |
| RTX 3080 | 10 GB | ~8 GB | 8–15 seconds | ✅ |
| RTX 2080 Ti | 11 GB | ~8 GB | 10–20 seconds | ✅ |
| RTX 2060 | 6 GB | ~5 GB | Likely OOM | ⚠️ Test required |
| RTX 2050 | 4 GB | Unknown | Very likely OOM | ❌ Insufficient |
| Tesla T4 (Colab) | 16 GB | ~10 GB | 5–8 seconds | ✅ |

**Note**: Peak VRAM occurs during reverse diffusion loop. Actual usage depends on:
- Classifier-free guidance scale (default: 7.5)
- Number of inference steps (default: 30)
- Batch size (single image = 1)

#### AMD/Other

- **ROCm (RDNA2+)**: Compatible via `onnxruntime-gpu` or PyTorch with ROCm backend. Requires testing.
- **Apple Metal**: CPU fallback or eager attention; no native GPU acceleration for diffusion models.
- **Intel Arc**: Requires XPU backend; not currently tested.

---

## Network Architecture

### Input Branches

**Person branch**:
- RGB person photo (noise-added for reverse diffusion)
- Person RGB (original, for context)
- Pose grayscale (133 keypoints + limb connections drawn)

**Garment branch**:
- Garment RGB (extracted, optionally segmented)
- Garment pose (same person keypoints, for reference)

**Conditioning**:
- Category label: 1 (tops), 2 (bottoms), 3 (one-pieces)
- Classifier-free guidance scale (7.5 default)

### Output

- 864×576 RGB image (PIL format for saving or further processing)

---

## Preprocessing Pipeline

```
Input photos (variable size)
    ↓
[Aspect-preserving resize to 864×864 or similar]
    ↓
[Run DWPose detection → 133 keypoints]
    ↓
[Category-based segmentation (human parser)]
    ↓
[Create agnostic person image: RGB + pose grid]
    ↓
[Create garment image: cropped + pose overlay]
    ↓
[Normalize to [-1, 1] range]
    ↓
[Pad to 864×576]
    ↓
Inference
```

**Category-specific masking**:
- **Tops**: Preserve arms, neck, upper torso; mask lower body
- **Bottoms**: Preserve lower body; mask arms and upper torso
- **One-pieces**: Preserve arms; apply full body conditioning
- **Flat-lay mode**: Use dummy pose (no person detection needed)

---

## Device Configuration (Atelier AI)

Environment variables in root `.env`:

```bash
# Path to weights directory (required for inference)
ATELIER_VTON_WEIGHTS=/path/to/weights

# Device: 'cuda', 'cpu', or auto (default auto)
ATELIER_VTON_DEVICE=cuda

# Data directory for temporary processing (optional, defaults to /tmp)
ATELIER_VTON_TMPDIR=/tmp/atelier-vton

# Disable inference by not setting ATELIER_VTON_WEIGHTS (optional)
# If unset, /health returns inference_ready=false
```

**Setup checklist**:
1. Download weights via `python services/vton/checkpoint.py --download`
2. Set `ATELIER_VTON_WEIGHTS` in `.env`
3. Restart Node server: `npm run dev`
4. Verify: `curl http://localhost:3000/api/health` → `"inference_ready": true`

---

## Service Contract

### FastAPI Endpoints

**GET `/health`**
```json
{
  "ok": true,
  "inference_ready": true,
  "reason": null,
  "device": "cuda",
  "dtype": "float32",
  "vram_allocated_mb": 1024
}
```

**POST `/try-on`**

Request:
```json
{
  "person": "data:image/webp;base64,UklGRi4AAAAA...",
  "garment": "data:image/webp;base64,UklGRi4AAAAA...",
  "category": "tops"
}
```

Response (success):
```json
{
  "image": "data:image/webp;base64,UklGRi4AAAAA...",
  "latency_ms": 4200,
  "category": "tops"
}
```

Response (error):
```json
{
  "detail": "Chưa xử lý được ảnh trên thiết bị inference.",
  "status_code": 503
}
```

**Error codes**:
- `400`: Invalid image (non-image, bad dimensions, oversized)
- `429`: Previous inference still running (concurrency limit)
- `503`: GPU OOM, model not loaded, or category mismatch

---

## Testing & Verification

### Checkpoint Validation

Before inference, run:
```bash
python services/vton/checkpoint.py --verify-sha256 /path/to/model.safetensors
```

Checks:
- File exists and is readable
- Safetensors header valid
- 366 tensors present
- Key layer shapes correct (MMDiT blocks)
- Optionally: SHA256 matches announced hash (requires offline checksum file)

### Fixture Testing

```bash
python -m pytest services/vton/ -v
```

Fixtures:
- Load weights + verify tensor count
- Preprocess 3 test images (tops, bottoms, one-piece)
- Run mock inference on CPU (validate graph, skip actual diffusion)
- Measure VRAM on GPU (if available)

### Integration Testing

Browser test suite (`npm run test:browser`):
- Photo upload form renders
- Request sent to `/try-on` endpoint
- Response image displays (success) or error message (failure)
- No auto-upload; explicit "Save photo" action only

---

## Known Limitations

1. **Requires checkpoint files**: 2 GB download (HuggingFace Hub) before first use. No automatic download by default.
2. **GPU-dependent latency**: 3–5s on RTX 4090; 20–60s on CPU. Mobile/low-end GPUs not tested.
3. **Clothing segmentation license**: Human parser uses SegFormer (non-commercial restriction). Alternative segmentation needed for commercial deployment.
4. **No real-time**: 30-step diffusion minimum. Streaming is not supported.
5. **Category mandatory**: Must specify tops, bottoms, or one-pieces. Mixed categories require multiple calls.
6. **Image size constraints**: Min 256×256, max 2048×2048 (inputs rescaled to 864×576). Unusual aspect ratios may crop/distort.
7. **Pose detection required**: If DWPose fails (e.g., no person in image), inference will fail or use dummy pose.
8. **No video**: Single images only. For video VTON, batch per frame or use temporal interpolation (out of scope).

---

## References

- FASHN VTON GitHub: https://github.com/fashn-AI/fashn-vton-1.5
- Paper (if published): [Link to research paper]
- HuggingFace Model Card: https://huggingface.co/fashn-ai/fashn-vton-1.5
- DWPose Paper: https://arxiv.org/abs/2307.04842
- SegFormer License: https://github.com/NVlabs/SegFormer/blob/master/LICENSE

---

## Atelier-specific Notes

- Inference pipeline is **opt-in**: User explicitly uploads photo + clicks "Try-On"
- Results are **temporary**: Stored in browser IndexedDB, not persisted server-side unless user exports
- Output is **verified**: Generated image dimensions match input; content not logged or cached
- Error messaging: All Vietnamese UX; descriptive hints for common failures (OOM, bad image, missing weights)
- Fallback: If GPU unavailable or weights missing, UI shows graceful message; `/health` returns `inference_ready: false`
