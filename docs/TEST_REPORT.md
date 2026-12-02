# Báo cáo kiểm thử M0

## Photo Clothing pixel leakage · 01/12/2026

Node 74 pass; Python 54 pass/2 integration skip (1 warning Starlette/AnyIO). Chrome 158.0.8127.37 desktop/mobile-width hồi quy clothing/outfit/đầm, commerce/Stylist/gallery/camera denied qua. MPS/bfloat16/30 steps: 6 sampling mới (2 trial blank-RGB FAIL bị loại; 4 final), đầm fixture không còn jeans, quần hai ống; **áo cạp kép/outfit dải đỏ còn FAIL raw model**. Outfit 825 pixel đỏ eo, 0 trùng nguồn, 419 từ stage quần được giữ + 406 ở full-alpha áo. Invariant ngoài edit/protected/first-item mask 0 đổi không là PASS ảnh. Service đã reload/health ready; không webcam/mobile vật lý mới hoặc ảnh trắng/garden gốc. [Báo cáo và ảnh](CLOTHING_REPLACEMENT_FIX.md).

## Favicon · 01/12/2026

Thêm favicon SVG gốc và link vào storefront/admin. Node 22.23.5: `npm test` 74 pass/0 fail; `npm run test:browser` Chrome 158.0.8127.37 desktop/mobile-width PASS. Kiểm tra XML SVG và đúng một link favicon trên mỗi trang PASS. Không thêm dependency; không kiểm Safari/mobile vật lý hoặc apple-touch-icon.

## Photo Jewelry độc lập · 01/12/2026

Node **74 pass**, Python clothing **45 pass/2 integration skip**, một warning Starlette/AnyIO. Chrome 158.0.8127.37 desktop/mobile-width: ba tab, EXIF6/aspect/no mirror, MediaPipe IMAGE + GLB thực, PNG/gallery/cache/stale clear, model download và WebGL failure qua. Clothing riêng/outfit/đầm, commerce/Stylist/checkout, Live 3D fixture và camera failure/capture/save/stop hồi quy qua. Không webcam/mobile vật lý hoặc FASHN GPU mới. **Chưa PASS chân thực**: necklace cứng/hở đầu; vòng giơ tay reject, tóc/vải chưa segment. [Ma trận, PNG, crop100% và thời gian](PHOTO_JEWELRY_ACCEPTANCE.md).

## Photo ba nhóm · 30/11/2026 — mới nhất

Node 65 pass; Python 45 pass, 2 integration skip, một warning Starlette/AnyIO. Browser desktop/mobile-width và audit browser→Node→upstream đúng byte/crop c02/c06/c03; các ca riêng/cả hai/none/chuyển đầm đã qua. 5 lượt sampling GPU mới, 30 steps seed42: đầm v1 156,714 s FAIL gấu, quần 160,232 s PARTIAL eo/hai ống đúng, áo→quần 313,671 s FAIL cạp, đầm sau sửa 153,042 s ĐẠT trên fixture. Không nhận test fixture API là ảnh model thật, không nhận model trả PNG là đạt Outfit. Hai service đã nạp lại/health ready; không test webcam/mobile vật lý mới. [Ma trận 10 ca, ảnh và thời gian](PHOTO_CATEGORIES_ACCEPTANCE.md).

## Regression phân vùng Outfit cùng tông · 30/11/2026

`npm test`: 65 pass. Python: 38 pass, 2 integration skip, 1 warning Starlette/AnyIO. Browser Chrome 158.0.8127.37: audit request c06/c03 đúng byte trên browser→Node→upstream, cùng hồi quy desktop/mobile-width, commerce/Stylist/gallery/camera denied. Chín kiểm tra mask mới không cần weights: cùng tông cho ba tổ hợp, thiếu hông, ảnh cắt, foreground lan nền, thiếu foreground, tay che eo và ảnh phẳng thiếu dữ liệu segmentation. GPU/ảnh/thời gian và đường dẫn debug tách riêng ở [OUTFIT_REGION_FIX.md](OUTFIT_REGION_FIX.md); không có tuyên bố PASS thị giác dựa vào test chức năng. Không kiểm webcam/mobile vật lý trong tác vụ này.

## Thông báo phân vùng ảnh người · 30/11/2026

`npm test`: 65 pass. `.venv/bin/python -m pytest services/vton -q`: 29 pass, 2 skip, 1 warning deprecation; có test overlap chỉ đúng ảnh người cần thay, không yêu cầu tải lại ảnh catalog. `npm run test:browser`: hồi quy chức năng Photo/commerce/Stylist/gallery/camera denied. Không thay ngưỡng tách vùng hoặc chạy lại benchmark GPU cho thay đổi câu chữ. Chưa tái hiện trên ảnh người dùng vì screenshot không có ảnh gốc đầy đủ; không báo lỗi nhận diện đã được sửa.

