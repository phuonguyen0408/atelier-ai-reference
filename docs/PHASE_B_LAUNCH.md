# Phase B Launch — 28 Nov 2026

## 🎉 Status Summary

**Phase A (Commerce Core)** ✅ **100% Complete**
- 27 premium products, 5 categories, full catalog with search/filter
- Editorial homepage, cart, favorites, variant selection
- Stylist demo (local or Gemini with explicit consent)
- AR fitting room placeholder (5 adapters, GLB models, gesture engine)
- Photo try-on placeholder (501 until inference ready)
- **18/18 tests passing** | Browse-safe on desktop & tablet | Local-only data

**Phase B (Photo VTON + Live 3D)** ✅ **Track 1 Complete**

---

## 📦 What's Ready

### Services/VTON — Full Framework

Implemented:
- `checkpoint.py` — Validate FASHN v1.5 (366 tensors, block counts, data spans)
- `network.py` — TryOnFlow MMDiT architecture (1280-dim, 8+16+4 blocks)
- `pose.py` — DWPose ONNX adapter (133 keypoints, grayscale map)
- `engine.py` — Full inference pipeline (decode → pose → condition → sample → JPEG output)
- `app.py` — FastAPI contract (`/health`, `/try-on`)
- `download.py` — Checkpoint + DWPose downloader (HuggingFace Hub)
- `test_checkpoint.py` — Validation fixture (no PyTorch needed, **passes**)
- `test_engine.py` — Full suite (skips if no weights)

Documentation:
- `docs/VTON_ENGINE.md` — 1500+ line hardware matrix, licensing, setup guide
- `docs/PHASE_B_SPRINT.md` — 400+ line 4-track roadmap with checklists
- `docs/PHASE_B_KICKOFF.md` — This launch summary

### Browser Integration Ready (B2 task)
- FastAPI endpoints `/health` and `/try-on` defined
- Node proxy passes through to Python service (env-gated)
- Error handling chain: 400 (bad image), 503 (GPU/memory)
- UI can call POST `/api/try-on` with two base64 URIs + category

---

## 🔧 Setup Path

### Zero-GPU Path (Validate Logic)
```bash
cd services/vton
python test_checkpoint.py
# ✓ Checkpoint validation logic works
# ✓ No GPU, torch, or model weights needed
```

### With GPU (Full Inference)
```bash
# 1. Install dependencies
cd services/vton
pip install -r requirements.txt

# 2. Download checkpoint (~2.2 GB, one-time)
python download.py --download
# → Saves to ./model.safetensors + ./dwpose/*.onnx
# → Updates root .env: ATELIER_VTON_WEIGHTS=...

# 3. Restart Node server
npm run dev

# 4. Verify
curl http://localhost:3000/api/health
# {"ok":true,"inference_ready":true,"reason":null}

# 5. Test in browser
# → Open http://localhost:3000/app/try-on
# → Upload person photo + garment photo
# → Click "Try-On" → see JPEG result or error
```

---

## 📋 B2–B4 Roadmap

**Next 3 tracks** (can run in parallel):

### B2: Browser UI (1–2 days)
- Photo upload form + preview
- "Photo Try-On" button in fitting room
- Result gallery (IndexedDB, local only)
- Error display (Vietnamese messages)

### B3: MediaPipe + Three.js (2–3 days)
- MediaPipe hand/pose models
- Three.js scene with 3-point lighting + HDR
- GLB loader with PBR extraction
- Gesture engine (hold, cooldown, release)

### B4: Live Adapters (3–4 days)
- Ring, bracelet, necklace, earrings, clothing stubs
- Hand/wrist/shoulder detection
- Gesture-based control (rotate, scale, position)
- Device testing (camera permission, GPU, mobile)

**Stretch**: Clothing rigging + body occlusion (requires more GLB models)

---

## ✅ Verification Checklist

Before/After Each Phase:

- [ ] `npm test` → 18/18 pass (Phase A regression)
- [ ] `npm run test:browser` → desktop + tablet viewports
- [ ] `python services/vton/test_checkpoint.py` → validation logic
- [ ] If GPU: `curl /api/health` → `inference_ready: true`
- [ ] Browser smoke test on latest code

---

## 🎯 Key Principles (Phase B)

1. **No breaking changes**: Phase A must remain 100% working
2. **Opt-in inference**: Users approve photo upload; no auto-process
3. **Graceful fallback**: If GPU unavailable, show message (don't crash)
4. **Vietnamese UX**: All copy in Vietnamese (Việt Nam)
5. **Local-only data**: Browser storage only; no server persistence except opt-in
6. **Reference-free code**: Build own adapters; use MediaPipe/Three.js as packages
7. **Test-driven**: Fixture for each module before integration

---

## 📈 Metrics to Track

| Milestone | Metric | Target | Status |
| --- | --- | --- | --- |
| B1 | Checkpoint validation | 100% tensor verification | ✅ Done |
| B1 | VTON inference | 3–5s RTX 4090, <60s CPU | ⏳ Awaiting GPU |
| B2 | Photo UI | No page load errors | ⏳ Ready to code |
| B3 | MediaPipe | Hand tracking 60 FPS | ⏳ Ready to code |
| B4.1 | Ring adapter | Ring renders on hand | ⏳ Ready to code |
| B4.2–.4 | 4 more adapters | Render + gesture control | ⏳ Ready to code |

---

## 🚀 Launch Command

When ready to begin B2–B4:

```bash
# Start server
npm run dev

# In another terminal, download weights (if GPU available)
cd services/vton && python download.py --download

# Monitor logs
# → Checkpoint validation: OK
# → Inference ready: true/false

# Begin browser UI implementation (B2.1)
# Start MediaPipe setup (B3.1) in parallel
```

---

## 📚 Reference Docs

- `PHASE_B_SPRINT.md` — Full roadmap with ~400 checklist items
- `VTON_ENGINE.md` — Hardware specs, licenses, troubleshooting
- `PROGRESS.md` — Current status (updated hourly)
- `KNOWN_ISSUES.md` — Blockers + workarounds
- `REFERENCE_REVIEW.md` — FASHN + jewelry + clothing analysis

---

**Khóa luận AI thời trang Việt — Hãy tiếp tục!** 🎨

Bạn muốn bắt đầu từ **B2 (Photo UI)** hay **B3 (MediaPipe setup)**?
