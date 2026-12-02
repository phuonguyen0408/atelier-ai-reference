# Tiến độ Atelier AI

## Pixel vải gốc / Photo Clothing · 01/12/2026

Tách support sampling binary khỏi feather cuối, ép vải nguồn opaque và bổ sung source appearance union cho đầm. Không dùng hai thử nghiệm blank RGB vì sinh jumpsuit/tất trắng; giữ context segmentation-free. MPS 30 bước: đầm 157.873 s đạt quan sát fixture; quần hai ống (reuse stage đầu đã xác minh inputs/masks giống chỉ-quần); **áo/outfit vẫn FAIL cạp/dải đỏ trong raw**, outfit 306.525 s. 825 pixel đỏ eo không trùng nguyên nguồn: 419 được stage quần sinh rồi giữ, 406 ở full-alpha áo. Node 74 pass, Python 54 pass/2 skip, browser desktop/mobile-width pass; không nghiệm thu ảnh trắng/garden do thiếu file. Web 3000/service 8001 đã bật/ready. [Báo cáo, ảnh và giới hạn](CLOTHING_REPLACEMENT_FIX.md). Không commit/push.

## Photo Jewelry độc lập · 01/12/2026

Ba tab quần áo/trang sức/camera. Thêm jewelry-photo.mjs và helper geometry/runtime; IMAGE/GLB thực cho bốn nhóm, năm SKU hiệu chỉnh. PNG/gallery/cache/EXIF/errors qua; Node 74 pass, Python clothing 45 pass/2 skip; Chrome desktop/mobile-width và Live 3D fixture qua. **Chưa đạt chân thực**: necklace cứng/hở, cổ tay giơ reject do depth, chưa hair/cloth occlusion; bộ ảnh góc/ảnh thật còn chờ nghiệm thu. [Ảnh/thời gian/báo cáo](PHOTO_JEWELRY_ACCEPTANCE.md). Không commit/push.

## Điều tra one-piece còn vải trắng · 30/11/2026

Chưa có đúng ảnh người mặc trắng trong vườn/garment/kết quả lỗi để xác nhận nguyên nhân. Luồng local dress là một lượt one-pieces=3, nhưng mask Atelier áp dụng trong sampling và composite nên raw trước composite chưa phải đối chứng không mask. Không sửa engine theo phỏng đoán. Thêm script phân tích trace, crop hai hông 100%; đối chiếu hai trace lịch sử, không coi là before/after sửa mới. Node 65 pass, Python 45 pass/2 skip; không inference/browser/device mới. [Báo cáo và đầu vào còn thiếu](ONE_PIECE_LEAKAGE_INVESTIGATION.md). Không commit/push.

## Photo áo/quần/đầm · 30/11/2026 — cập nhật mới nhất

Ba dropdown optional theo vtonCategory, đầm loại trừ separates; Node/FastAPI nhận dress riêng và một lượt one-pieces có mask độc lập. UI/API 65 Node + 45 Python pass/2 skip, browser audit c02/c06/c03 đúng byte/crop, desktop/mobile-width hồi quy. 5 lượt sampling mới: quần riêng vẫn có hai ống; đảo áo→quần vẫn FAIL eo. Đầm v1 còn jeans ngoài mask; sửa hông/gấu, v2 153,042 s đã mở và đạt trên fixture tổng hợp. **Outfit vẫn chưa đạt chất lượng**, chưa tái hiện ca quần→váy của người dùng do thiếu file gốc. Web/service đã nạp lại, health inference_ready true; dừng nghiệm thu ảnh thật, không commit/push. [Báo cáo và ảnh](PHOTO_CATEGORIES_ACCEPTANCE.md).

## Sửa phân vùng phối áo/quần · 30/11/2026

Tái hiện guard overlap trên fixture người mặc áo/quần cùng tông: mask GrabCut giao 38,43%, bị chặn trước inference. Bắt request thật browser→Node→upstream xác nhận c06 Silk Elegance và c03 Everyday Tailor đúng byte/crop. Đã bổ sung phân quyền foreground chung theo pose/lõi thân/chân và eo, giữ validation diện tích/overlap, thêm kiểm tra lan nền và lỗi cụ thể. Node 65 pass, Python 38 pass/2 skip; browser audit và hồi quy chức năng pass. GPU và đánh giá thị giác được ghi riêng trong [báo cáo sửa lỗi](OUTFIT_REGION_FIX.md); không coi unit hoặc trả PNG là nghiệm thu ảnh. Không sửa source Camera/Stylist/commerce, không commit/push.

## Làm rõ lỗi ảnh người · 30/11/2026

Ảnh chụp màn hình người dùng cho thấy guard overlap trả “Không tách rõ hai vùng vải” nhưng hướng dẫn cũ gây hiểu nhầm cần upload lại ảnh áo/quần sản phẩm. Sửa thông báo để chỉ rõ ảnh người ở mục “Ảnh của bạn” và hướng dẫn rõ eo/tay/chân. Giữ nguyên guard/mask, không bỏ kiểm tra hoặc coi ảnh lỗi là kết quả. Chưa có ảnh người gốc để tái hiện nguyên nhân cụ thể; không lưu/upload lại ảnh cá nhân. Node 65 pass, Python 29 pass/2 skip; browser hồi quy riêng. Đây là sửa thông báo, không phải cải thiện chất lượng hoặc nghiệm thu Outfit.

## Photo áo/quần độc lập · 30/11/2026