## Photo áo/quần optional · 30/11/2026

Chức năng: 65 Node pass; 28 Python pass/2 skip; browser desktop/mobile-width và 3D fixture (khi GPU rảnh) pass. Không có kiểm chứng webcam hoặc mobile thật mới. Inference thực MPS/bfloat16/30 bước: chỉ áo 159,541 s, chỉ quần 159,148 s; áo→quần 309,598 s, quần→áo 311,400 s. Đã mở bốn ảnh và đo bảo toàn: pixel ngoài mask/ROI mặt tóc+nền xa/món đầu bị ghi đè đều 0. **Ảnh Outfit FAIL** ở cả hai thứ tự vì dải jeans/áo đỏ thừa ở eo; chỉ áo PARTIAL, chỉ quần PASS chỉ trên fixture. Không báo PASS chung do HTTP có ảnh. API/service wrapper dùng fixtures, model thật chạy trực tiếp Engine. [Ma trận 8 trường hợp, ảnh và giới hạn](PHOTO_OUTFIT_ACCEPTANCE.md).

## Ảnh catalog và ảnh áo mặc định · 29/11/2026

- Node 22.23.5: `npm test` 63/63 pass, gồm mapping theo ID, index ngoài tám ô bị từ chối và cả bảy món quần áo có descriptor ảnh.
- `ATELIER_QA_SCREENSHOTS=/tmp/atelier-artwork-qa npm run test:browser`: Chrome 158.0.8127.37, desktop 1440×900 và mobile-width 390×844. Giải mã ảnh, kiểm tra pixel của từng crop ở cả bảy món, kiểm tra trang 1/trang 2 quần áo; ảnh sprite và ảnh riêng đều tải được.
- Form handler thực được chạy với ảnh người fixture và bỏ trống ảnh áo thay thế: c01 gửi đúng crop sprite, c04 gửi đúng toàn ảnh riêng. Request được chặn local trong test và so sánh JPEG payload với ảnh catalog; không gọi GPU hoặc upload ảnh cá nhân.
- Đã mở screenshot `clothing-desktop.png`, `clothing-mobile.png` và bốn asset mới để kiểm tra thị giác. Các luồng commerce/Stylist/gallery/camera denied cũ vẫn qua. Không coi browser fixture là kiểm chứng webcam, GPU hoặc thiết bị mobile thật; không chạy lại inference cho bốn ảnh mới trong milestone này.

## Thiết lập VTON trên Mac · 29/11/2026

Môi trường: macOS 27.2.1 arm64, Apple M5/24 GB, Node 22.23.5, Python 3.11.14, PyTorch 2.6.0. Phiên bản Python packages và checkpoint ghi trong [setup VTON](../services/vton/README.md).

| Kiểm tra | Kết quả thực tế |
| --- | --- |
| `npm test` | 62/62 pass, gồm timeout/response limit mới cho VTON client |
| `.venv/bin/python -m pytest services/vton -q` | 18 pass, 2 integration skip vì không bật biến integration; không tính chúng là inference đã qua |
| `npm run test:browser` | Chrome 158.0.8127.37; desktop và mobile-width qua catalog/cart/checkout/Stylist/gallery; VTON unavailable và camera denied qua fixture |
| Checkpoint FASHN/DWPose | SHA-256 khớp nguồn, 366 tensors, strict load thành công |
| MPS | Phép tính GPU thực, bfloat16 attention/normalization qua; health dịch vụ `inference_ready: true` |
| `.venv/bin/python scripts/check-vton.py --output /tmp/atelier-vton-review/result.jpg` | HTTP local Node → Python → MPS; 30 bước bfloat16, 159,54 giây, JPEG 576×384, 70.226 byte, khác hai ảnh đầu vào |
| Kiểm tra thị giác ảnh demo | Đã mở ảnh kết quả: áo halter đen trong ảnh editorial được thay bằng sơ mi màu kem từ ô Linen Studio. Không dùng ảnh cá nhân; đầu vào là hai asset ImageGen của dự án. Đây là một fixture áo tops, không phải nghiệm thu toàn bộ chất lượng |

Lượt float32 đầu không hoàn tất qua web: native fetch ngắt sau 301,11 giây dù cấu hình deadline cao hơn; job benchmark đó được dừng trước khi chạy lại. Đã thay client bằng HTTP/HTTPS của Node với deadline toàn response và giới hạn 7 MB, thêm kiểm thử. Cấu hình local hiện dùng MPS/bfloat16/30 bước. Không bật CPU fallback hoặc hạ số bước để báo pass.

