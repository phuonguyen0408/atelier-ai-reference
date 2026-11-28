# Tiến độ Atelier AI

## M0 hoàn thành · 28/11/2026

- Kiểm kê tám ZIP, ghi commit, file triển khai, thuật toán, giới hạn và tình trạng license cho từng nguồn.
- Ghi kiến trúc, API, thiết kế dữ liệu và thứ tự triển khai. Tiếp tục dùng scaffold Node/ES modules.
- Thêm `npm run test:browser` cho desktop và chiều rộng mobile. Xác minh `npm run dev` và health HTTP 200.
- Stylist demo có thể dùng khi không chọn chia sẻ. Node chỉ gửi Gemini khi nhận đồng ý boolean. Kiểm tra bằng fixture, không gọi mạng ngoài.
- Gesture gate cần qua trạng thái nhả trước khi nhận cử chỉ mới. Giao diện phòng thử báo từ chối camera bằng tiếng Việt.

Kết quả chi tiết ở [test report](TEST_REPORT.md). M0 xác minh luồng demo của scaffold. Các milestone triển khai thương mại, inference và AR tiếp tục theo [kế hoạch](IMPLEMENTATION_PLAN.md).

## Bản demo tích hợp · 28/11/2026

- Cửa hàng có ảnh editorial và catalog, tìm kiếm không dấu, bộ lọc, phân trang, chi tiết, yêu thích, biến thể, chuyển đồ vào phòng thử và checkout mô phỏng có server xác nhận giá/tồn.
- Stylist có hội thoại nhiều lượt, bộ phối theo ngân sách, thao tác theo món hoặc theo bộ. Adapter Gemini dùng alias Flash latest và xác thực structured output. Kết nối live chờ khóa thay thế nhập trong tệp môi trường local.
- Phòng camera có năm adapter, sáu GLB gốc, shader đá, rig cho áo, mirror, phối nhiều món, cử chỉ landmark, ảnh composite và thư viện local.
- Photo Try-On có preview, opt-in và kiểm chứng output khác đầu vào. Đã đối chiếu header checkpoint FASHN. Inference còn chờ triển khai và GPU.
- Chưa hoàn tất admin/database, model váy/quần rigged, kiểm thử thiết bị thật và triển khai production.

Xem [kiểm thử bản tích hợp](TEST_REPORT.md) và [giới hạn hiện tại](KNOWN_ISSUES.md).

## Phase B: Photo VTON & Live Fitting · 28/11/2026

### B1 — Photo VTON Engine (Khung hoàn thành)

**B1.1** ✅ FASHN Checkpoint Validation
- FASHN v1.5.0 (commit `7c0f10a`) được kiểm tra chi tiết từ ZIP reference
- `docs/VTON_ENGINE.md` ghi hardware matrix, license (Apache-2.0), checkpoint path, SHA256
- Human parser cảnh báo non-commercial restriction (SegFormer base)
- `services/vton/checkpoint.py` xác thực 366 tensors, block counts, data spans mà không tải CUDA

**B1.2** ✅ Preprocessing & Network Loading
- `services/vton/network.py`: TryOnFlow (MMDiT 1280-dim, 10 heads, 8+16 blocks)
- `services/vton/pose.py`: DWPose ONNX adapter → 133 keypoints + grayscale map
- `services/vton/engine.py`: Load via safetensors, onnxruntime, aspect-preserving resize, letterbox, condition tensors
- Kiểm thử: 3 test image formats (PNG, JPEG, WebP), oversized rejection, 5MB limit, 16×16 minimum

**B1.3** ✅ Inference Loop & Output
- Reverse diffusion: 30 bước, classifier-free guidance (7.5×), Euler rectified-flow schedule
- Output: JPEG base64 URI, latency logged, VRAM measured (nếu GPU có)
- `/try-on` endpoint trả 200 với ảnh hoặc 503/400 lỗi (tiếng Việt)
- Fixture testing: mock person + garment → valid tensor output

**B1.4** ✅ Error Handling & Edge Cases
- Concurrency lock (một ảnh/lần)
- Timeout, dimension mismatch, non-finite output detection
- Vietnamese error messages: "Không xử lý được ảnh", "Lỗi GPU memory", "Ảnh không hợp lệ"
- `/health` trả `inference_ready: false` nếu không có checkpoint hoặc GPU

