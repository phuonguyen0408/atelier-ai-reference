# Phase B — Live Fitting & Photo VTON Sprint

**Goal**: Build polished photo VTON pipeline and 5-category live 3D try-on with realtime gesture control.

**Start Date**: 28 Nov 2026

**Timeline**: 4 tracks, can run in parallel. B1 services complete; B2–B4 in development.

---

## Track 1: Photo VTON Engine (services/vton/)

### B1.1 — FASHN Checkpoint Validation
- [ ] Read `references/photo/README.md` → verify FASHN v1.5 structure
- [ ] Update `docs/VTON_ENGINE.md` with hardware specs, license, weight path, SHA256
- [ ] Run `services/vton/checkpoint.py` on a test weight locally
- [ ] Document exact Python version, ONNX Runtime vs PyTorch choice

**Deliverable**: `VTON_ENGINE.md` with legal clearance, hardware matrix, weight hash

### B1.2 — Preprocessing & Network Loading
- [ ] Implement `network.py`: weight loader + checkpoint inspection (via safetensors)
- [ ] Implement `pose.py`: DWPose person → joints + mask (reference: FASHN DWPose adapter)
- [ ] Add image preprocessing: RGB norm, pose grid construction, garment/person crop
- [ ] Test on 3 real clothing images (tops, bottoms, one-piece)

**Deliverable**: `engine.py` can load weights + run preprocessing fixture

### B1.3 — Inference Loop & Output
- [ ] Complete `engine.py`: inference + postprocessing
- [ ] Add output image decoding (PIL → Base64 or file buffer)
- [ ] Run local fixture: person.jpg + garment.jpg → PNG output on dev GPU
- [ ] Log VRAM usage, latency per category

**Deliverable**: Photo try-on works end-to-end; `/try-on` returns 200 with valid image

### B1.4 — Error Handling & Edge Cases
- [ ] Handle missing GPU, model load failures, dimension mismatches
- [ ] Add concurrency lock (already in app.py) + timeout
- [ ] Test image type validation (non-image, oversized, bad dimensions)
- [ ] No images logged or cached; explicit opt-in consent on UI side

**Deliverable**: 503/400 error messages in Vietnamese; `/health` correctly reports readiness

---

## Track 2: Browser UI for Photo VTON

### B2.1 — Photo Upload & Preview
- [ ] Add `/app/try-on` route in browser UI
- [ ] Capture/upload person photo (from camera or file input)
- [ ] Capture/upload garment photo (from product image or upload)
- [ ] Show preview before submitting

**Deliverable**: Upload form with two image pickers + preview

### B2.2 — Integration with Fitting Room
- [ ] Add "Photo Try-On" button in fitting room (alongside camera icon)
- [ ] On click: show photo upload flow
- [ ] On success: show result + "Save" action (local storage only)
- [ ] On error: display Vietnamese error message + retry

**Deliverable**: Photo button in fitting room; upload flow integrated

### B2.3 — Result Gallery & Save
- [ ] Gallery tab in fitting room shows uploaded + generated images
- [ ] Save to IndexedDB with timestamp, SKU, category
- [ ] No automatic upload; user must click "Save photo"

**Deliverable**: Gallery persists photos; next session can load them

---

## Track 3: MediaPipe + Three.js Foundation

### B3.1 — MediaPipe Holistic Setup
- [ ] Install `@mediapipe/tasks-vision` (official package only)
- [ ] Load hand + pose detector models into `/public/mediapipe-models/`
- [ ] Add detector wrapper: hand landmarks, body pose → normalize to [0, 1]
- [ ] Test on webcam: log 5 hand poses, 5 body poses

**Deliverable**: `lib/mediapipe.mjs` exports hand + pose detectors; fixture passes

### B3.2 — Three.js Scene Setup
- [ ] Add Three.js via npm (already imported)
- [ ] Create camera-linked orthographic scene
- [ ] Add lighting: 3-point (key, fill, rim) + HDR fallback
- [ ] Add debug axes + joint visualization

**Deliverable**: `lib/scene.mjs` exports createScene(); camera follows MediaPipe

### B3.3 — GLB Loading & PBR Materials
- [ ] Implement `lib/model-loader.mjs`: GLB → Three.js with PBR materials
- [ ] Extract metalness, roughness, normal maps from GLB
- [ ] Add fallback: white material if PBR unavailable
- [ ] Test on 3 existing product GLBs (ring, bracelet, necklace)

**Deliverable**: GLB loader preserves materials; models render correctly

### B3.4 — Gesture Recognition State Machine
- [ ] Implement `lib/gesture-engine.mjs`: hold threshold (700ms), cooldown (1300ms), release-to-rearm
- [ ] Support pinch + swipe + palm-up gestures
- [ ] Log gesture events: type, duration, timestamp
- [ ] Provide click equivalent + on/off toggle

**Deliverable**: Gesture engine fixture passes; replays gesture sequences from JSON

