# B3 — Live 3D Fitting: Quick Overview

**Milestone**: B3 (Live 3D Fitting Room with MediaPipe + Three.js)  
**Status**: Ready to start  
**Est. Duration**: 60–80 hours  
**Complexity**: High

---

## 🎯 What is B3?

Users see themselves + products in **real-time 3D**:
1. Enable camera
2. See hand + body pose from MediaPipe
3. See 3D products anchored to body parts
4. Control with hand gestures
5. Capture + save composite photos

---

## ✅ What Already Works

| Component | Status | Tests |
|-----------|--------|-------|
| Gesture recognition | ✅ Done | 1 unit test passing |
| Camera setup | ✅ Done | Integrated |
| Mirror orchestration | ✅ Done | Responsive |
| Product catalog | ✅ Done | 85 products |
| Gallery storage | ✅ Done | Shared with B2 |
| GLB models | ✅ Done | 6 models available |
| Three.js import | ✅ Done | v0.170.0 pinned |
| MediaPipe import | ✅ Done | v0.10.21 pinned |

**What's missing**: Integration + adapters

---

## 📋 B3 Scope (5 Tasks)

### B3.1: MediaPipe Setup (10 hours)
Load pose + hand landmarks from camera stream

### B3.2: Three.js Scene (8 hours)
Create WebGL renderer + lighting + shadows

### B3.3: Product Adapters (18 hours)
Map landmarks to ring, bracelet, necklace, earrings, clothing

### B3.4: Gesture Mapping (8 hours)
Map hand gestures to product navigation

### B3.5: Capture + Gallery (15 hours)
Composite rendering + save + download

---

## 📂 New Files to Create

```
public/js/adapters/
├── ring-adapter.mjs          ← Finger bone → ring
├── bracelet-adapter.mjs      ← Wrist bone → bracelet
├── necklace-adapter.mjs      ← Neck bone → necklace
├── earrings-adapter.mjs      ← Ear bone → earrings
└── clothing-adapter.mjs      ← Full body → clothing
```

---

## 🧩 Integration Points

**From Phase A**:
- Gesture state machine (tested)
- Product catalog
- Gallery storage

**From B2**:
- Gallery UI + actions
- Save/delete photos

**New**:
- MediaPipe Holistic
- Three.js rendering
- Product adapters
- Gesture actions

---

## 🚀 To Start

**Step 1**: Read this guide + `docs/B3_KICKOFF.md` (1 hour)  
**Step 2**: Explore existing code (`mirror.mjs`, `gesture.mjs`) (2 hours)  
**Step 3**: Load MediaPipe library (2 hours)  
**Step 4**: Create Three.js scene (3 hours)  
**Step 5**: Build ring adapter (3 hours)  
**... then**: Other adapters + gestures + capture

---

## ✨ Success Criteria

- ✅ User sees themselves in 3D
- ✅ 3D ring follows hand in real-time
- ✅ All 5 product categories working
- ✅ Gestures control navigation
- ✅ Capture saves composite photo to gallery
- ✅ 18/18 tests still passing
- ✅ 30 FPS on desktop, 15 FPS on mobile

---

## 📊 Effort Estimate

```
Setup:        10 hours
Rendering:     8 hours
Ring adapter:  6 hours
Other adapters:12 hours
Gestures:      8 hours
Capture:      10 hours
Testing:      15 hours
─────────────────────
Total:        ~70 hours
```

---

## 🧪 Testing Strategy

- Unit tests: Product adapter logic
- Browser tests: MediaPipe + Three.js rendering
- Manual tests: Real device camera + gesture recognition
- Performance tests: FPS + memory usage

---

## 📚 Reference

**Inside project**:
- `public/js/mirror.mjs` — Orchestration
- `public/js/gesture.mjs` — Gesture logic
- `public/js/ar-*.mjs` — Renderer/tracking skeletons

**Outside**:
- MediaPipe docs
- Three.js documentation
- GLB/glTF specs

---

## 🎓 Key Concepts

**MediaPipe Holistic**:
- 33 pose keypoints + 42 hand keypoints
- Position + depth + confidence per point
- ~30 FPS on desktop, ~15 FPS on mobile

**Three.js**:
- WebGL renderer for 3D graphics
- Scene + camera + lights
- GLB loader for product models
- Anchor products to body parts

**Product Adapters**:
- Ring: Finger bone → ring position
- Bracelet: Wrist bone → bracelet position
- Necklace: Neck bone → necklace position
- Earrings: Ear bone → earrings position
- Clothing: Full body → body parts

---

## ⚠️ Constraints

- **WebGL only** — No CSS 3D transforms
- **Real landmarks** — No fake positioning
- **Licensed assets** — Respect third-party rights
- **GPU optional** — Fallback to CPU if needed
- **Mobile-friendly** — Test at 15 FPS target

---

## 💡 Tips

1. **Start with ring** (simplest product)
2. **Test on desktop first** (faster iteration)
3. **Use performance toggle** (see FPS during dev)
4. **Profile memory** (MediaPipe + Three.js can be heavy)
5. **Handle camera permission errors** (users might deny)

---

## 📞 Support

**Questions?** See:
- Full guide: `docs/B3_KICKOFF.md`
- Architecture: `docs/ARCHITECTURE.md`
- Gesture logic: `public/js/gesture.mjs`
- Existing tracker: `public/js/ar-tracking.mjs`

---

## ✅ Ready?

**Next steps**:
1. Read `docs/B3_KICKOFF.md` (full version)
2. Create feature branch
3. Load MediaPipe library
4. Create Three.js scene
5. Build ring adapter

---

**Status**: 🚀 **Ready for B3**  
**Start**: `public/js/mirror.mjs` + `public/js/gesture.mjs`  
**Est. Duration**: 60–80 hours  
**Complexity**: High (many moving parts)

Good luck! 👍
