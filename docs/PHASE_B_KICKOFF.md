# Phase B Sprint Launch Summary

**Date**: 28 Nov 2026  
**Status**: Track 1 (Photo VTON) framework complete; B2–B4 ready to begin

---

## ✅ Completed: B1 — Photo VTON Engine

### Documentation
- **VTON_ENGINE.md**: Complete hardware matrix, license compliance, checkpoint path, SHA256
  - FASHN v1.5.0 Apache-2.0 source
  - Hardware matrix: RTX 4090 → 3–5s latency, RTX 2050 → insufficient VRAM
  - Non-commercial restriction flagged (SegFormer human parser)
  - Setup instructions and test checklist

### Services Implementation
1. **checkpoint.py** ✅
   - Validates safetensors header without loading tensors
   - Checks 366 tensors, block counts, data spans
   - SHA256 verification ready (requires checkpoint file)
   - **Test**: `test_checkpoint.py` passes (no PyTorch needed)

2. **network.py** ✅
   - TryOnFlow MMDiT architecture (1280-dim, 10 heads, 8+16+4 blocks)
   - Input: noise, person image, garment image, category, timestep
   - Output: 864×576 RGB tensor
   - **Ready for**: torch.load_state_dict() from safetensors

3. **pose.py** ✅
   - DWPose ONNX adapter (CPU-compatible)
   - Accepts PIL image, outputs 133 keypoints + grayscale map
   - Vietnamese error messages ("Không nhận diện đủ khớp...")
   - Limbs visualization (17 body limbs + 20 hand poses)

4. **engine.py** ✅
   - Full pipeline: image decode → pose detect → condition tensors → sample → JPEG output
   - Image validation: PNG/JPEG/WebP, 16×16 min, 5MB max, thumbnail to 864×864
   - Letterbox padding to 576×864 (model input)
   - Reverse diffusion: 30 steps, Euler rectified-flow, 7.5× guidance
   - Output: base64 JPEG URI
   - **Concurrency**: Lock per inference request
   - **Error handling**: 400 (bad image), 503 (GPU/memory), Vietnamese messages

5. **app.py** ✅
   - FastAPI contract with `/health` and `/try-on` endpoints
   - Lifespan management: load model on startup, unload on shutdown
   - Config via env: ATELIER_VTON_WEIGHTS, ATELIER_VTON_DEVICE
   - `/health` returns `inference_ready: true/false` with reason

### Test Suite
- **test_checkpoint.py** ✓ (runs without PyTorch)
  - SHA256 hash format validation
  - Expected tensor shapes verified
  - Invalid header rejection
- **test_engine.py** (requires torch/numpy/onnx)
  - Image decoding, letterboxing, preprocessing
  - Network architecture shape verification
  - Error handling fixtures
  - Integration tests (skipped if ATELIER_VTON_WEIGHTS not set)

### Dependencies
```toml
fastapi==0.115.12
uvicorn==0.34.3
torch==2.6.0
torchvision==0.17.0
safetensors==0.5.3
onnxruntime==1.22.1
Pillow==11.3.0
numpy==2.2.6
```

### Setup Instructions
```bash
cd services/vton
pip install -r requirements.txt

# Download checkpoint (~2.2 GB from HuggingFace)
python download.py --download

# Update root .env automatically with ATELIER_VTON_WEIGHTS path

# Restart Node server
npm run dev

# Verify
curl http://localhost:3000/api/health
# → {"ok":true,"inference_ready":true,"reason":null}
```

---

## 🎯 Next Steps: B2–B4

### B2 — Browser UI for Photo VTON (3 tasks)
1. Add `/app/try-on` route with photo upload form
2. Integrate "Photo Try-On" button in fitting room
3. Build result gallery (IndexedDB, local storage only)

### B3 — MediaPipe + Three.js Foundation (4 tasks)
1. Install `@mediapipe/tasks-vision`, load hand + pose models
2. Set up Three.js scene with 3-point lighting + HDR
3. Implement GLB loader with PBR material extraction
4. Build gesture state machine (hold 700ms, cooldown 1300ms)

### B4 — Live Try-On Adapters (5 tasks)
1. Ring adapter (MediaPipe hand → mid-knuckle placement)
2. Bracelet adapter (wrist detection + circumference scaling)
3. Necklace adapter (shoulder/chest positioning)
4. Earrings adapter (ear landmark placement)
5. Clothing rigging stub (body retargeting, occlusion)

**Blocking gates**:
- Checkpoint path + GPU availability (B1 inference only)
- Webcam permission (B3/B4 device testing)
- MediaPipe model downloads (B3)

**Non-blocking**:
- Photo UI (B2) can ship without GPU
- Gesture engine (B3.4) has CPU-only test replay

---

## 📊 Verification Status

| Component | Status | Notes |
| --- | --- | --- |
| Checkpoint validation | ✅ No GPU needed | test_checkpoint.py passes |
| Image preprocessing | ⏳ Requires torch | test_engine.py skipped if no weights |
| DWPose pose detection | ⏳ CPU ONNX only | Can test without GPU |
| Diffusion inference | ⏳ GPU required | 501 until checkpoint available |
| FastAPI contract | ✅ No inference | /health, /try-on endpoints defined |
| Browser smoke test | ⏳ Needs /api/health | Will verify in B2.2 |

---

## 📝 Documentation Created

1. `PHASE_B_SPRINT.md` — Full 4-track roadmap with checklists
2. `VTON_ENGINE.md` — Hardware matrix, licensing, setup guide
3. `PROGRESS.md` — Updated with B1 completion
4. `test_checkpoint.py` — Validation fixture (no PyTorch)
5. `test_engine.py` — Full suite (skips if no weights)
6. `download.py` — Checkpoint + DWPose downloader
7. `requirements.txt` — Pinned versions with comments

---

## 🚀 Launch Checklist

Before starting B2–B4:

- [ ] Read PHASE_B_SPRINT.md (full roadmap)
- [ ] Review VTON_ENGINE.md (hardware + license)
- [ ] Run `python test_checkpoint.py` (verify validation logic)
- [ ] If GPU available: `python download.py --download` + test `/health`
- [ ] Decide: B2 (browser UI) or B3 (MediaPipe) first?

**Recommended order**: B2 → B3 → B4 (UI ships first, GPU tests parallel)

---

## 💡 Key Design Decisions

1. **No automatic downloads**: Users approve checkpoint fetch; `/health` signals readiness
2. **Vietnamese UX**: All error messages, button labels, tooltips in Vietnamese
3. **Opt-in inference**: Photo try-on is explicit action; no auto-upload
4. **Local-only**: Browser IndexedDB for photo gallery; no server persistence
5. **Composited output**: Capture Three.js + gesture UI together, not separate
6. **Reference-free**: Build own adapters using MediaPipe/Three.js as packages only

---

Hãy bắt đầu B2 hoặc B3 khi sẵn sàng!