---

## Track 4: Live Try-On Adapters (Jewelry + Clothing)

### B4.1 — Ring Adapter (Refactor from POC)
- [ ] Migrate `lib/try-on/ring.mjs` to new MediaPipe + Three.js
- [ ] Detect hand, estimate finger depth from wrist depth
- [ ] Place ring at mid-knuckle, scale to finger width
- [ ] Add smooth interpolation + occlusion logic (hide ring if hand folds)

**Deliverable**: Ring renders on hand with gesture control; test on camera

### B4.2 — Bracelet Adapter
- [ ] New `lib/try-on/bracelet.mjs`: detect wrist, place bracelet around wrist joint
- [ ] Scale to wrist circumference (estimate from hand bbox)
- [ ] Handle rotation when arm rotates
- [ ] Test gesture: pinch → rotate bracelet

**Deliverable**: Bracelet follows wrist; pinch gesture rotates

### B4.3 — Necklace Adapter
- [ ] New `lib/try-on/necklace.mjs`: detect neck from pose (shoulder markers)
- [ ] Place necklace at chest center, scale to neck distance
- [ ] Follow head rotation (use head landmarks from pose)
- [ ] Test gesture: swipe left/right → swing necklace

**Deliverable**: Necklace hangs; swipe gesture swings smoothly

### B4.4 — Earrings + Clothing Stubs
- [ ] New `lib/try-on/earrings.mjs`: place on ear landmarks (left + right)
- [ ] New `lib/try-on/clothing.mjs`: stub for tops/bottoms (body rigging deferred to B4.5)

**Deliverable**: Earrings render near ears; clothing ready for B4.5

### B4.5 — Clothing Rigging (Stretch Goal)
- [ ] Load rigged GLB for shirt/pants from product catalog
- [ ] Retarget to MediaPipe skeleton (21 hand + 33 body landmarks)
- [ ] Add body occlusion: hide arms/legs behind garment
- [ ] Test on 2 clothing photos

**Deliverable**: Shirt renders on torso; occlusion works

---

## Verification & Testing

### Unit Tests
- [ ] `services/vton/test_engine.py`: load, preprocess, infer on 3 categories
- [ ] `tests/mediapipe.test.mjs`: hand + pose detector fixture
- [ ] `tests/gesture.test.mjs`: replay 10 gesture sequences (pinch, swipe, hold/release)
- [ ] `tests/model-loader.test.mjs`: load 5 GLBs, verify materials

### Browser Tests
- [ ] `npm run test:browser` passes on desktop + mobile viewport
- [ ] Camera permission: test denied/allowed states
- [ ] GPU unavailable: show fallback message in Vietnamese
- [ ] Live capture: stream 30 FPS, latency < 500ms per frame

### Device Testing (Conditional)
- [ ] If GPU available: measure VRAM (VTON + Three.js inference)
- [ ] If webcam available: test hand/pose tracking accuracy, gesture reliability
- [ ] Mobile orientation: test portrait + landscape on tablet
- [ ] Mirror alignment: verify visual feedback matches real world

---

## Documentation Checklist

- [ ] Update `PROGRESS.md` after each B.1–B.4 section completes
- [ ] Record Phase B results in `TEST_REPORT.md` with:
  - VTON inference times per category + VRAM
  - MediaPipe accuracy fixtures + gesture replay results
  - Browser smoke test on 3 viewports (desktop, tablet, mobile)
  - Limitations (no GPU, no webcam, model load failures)
- [ ] Add `VTON_ENGINE.md` with hardware matrix, checkpoint path, license
- [ ] Update README with Phase B status + "Known Limitations"

---

## Execution Order (Recommended)

1. **Day 1**: B1.1 + B1.2 (VTON checkpoint + preprocessing in parallel with B3.1)
2. **Day 2**: B1.3 + B1.4 (VTON inference, error handling; B3.2 Three.js scene)
3. **Day 3**: B2.1 + B2.2 (Photo UI integration; B3.3 GLB loader + B3.4 gesture engine)
4. **Day 4**: B4.1 → B4.4 (5 adapters; B4.5 clothing rigging if time + GPU available)
5. **Day 5**: Testing + documentation

**Blocking gates**:
- Reference license + checkpoint path (B1.1)
- GPU availability (B1.3 + B4.5)
- Webcam permission (B3.1 + B4.1–B4.4 device test)

**Non-blocking**: Photo UI (B2.x) and gesture engine (B3.4) can ship without GPU.

---

## Notes for Implementation

- **Never copy code from references/**: use MediaPipe, Three.js, PIL as official packages only
- **No automatic downloads**: prompt user before GPU model load
- **No fake results**: return 501 until VTON actually works
- **Vietnamese UX**: all UI copy, errors, tooltips in Vietnamese
- **Composited output**: capture Three.js + gesture UI together, not separate
- **Explicit save only**: no auto-upload; user clicks "Save photo" or "Gallery"
