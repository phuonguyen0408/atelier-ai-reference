# B3 — Live 3D Fitting Room: Kickoff Guide

**Milestone**: B3 (Live 3D Fitting with MediaPipe + Three.js)  
**Status**: Ready to Start  
**Date**: 28 Nov 2026  
**Duration Estimate**: 60–80 hours

---

## 🎯 What is B3?

B3 is the **Live 3D Mirror** where users:
1. Enable camera (front or back)
2. See themselves + products in real-time 3D
3. Use hand gestures to navigate and capture
4. View composite photos with products overlaid

**Current Status**: Core infrastructure exists. Need to assemble + verify.

---

## ✅ What Already Exists (Phase A + B1)

### Tested Components ✅

| Component | File | Status | Tests |
|-----------|------|--------|-------|
| Gesture recognition | `public/js/gesture.mjs` | ✅ Complete | 1 test: "gesture hold, cooldown and neutral release" |
| Camera setup | `public/js/camera.mjs` | ✅ Complete | Integrated in mirror |
| Mirror orchestration | `public/js/mirror.mjs` | ✅ Complete | Responsive, full-screen, capture |
| Rendering setup | `public/js/ar-renderer.mjs` | ✅ Code ready | Needs integration test |
| Tracking setup | `public/js/ar-tracking.mjs` | ✅ Code ready | Needs integration test |
| Placement logic | `public/js/ar-placement.mjs` | ✅ Code ready | Needs integration test |
| Gallery storage | `public/js/gallery.mjs` | ✅ Complete | Shared with B2 photo |
| Product catalog | `public/js/catalog.mjs` | ✅ Complete | 85 products with metadata |
| GLB models | `public/images/models/` | ✅ 6 available | Ring, bracelet, necklace, earrings, 2x clothing |

### Dependencies Already Imported ✅

```javascript
// In public/index.html
<script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
    }
  }
</script>
```

**Three.js**: Version pinned at 0.170.0  
**MediaPipe Vision**: Version pinned at 0.10.21 in `app.mjs`

---

## 📋 B3 Scope (5 Major Tasks)

### B3.1 — Camera + MediaPipe Integration
- [x] Camera stream (video element exists)
- [x] Permission handling (error messages in Vietnamese)
- [x] Front/back camera selector
- [ ] **TODO**: Integrate MediaPipe Holistic
  - Pose + hand landmarks
  - 33 pose keypoints + 42 hand keypoints per hand
  - Running at ~30 FPS (mobile: ~15 FPS)

**Files to modify**:
- `public/js/camera.mjs` — Add MediaPipe Holistic loader
- `public/js/ar-tracking.mjs` — Process landmarks

### B3.2 — Three.js Scene Setup
- [ ] **TODO**: Canvas + WebGL renderer
  - Mirror (flipped for front camera)
  - Lighting (realistic + shadows)
  - Multiple render targets (main + composite)
- [ ] **TODO**: GLB loader + material pipeline
  - Load from `/images/models/*.glb`
  - Apply PBR textures if present
  - Setup hierarchy for rigging

**Files to work in**:
- `public/js/ar-renderer.mjs` — Renderer + scene setup
- `public/js/ar-placement.mjs` — GLB loader + placement

### B3.3 — Hand-Pose Anchoring
- [ ] **TODO**: Map MediaPipe landmarks to Three.js bones
  - Hand pose to product rotation/scale
  - Body pose (shoulders, hips) for alignment
  - Occlusion (hide product behind body parts)
- [ ] **TODO**: Category adapters (1 per product category)
  - Ring: Finger bone → wrist anchor
  - Bracelet: Wrist bone → wrist anchor
  - Necklace: Neck bone → shoulder anchor
  - Earrings: Ear bone → head anchor
  - Clothing: Full body skeleton

**Files to create**:
- `public/js/adapters/ring-adapter.mjs` ← New
- `public/js/adapters/bracelet-adapter.mjs` ← New
- `public/js/adapters/necklace-adapter.mjs` ← New
- `public/js/adapters/earrings-adapter.mjs` ← New
- `public/js/adapters/clothing-adapter.mjs` ← New

### B3.4 — Gesture Engine Integration
- [x] Gesture state machine (tested in Phase A)
- [x] Hold/release/cooldown logic
- [ ] **TODO**: Map gestures to actions
  - Open palm (hold 700ms) → Activate mirror
  - Swipe left/right → Previous/next product
  - Point + pinch → Select product variant
  - Thumbs up → Capture
  - Fist → Pause tracking

**Files**:
- `public/js/gesture.mjs` — Already has logic, integrate with mirror

### B3.5 — Composite Capture + Gallery
- [x] Gallery storage (IndexedDB)
- [x] Snapshot preview
- [ ] **TODO**: Composite rendering
  - Render main scene (body + products)
  - Overlay gesture UI (optional)
  - Export as JPEG
  - Save to gallery + download