Chưa kiểm chứng ảnh người dùng, bottoms/one-pieces, độ vừa, webcam thật, mobile thật, benchmark VRAM hoặc độ trễ nhiều lượt. Kết quả browser camera là fixture, tách khỏi kiểm chứng GPU inference thực ở trên. Các mục Windows bên dưới là lịch sử.

Ngày 28/11/2026. Windows build 26300, Intel Core i5-11400H với 12 luồng logic, RAM khả dụng báo 15,73 GiB. Node.js 22.19.0, npm 10.9.3, Python 3.12.2, Chrome 158.0.8127.37. Intel UHD Graphics và NVIDIA GeForce RTX 2050 4.096 MiB. Driver NVIDIA 555.97 báo hỗ trợ CUDA 12.5. `nvcc` không có trên PATH, Python hiện không có PyTorch, ONNX Runtime, FastAPI hay Pillow.

| Kiểm tra | Kết quả |
| --- | --- |
| `npm test` | 6/6 pass. Kiểm tra đồng ý trước khi gọi Gemini bằng fixture, lọc ID và ngân sách, state giỏ/phòng thử, hold/release/cooldown và HTTP local |
| `npm run test:browser` | Pass trên Chrome headless, viewport desktop 1440×900 và mobile 390×844. Danh mục, lọc, giá và số lượng, checkout demo, Stylist, thêm outfit, reload, trạng thái VTON 503, từ chối camera và đổi món bằng nút |
| `npm run dev` | Listen cổng 3000. `GET /api/health` qua 127.0.0.1 trả HTTP 200, `{"ok":true,"stylist":"demo","vton":false}` |
| `node --check` | Pass trên 10 file `*.mjs` |
| Python `compile(...)` | Pass với `services/vton/app.py`. Kiểm tra cú pháp, không khởi động FastAPI |

Unit/API và browser cần loopback. Sandbox mặc định chặn kết nối ở lần chạy nền. Kết quả pass lấy từ tiến trình được phép truy cập loopback. Scaffold M0 không có lệnh lint, typecheck hoặc build riêng. Browser nạp ES modules trực tiếp qua Node.

Chưa kiểm thử Gemini live, VTON inference/peak VRAM, webcam thật, WebGL overlay, nhận diện cử chỉ từ video, lỗi tải model, mobile orientation/mirror alignment hay FPS. Viewport mô phỏng chỉ chứng minh luồng browser và chiều rộng bố cục ở kích thước đó.

## Bản demo tích hợp · 28/11/2026

Cùng môi trường M0. MediaPipe Tasks Vision 0.10.21 và Three.js 0.170.0 trong browser. Asset GLB dựng bằng Python 3.12.2. API Gemini dùng phiên bản REST v1beta, model cấu hình gemini-flash-latest.

| Lệnh hoặc kiểm tra | Kết quả |
| --- | --- |
| npm test | 16/16 pass, gồm checkout tính giá/tồn server, giữ ngân sách qua hội thoại, opt-in Gemini bằng fixture, GLB PBR/skin, placement năm nhóm, gesture gate, camera hủy permission pending, consent và ảnh echo |
| npm run test:browser với ATELIER_CHECK_3D=1 | Chrome 158.0.8127.37, desktop 1440×900, mobile 390×844. Cửa hàng, lọc, phân trang, chi tiết, yêu thích, checkout, Stylist, chuyển bộ phối và lưu sau khi reload đều qua |
| Browser 3D fixture | Tải sáu GLB, render trang sức và áo rigged có pixel, kiểm tra shader và ẩn khi thiếu landmark |
| Browser camera fixture | Từ chối camera ở mức quyền browser. Luồng canvas thử kiểm tra tải model thất bại, WebGL không có, chụp JPEG, lưu/xóa local, Smart Mirror và dừng stream |
| node --check | Pass toàn bộ 26 file ES module |
| Python | Kiểm tra cú pháp và preflight safetensors với fixture hợp lệ lẫn fixture bị cắt |
| npm run check:gemini | Báo thiếu key cấu hình, chưa gọi API live |
| Metadata FASHN | HTTP byte range, kiểm tra 366 mục metadata, bốn shape và số block. Không tải tensor |
| npm run dev | Phục vụ qua loopback. Health HTTP 200 với Stylist demo và VTON chưa cấu hình |

Kiểm tra 3D dùng landmark và luồng video tổng hợp chỉ trong test. Chưa đo webcam thật, gesture false positive, mobile thật, độ vừa, chất lượng inference ảnh hoặc FPS. Không có phí sử dụng Gemini phát sinh từ phiên kiểm thử.
