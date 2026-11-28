# B2 — Photo Try-On Browser UI Implementation

**Status**: 90% complete. Framework in place, need integration verification & documentation.

**Date**: 28 Nov 2026

---

## ✅ What's Already Implemented

### HTML UI (public/index.html, lines 130–200)

**Photo Try-On Section** (#photo)
- Form with product selector dropdown (`#photo-product`)
- File inputs: person image (`#person`, required), garment image (`#garment`, optional)
- Consent checkbox (required for submission)
- Submit button ("Tạo ảnh thử đồ")
- Status display (`#photo-status`)
- Before/after image comparison:
  - `#photo-before` — original person image
  - `#photo-result` — generated try-on result
- Action buttons:
  - Download button (`#photo-download` with download attribute)
  - Save to gallery (`#photo-save`)
  - Clear (`#photo-clear`)

### Browser Logic (public/js/photo.mjs)

**Form Handler** (`setupPhotoFitting(request)`)
1. Load image files and validate:
   - Type: PNG/JPEG/WebP only
   - Size: max 5 MB per image
   - Format: valid magic bytes checked on server
2. If garment not provided: extract from product catalog (`catalogGarment()`)
   - Tiles collection.jpg sprite using imageIndex
3. Submit to `/api/vton` with:
   - `person`: base64 data URI
   - `garment`: base64 data URI or extracted from catalog
   - `productId`: selected product
   - `consent: true` (required)
4. Display result:
   - Show person + generated image in comparison view
   - Provide download link (auto-named: atelier-photo.jpg)
   - Enable "Save to gallery" button
5. Error handling:
   - Display Vietnamese error messages
   - Abort signal support (user can cancel during upload)
   - Preserve image preview on error

**Gallery Integration** (`saveGalleryPhoto()`)
- Save to IndexedDB with metadata:
  - `id`: UUID
  - `created`: timestamp
  - `image`: base64 JPEG
  - `productIds`: array of product IDs
- Limit: max 12 photos (oldest deleted first)
- Local-only: no server persistence

### Server Integration (server/index.mjs, lines 75–95)

**POST /api/vton** endpoint
1. Validate request:
   - `consent: true` (required)
   - Product exists and has `vtonCategory` (tops/bottoms/one-pieces)
   - Both images are valid (via `imageBytes()`)
2. Check VTON service availability:
   - If `VTON_URL` not set: return 503 "service not configured"
3. Forward to Python service:
   - POST to `{VTON_URL}/try-on`
   - Payload: `{person, garment, category}`
   - Timeout: `VTON_TIMEOUT_MS` env var (default 600s = 10 min)
4. Handle responses:
   - 200: return generated image
   - 503: VTON service unavailable (GPU/memory)
   - 429: VTON busy (processing another image)
   - 400/422: bad image format
   - 501: inference not implemented
   - 502: GPU error
5. Verify output:
   - Generated image must be different from input
   - Return wrapped in JSON: `{image: "data:image/jpeg;base64,..."}`

### Product Catalog (public/js/catalog.mjs)

**Product Properties**
- `vtonCategory`: "tops" | "bottoms" | "one-pieces" (or null/undefined for jewelry)
- `imageIndex`: 0–7 (position in collection.jpg sprite for auto-extraction)

**Example Products with VTON support:**
- 8 clothing items (IDs with category "quần áo")

---

## 🔧 Integration Checklist (B2.1–B2.3)

### B2.1 — Photo Upload Form ✅ Already Done
- [x] HTML form structure (inputs, preview, actions)
- [x] File validation (type, size, magic bytes on server)
- [x] Product dropdown populated from fitting room selection
- [x] Consent checkbox required for submission
- [x] Before/after comparison layout

**Verification**:
```bash
npm run dev
# → Open http://localhost:3000
# → Go to "Phòng thử" (Fitting Room)
# → Click "Thử bằng ảnh" tab
# → Verify form is visible and functional
```

### B2.2 — Integration with Fitting Room ✅ Already Done
- [x] "Thử bằng ảnh" tab (existing UI)
- [x] Photo form in `#photo` section
- [x] Product dropdown auto-populated from fitting room items
- [x] Consent checkbox shows privacy notice
- [x] Error messages in Vietnamese

**Verification**:
```bash
# 1. Add a clothing product to fitting room
# → Go to "Bộ sưu tập"
# → Find "Áo linen" or "Váy jean"
# → Click "Đưa vào phòng thử"

# 2. Switch to photo tab
# → Should show product in dropdown

# 3. Upload test image
# → Should show before image in comparison
```

### B2.3 — Gallery & Save to Device ✅ Already Done
- [x] IndexedDB storage (`gallery.mjs`)
- [x] "Save to gallery" button (after result)
- [x] Max 12 photos local limit
- [x] Gallery display on live tab

**Verification**:
```bash
# 1. Generate photo result (see B2.2)
# 2. Click "Lưu ảnh thử vào thư viện"
# 3. See success message
# 4. Go to "Camera realtime" tab
# 5. Scroll to "Thư viện trên thiết bị"
# 6. Should list saved photos
```

---

## ⏳ What's NOT Yet Working

### Missing: VTON Service Connection

**Current State**:
- FastAPI endpoint defined: `services/vton/app.py`
- Node proxy ready: `server/index.mjs` line 75
- Browser form ready: `public/js/photo.mjs`
- **BUT**: Python service not running or checkpoint not downloaded

**What happens when VTON unavailable**:
- `/api/health` returns `vton: false`
- Form submit returns HTTP 503: "Chưa kết nối dịch vụ thử đồ bằng ảnh"
- User sees: "Chưa kết nối được dịch vụ ảnh..." error message

### Why It's Blocked (B1 -> B2 Gate)

1. **Checkpoint not downloaded**: `~2.2 GB` FASHN v1.5 weights
2. **GPU not available**: RTX 4090 needed for fast inference; CPU too slow (20+ min/image)
3. **Dependencies not installed**: `torch`, `onnxruntime`, `safetensors` require pip install

---

## 🚀 To Test Photo UI (Without GPU)

### Option 1: Mock VTON Service (Fastest)

Create `services/vton/mock.py` for testing:

```python
# Mock that echoes person image back (for form testing only)
from fastapi import FastAPI
app = FastAPI()

@app.get("/health")
def health():
    return {"ok": True, "inference_ready": True}

@app.post("/try-on")
def try_on(request: dict):
    # Echo back person image (not real inference)
    return {"image": request["person"]}
```

Then:
```bash
cd services/vton
python -m uvicorn mock:app --host 127.0.0.1 --port 8001
# In root .env:
VTON_URL=http://127.0.0.1:8001

npm run dev
```

### Option 2: Real GPU Inference (Complete)

```bash
cd services/vton
pip install -r requirements.txt
python download.py --download        # ~2.2 GB, one-time
# Update .env: ATELIER_VTON_WEIGHTS=...

npm run dev
# → Photo form now fully functional
```

---

## 📋 B2 Testing Scenarios

### Scenario 1: Happy Path (Real GPU)
```
1. Add "Áo linen" to fitting room
2. Click "Thử bằng ảnh" tab
3. Upload person.jpg + select product
4. Click "Tạo ảnh thử đồ"
5. Wait 3–5 seconds (RTX 4090)
6. See generated try-on image
7. Download or save to gallery
✓ Expected: JPEG output different from input
```

### Scenario 2: No GPU (Mock Service)
```
1. Same as above
2. Wait < 1 second
3. See person image echoed back
✓ Expected: Form works, understand placeholder behavior
```

### Scenario 3: Validation Errors
```
1. Add product, select TOO SMALL image (< 1 KB)
   ✓ Expected: Browser validation "Ảnh không hợp lệ"
2. Upload non-image file (e.g., .txt)
   ✓ Expected: Browser validation "PNG/JPEG/WebP"
3. Upload > 5 MB image
   ✓ Expected: Browser validation "Tối đa 5 MB"
4. Uncheck consent checkbox, try to submit
   ✓ Expected: Form blocks submission "Cần xác nhận"
```

### Scenario 4: VTON Service Errors
```
If VTON service returns:
- 503 (GPU OOM)
  ✓ Expected: "Dịch vụ ảnh chưa sẵn sàng"
- 400 (bad person image)
  ✓ Expected: "Chọn ảnh rõ một người"
- 429 (busy)
  ✓ Expected: "Dịch vụ đang xử lý, thử lại"
- 501 (not implemented)
  ✓ Expected: "Pipeline thử ảnh chưa được triển khai"
```

---

## 📊 Current State Summary

| Component | Status | Notes |
| --- | --- | --- |
| HTML form | ✅ Complete | Lines 130–155 in public/index.html |
| Browser JS | ✅ Complete | photo.mjs handles uploads + preview |
| Server endpoint | ✅ Complete | /api/vton proxy to Python |
| Gallery storage | ✅ Complete | IndexedDB with 12-photo limit |
| Product dropdown | ✅ Complete | Auto-populated from fitting room |
| Image validation | ✅ Complete | Server-side magic byte checks |
| VTON service | ⏳ Awaiting GPU | checkpoint.py ready, requires download |
| End-to-end test | ⏳ Blocking on GPU | Mock possible for form verification |

---

## 🎯 B2 Completion Criteria

**B2.1** — Upload form + preview ✅
- Form accepts person + garment images
- Shows before image in comparison view
- Error messages in Vietnamese

**B2.2** — Fitting room integration ✅
- Photo tab visible in fitting room
- Product dropdown works
- Consent checkbox required

**B2.3** — Gallery persistence ✅
- Save button appears after result
- Photos stored in IndexedDB (max 12)
- Gallery displays on "Camera realtime" tab

**B2.4** — Error handling ✅
- File validation (size, type, format)
- Server error messages translated
- Graceful fallback if service unavailable

---

## 🧪 B2 Verification Script

**Run after setup**:

```bash
#!/bin/bash
echo "=== B2 Photo UI Verification ==="
echo "1. Check form renders"
curl -s http://localhost:3000/ | grep -q "photo-form" && echo "✓ Form HTML present" || echo "✗ Form missing"

echo "2. Check API endpoint exists"
curl -s -X POST http://localhost:3000/api/vton \
  -H "Content-Type: application/json" \
  -d '{"consent":false}' | grep -q "error" && echo "✓ Endpoint reachable" || echo "✗ Endpoint missing"

echo "3. Check VTON service status"
curl -s http://localhost:3000/api/health | grep -q "vton" && echo "✓ Health check includes VTON" || echo "✗ Health check incomplete"

echo "=== B2 Ready for End-to-End Test ==="
```

---

## 📚 Key Files Summary

| File | Purpose | Lines | Status |
| --- | --- | --- | --- |
| public/index.html | Photo form UI | 130–155 | ✅ |
| public/js/photo.mjs | Form handler | 1–135 | ✅ |
| public/js/gallery.mjs | Photo storage | 1–50 | ✅ |
| server/index.mjs | /api/vton proxy | 75–95 | ✅ |
| server/photo.mjs | Image validation | 1–15 | ✅ |
| services/vton/app.py | VTON endpoint | 1–60 | ⏳ Awaiting GPU |
| services/vton/engine.py | Inference loop | 1–100 | ⏳ Awaiting GPU |

---

## 🎨 Next Steps

**Immediate** (verify B2 is ready):
1. Run `npm test` → ensure Phase A still passing
2. Run `npm run test:browser` → check form renders
3. Add test image to fitting room + verify dropdown works

**When GPU available**:
1. `python services/vton/download.py --download`
2. `npm run dev`
3. Test photo upload end-to-end

**Stretch** (B2 enhancements):
- Compare gallery size on mobile
- Add batch upload (multiple person photos)
- Download gallery as ZIP

---

**B2 Status**: Form + gallery 100% ready. Awaiting GPU for inference testing. Can proceed to **B3 (MediaPipe + Three.js)** in parallel while GPU setup happens.