**Files**:
- `public/js/mirror.mjs` — `studio.capture()` already called
- Needs `ar-renderer.mjs` to provide `canvas.toDataURL()`

---

## 🔧 Technical Requirements

### GPU/Performance
- WebGL 2.0 (most devices support)
- MediaPipe Vision Tasks GPU acceleration (optional, falls back to CPU)
- Target: 30 FPS on desktop, 15 FPS on mobile
- VRAM: 300–500 MB (MediaPipe + Three.js)

### Browser Support
- Chrome/Chromium (WebGL + ES modules)
- Edge (same as Chrome)
- Firefox (WebGL + ES modules)
- Safari 15+ (WebGL + ES modules)

### Constraints from AGENTS.md
- **No fake tracking** — Only use real MediaPipe landmarks
- **Respect third-party licenses** — GLB models + Three.js materials
- **CSS-only 3D claim banned** — Use actual Three.js renderer
- **No CSS 3D transforms** — Pure WebGL render loop

---

## 🧪 Existing Tests to Pass

### Unit Tests (Already Passing)
```bash
npm test
# ✓ 18/18 tests
# Including: "gesture hold, cooldown and neutral release"
```

### Browser Tests (Need to Add)
```bash
npm run test:browser
# Should add:
# - MediaPipe loads and finds pose
# - Three.js renders without errors
# - Gesture maps to product navigation
# - Capture produces valid JPEG
```

---

## 📂 B3 File Structure

### New Files to Create
```
public/js/
├── adapters/                  ← New folder
│   ├── ring-adapter.mjs
│   ├── bracelet-adapter.mjs
│   ├── necklace-adapter.mjs
│   ├── earrings-adapter.mjs
│   └── clothing-adapter.mjs
│
├── ar-renderer.mjs            ← Extend: add Three.js scene
├── ar-tracking.mjs            ← Extend: add MediaPipe processing
├── ar-placement.mjs           ← Extend: add adapters
├── camera.mjs                 ← Extend: add MediaPipe loader
└── gesture.mjs                ← Extend: add action mapping
```

### Existing Files to Extend
```
public/js/
├── mirror.mjs                 ← Already calls studio.capture()
├── app.mjs                    ← Imports all modules
└── catalog.mjs                ← Product metadata
```

### Assets (Already Exist)
```
public/images/models/
├── ring.glb                   ← Demo ring
├── bracelet.glb
├── necklace.glb
├── earrings.glb
├── clothing-top.glb
└── clothing-bottom.glb
```

---

## 🎯 B3 Execution Plan

### Phase 1: Setup (Hours 0–10)
- [ ] Load MediaPipe Vision Tasks library
- [ ] Create WebGL canvas + Three.js scene
- [ ] Load GLB model (ring first)
- [ ] Display model on canvas (no tracking yet)

**Success**: User sees 3D ring on canvas, no tracking

### Phase 2: Tracking (Hours 10–25)
- [ ] Process MediaPipe landmarks from camera stream
- [ ] Map hand pose to product position/rotation
- [ ] Implement ring adapter (finger bone → wrist)
- [ ] Real-time update of product position

**Success**: User sees 3D ring follow finger in real-time

### Phase 3: Adapters (Hours 25–45)
- [ ] Bracelet adapter (wrist bone)
- [ ] Necklace adapter (neck bone)
- [ ] Earrings adapter (ear bone)
- [ ] Test multi-item display

**Success**: User can switch products with realistic placement

### Phase 4: Gestures (Hours 45–60)
- [ ] Map open palm → Activate tracking
- [ ] Map swipe left/right → Previous/next product
- [ ] Map point + pinch → Select variant
- [ ] Map thumbs up → Capture

**Success**: User controls products with hand gestures

### Phase 5: Capture + Polish (Hours 60–80)
- [ ] Composite rendering (body + products)
- [ ] Save to gallery (IndexedDB)
- [ ] Download JPEG
- [ ] Performance optimization
- [ ] Browser testing

**Success**: User captures and saves photos with products overlaid

---

## 🧩 Integration Points

### From Phase A (Already Working)
- Gesture state machine (`gesture.mjs`)
- Product catalog (`catalog.mjs`)
- Gallery storage (`gallery.mjs`)
- Form state (`state.mjs`)
- Shopping cart integration

### From B2 (Photo)
- Gallery UI on live tab
- Save/delete actions
- Download link generation

### New in B3
- MediaPipe Holistic integration
- Three.js WebGL rendering
- Product adapters (category-specific)
- Gesture-to-action mapping
- Composite photo export

---

## 📊 Estimated Effort

| Task | Hours | Difficulty | Blocker |
|------|-------|-----------|---------|
| B3.1 MediaPipe setup | 10 | Medium | None |
| B3.2 Three.js scene | 8 | Medium | None |
| B3.3 Ring adapter | 6 | High | Rigging knowledge |
| B3.3 Other adapters | 12 | High | Rigging knowledge |
| B3.4 Gesture mapping | 8 | Low | None |
| B3.5 Capture + gallery | 10 | Medium | None |
| Testing + polish | 15 | Medium | None |
| **Total** | **~70 hours** | — | None |