**Cập nhật cuối:** 65 test Node, 28 test Python pass + 2 skip; browser và 3D fixture pass (3D chạy khi GPU rảnh). Đã chạy GPU đủ chỉ áo/chỉ quần/hai thứ tự, mở cả bốn ảnh; ngoài mask, ROI mặt/tóc/nền và pixel món đầu bảo toàn 0 thay đổi. Chỉ quần đạt trên fixture; chỉ áo PARTIAL và hai outfit FAIL do chi tiết/dải vải ở eo. **Chưa nghiệm thu ảnh Outfit**, mặc định quần→áo chỉ là lựa chọn thử nghiệm. Node/Python đang chạy local để người dùng test. Không commit/push. [Báo cáo đầy đủ](PHOTO_OUTFIT_ACCEPTANCE.md).

- Một Photo form với hai dropdown optional, filter tops/bottoms, preview và replacement upload riêng, ít nhất một món; một ảnh người/nút submit/kết quả cuối. Đổi một món giữ nguyên món kia, thay input hủy kết quả cũ, lưu đúng các product ID đã chọn.
- Cùng `/api/vton` và `/try-on`; validate ID/category/ảnh độc lập. Decode cả hai trước khi chạy model, một lock cho cả outfit, không trả ảnh lượt đầu nếu lượt sau lỗi. Legacy client vẫn dùng endpoint cũ, không thêm chế độ Single/Outfit trong UI.
- Mask giải phẫu riêng theo DWPose; khóa context trong sampling và composite cuối theo vùng, PNG để tránh nén lại vùng giữ. Đang đánh giá cả hai thứ tự, không cắt đôi ảnh.
- Node 65 pass, Python 26 pass + 2 integration skip, browser chức năng qua. 3D mở rộng timeout khi chạy cạnh benchmark GPU và sẽ kiểm tra riêng lúc GPU rảnh. Không có kiểm chứng webcam hoặc mobile thật mới.
- Bản mask đầu đã thấy còn cổ/vai áo cũ và ghi FAIL. Bản chỉnh lại chỉ áo mất 167,212 giây, đã mở ảnh thấy áo đỏ được thay hết bằng T-shirt kem trên fixture; vùng quần theo mask và ngoài mask 0 pixel thay đổi. Các case còn lại đang nghiệm thu, xem [báo cáo](PHOTO_OUTFIT_ACCEPTANCE.md).

## Sửa ảnh catalog/phòng thử · 29/11/2026

- Nguyên nhân: danh mục tăng 27 món nhưng imageIndex vẫn gán bằng index mảng trong khi contact sheet chỉ có 8 ô; quần áo trỏ ra ngoài ảnh. Sửa mapping tám ảnh gốc theo ID, thêm ảnh riêng cho c04–c07 bằng ImageGen. Đủ bảy món quần áo có ảnh minh họa.
- Storefront/detail và photo form dùng chung descriptor ảnh. Nếu không có ảnh hợp lệ, hiện thông báo; VTON yêu cầu upload ảnh áo thay thế thay vì crop vùng trống. Giữ ID/giá/tồn kho và contract VTON.
- `npm test`: 63/63 pass. Browser kiểm tra pixel/crop của cả bảy ảnh, hai trang quần áo ở desktop/mobile-width và payload form mặc định cho c01 (sprite), c04 (ảnh riêng), không gọi GPU trong fixture. Xem [test report](TEST_REPORT.md).
- Nguồn/giới hạn ảnh: [asset guide](ASSET_GUIDE.md). Các trang sức chưa có ảnh riêng còn hiển thị đang cập nhật; không giả ảnh riêng bằng cách dùng nhầm sản phẩm khác.

## Thiết lập Photo VTON trên Mac · 29/11/2026

- Cài Python 3.11.14 riêng, dependencies trong `.venv/`, công cụ uv 0.9.13 trong `.tools/`; không thay hệ thống. Node 22.23.5, Mac M5/24 GB, PyTorch 2.6.0/MPS.
- Tải checkpoint FASHN 1.943.668.048 byte và DWPose 134.399.116 byte sau khi người dùng đồng ý. SHA-256 khớp, preflight 366 tensor và strict load model thành công. Health local `inference_ready: true`; phép tính MPS thực thành công.
- Thêm `npm run dev:vton`, nạp `.env` từ gốc và bind loopback 8001; cấu hình Node proxy local, Gemini để trống. Chặn cấu hình bước ngoài 1–50 và báo lỗi khi thiết bị MPS không có.
- Sửa package/import các test Python, thay forward test kích thước đầy đủ bằng network nhỏ, kiểm tra kiến trúc mặc định bằng meta để không cấp phát hàng GB trong unit test.
- Sửa proxy VTON: native fetch trong lượt thử đầu timeout header sau 301 giây dù deadline cao hơn. HTTP client Node giờ dùng deadline toàn response theo cấu hình, giới hạn response 7 MB, có test delay/timeout/response quá lớn. Chọn bfloat16 local sau kiểm tra phép toán MPS, thêm log thời gian từng bước không chứa ảnh.
- `npm test`: 62/62 pass. Python: 18 pass, 2 integration skip vì không bật biến môi trường integration. Browser Chrome 158.0.8127.37: desktop/mobile-width pass. Các fixture browser không xác minh webcam thật hay chất lượng inference.
- Lệnh khởi động, phiên bản, giới hạn và provenance: [setup VTON](../services/vton/README.md). Các ghi chú 501/chờ triển khai bên dưới là lịch sử trước lần setup này.
- Inference thật qua Node → Python → MPS/bfloat16/30 bước đã trả JPEG mới 576×384, 70.226 byte sau 159,54 giây. Đã mở ảnh và thấy áo đen đổi thành sơ mi kem trên fixture editorial/catalog do dự án tạo. Một fixture tops đã kiểm tra, chưa nghiệm thu ảnh cá nhân hoặc ba nhóm quần áo. Xem [test report](TEST_REPORT.md).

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
