# Báo cáo kiểm thử M0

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