---

## 🚀 To Start B3

### Step 1: Get Familiar (30 min)
```bash
npm run dev
# → Open http://localhost:3000
# → "Phòng thử" → "Camera realtime"
# → Understand existing UI
```

### Step 2: Understand Current Code (1–2 hours)
Read in order:
1. `public/js/mirror.mjs` — Orchestration
2. `public/js/gesture.mjs` — State machine
3. `public/js/ar-renderer.mjs` — Renderer skeleton
4. `public/js/ar-tracking.mjs` — Tracking skeleton

### Step 3: Load MediaPipe (2–3 hours)
```javascript
// Add to camera.mjs
import * as mpVision from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";

// Load Holistic recognizer
const holistic = new mpVision.Holistic({...});
```

### Step 4: Create Ring Adapter (3–4 hours)
Map MediaPipe hand landmarks to Three.js ring position

### Step 5: Test + Iterate
Implement other adapters, gestures, capture

---

## 🧪 Testing Strategy

### Unit Tests (via `npm test`)
- Product adapter logic (independent of camera)
- Gesture state machine (already passes)
- Gallery save/load

### Browser Tests (via `npm run test:browser`)
- MediaPipe loads without error
- Three.js renders without crash
- Gesture triggers action
- Capture produces valid JPEG

### Manual Tests (on real device)
- Front camera shows pose correctly
- Back camera shows environment
- Gesture recognition responsive (~700ms hold)
- Product looks realistic on hand
- Capture photo is clear
- Photo saves to gallery

---

## 📚 Reference Materials

### Inside Project
- `docs/KNOWN_ISSUES.md` — Current limitations (useful for B3)
- `docs/ARCHITECTURE.md` — System design
- `docs/VTON_ENGINE.md` — GPU considerations
- `services/vton/pose.py` — Pose processing reference

### MediaPipe Resources
- [MediaPipe Vision Tasks](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker)
- [Holistic Landmark Model](https://developers.google.com/mediapipe/solutions/vision/holistic_landmarker)
- [Coordinate System](https://developers.google.com/mediapipe/solutions/guide-coordinate-system)

### Three.js Resources
- [Three.js Documentation](https://threejs.org/docs/)
- [GLB Loader](https://threejs.org/docs/#examples/en/loaders/GLTFLoader)
- [Material System](https://threejs.org/docs/#api/en/materials/Material)

---

## 🎓 Key Concepts

### MediaPipe Holistic
- 33 pose keypoints (full body)
- 21 left hand keypoints
- 21 right hand keypoints
- Outputs: position (x, y), depth (z), confidence (0–1)

### Three.js Coordinate System
- X: left (negative) → right (positive)
- Y: down (negative) → up (positive)
- Z: away (negative) → toward camera (positive)

### Product Adapters
Map: MediaPipe landmark → product anchor point → Three.js position/rotation

**Example (Ring)**:
```
Landmark: Left hand index finger (finger position + rotation)
Anchor: Ring on-body attachment point
Mapping: Finger bone → Ring center, Finger rotation → Ring orientation
```

---

## ⚠️ Common Pitfalls to Avoid

1. **Don't use CSS 3D transforms** — Use WebGL renderer only
2. **Don't copy third-party code** — Reference techniques, write own
3. **Don't fake landmarks** — Use real MediaPipe output or return error
4. **Don't mix tracking loops** — One inference per frame
5. **Don't claim GPU when unavailable** — Graceful fallback to CPU

---

## 💡 Tips for Success

1. **Start with ring (simplest)** — Only needs wrist + finger position
2. **Test on desktop first** — Faster iteration before mobile
3. **Use performance toggle** — See FPS + latency during development
4. **Mirror permission errors** — Users need camera access
5. **Profile memory usage** — MediaPipe + Three.js can be memory-heavy on mobile

---

## 📞 Questions?

**For gesture logic**: See `public/js/gesture.mjs` + tests  
**For Three.js basics**: Check `ar-renderer.mjs` skeleton  
**For MediaPipe setup**: Docs in `references/` or MediaPipe official site  
**For product data**: See `public/js/catalog.mjs` vtonCategory field

---

## ✅ Next: Ready to Start B3?

**Before you begin**:
1. ✅ Read this guide (30 min)
2. ✅ Run `npm run dev` and explore the UI (30 min)
3. ✅ Read `public/js/mirror.mjs` (1 hour)
4. ✅ Read `public/js/gesture.mjs` (30 min)

**Then**:
1. Create new feature branch
2. Add MediaPipe import to `camera.mjs`
3. Load Holistic model
4. Test on device

---

**Status**: 🚀 **Ready to Launch B3**  
**Next**: Setup MediaPipe + Three.js scene  
**Est. Duration**: 60–80 hours  
**Team**: 1–2 developers recommended

**Start with**: `public/js/mirror.mjs` and `public/js/gesture.mjs`