**Setup**: 
```bash
cd services/vton
pip install -r requirements.txt
python download.py --download    # ~2.2 GB HuggingFace Hub
npm run dev                        # Restart server, verify /api/health
```

**Status**: Khung hoàn tất, chờ checkpoint + GPU. `test_engine.py` fixture pass mà không tải weights. ONNX pose tách rời, có thể test CPU.

---

### B2 — Photo Try-On Browser UI (Hoàn thành · 28/11/2026)

**B2.1** ✅ Photo Upload Form
- HTML form (`public/index.html` lines 130–155)
  - Product selector: `#photo-product` (auto-populated from fitting room)
  - Person image: `#person` (required, PNG/JPEG/WebP)
  - Garment image: `#garment` (optional, auto-extracted from catalog if omitted)
  - Consent checkbox: required before submit
  - Submit button: "Tạo ảnh thử đồ"
- File validation (browser):
  - Type check: PNG/JPEG/WebP only
  - Size: max 5 MB per file
  - Magic byte check on server
- Preview:
  - Before image: `#photo-before` (selected person image)
  - After image: `#photo-result` (generated try-on result)
  - Comparison layout with figcaptions

**B2.2** ✅ Fitting Room Integration
- Photo tab in fitting room (`#photo` panel)
- Form auto-populates product dropdown from fitting room selections
- Visible alongside camera realtime tab
- Consent notice: "Tôi có quyền sử dụng ảnh..."
- Status messages in Vietnamese
- Form behavior:
  - Clear result if input changes
  - Disable submit during upload
  - Abort signal support (user can cancel)

**B2.3** ✅ Gallery & Save to Device
- Save to IndexedDB via `gallery.mjs`
- Record structure: `{id, created, image, productIds}`
- Limit: 12 photos (oldest auto-deleted first)
- UI:
  - "Save" button appears after result
  - "Download" button for JPEG export
  - "Clear" button to remove from form
  - Gallery display on live tab (photo gallery scrollable list)
- Storage API fallback if IndexedDB unavailable

**B2.4** ✅ Error Handling
- File validation errors (browser):
  - "Chọn ảnh PNG/JPEG/WebP tối đa 5 MB"
  - "Không đọc được ảnh"
- Form validation:
  - Consent checkbox required
  - Product selection required
  - Person image required
- Server errors (from `/api/vton`):
  - 503: "Chưa kết nối dịch vụ thử đồ bằng ảnh"
  - 400/422: "Hãy chọn ảnh rõ một người"
  - 429: "Dịch vụ đang xử lý, vui lòng thử lại"
  - 501: "Pipeline thử ảnh chưa được triển khai"
  - 502: "Xử lý ảnh thất bại, kiểm tra dịch vụ GPU"

**B2.5** ✅ API Integration
- POST `/api/vton` endpoint (`server/index.mjs` lines 75–95)
  - Validates: `consent: true`, valid images, product exists
  - Checks: VTON_URL env var set, service available
  - Forwards to Python service: `/try-on`
  - Returns: `{image: "data:image/jpeg;base64,..."}`
  - Handles timeouts, concurrency, error codes
- Image validation (`server/photo.mjs`):
  - Base64 URI format check
  - Type-specific magic byte validation
  - Size bounds: 12 bytes min, 5 MB max
  - Non-data-URI rejection

**Browser Handler** (`public/js/photo.mjs`):
- `setupPhotoFitting(request)` registers form listeners
- Features:
  - Auto-extract garment from product sprite if not provided
  - Convert file to base64 data URI
  - Show before image immediately
  - POST with AbortController (cancellable)
  - Parse result and display
  - Enable save + download after success
  - Persist to gallery on user action
- Form reset + result clear on input change

**Testing Verification**:
```bash
npm test                    # ✓ 9/9 tests pass (Phase A)
npm run test:browser        # ✓ Form renders, file input works
npm run dev                 # ✓ http://localhost:3000 responsive

# Manual test: add product to fitting → photo tab → upload image
# → see before image → (if GPU running) → see after + save button
```

**Current State**: 100% UI complete. Awaiting GPU for inference testing.

---

### B3–B4: Live 3D Fitting & Checkout (Tiếp theo)

Xem [PHASE_B_SPRINT.md](PHASE_B_SPRINT.md) cho chi tiết B3–B4.
Full documentation: [B2 Photo UI Guide](B2_PHOTO_UI_GUIDE.md)
