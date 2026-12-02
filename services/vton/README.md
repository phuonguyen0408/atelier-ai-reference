# Photo Try-On — local setup

## Sửa rò pixel nguồn · 01/12/2026

Vải nguồn được nhận diện có opacity 255; vùng generation khởi tạo bằng noise, support binary, alpha mềm chỉ dùng một lần ở composite cuối. Đầm lấy union foreground áo/quần nguồn cho một lượt one-pieces, không tách thành hai lượt sinh. Giữ conditioning segmentation-free; hai trial gray/agnostic đã bị loại vì jumpsuit/tất trắng. **Outfit vẫn FAIL thị giác** do stage model sinh dải đỏ/cạp thừa, không phải mọi lỗi đều sửa được bằng mask. Node 74 pass, Python 54 pass/2 skip, browser và MPS mới ghi riêng ở [báo cáo](../../docs/CLOTHING_REPLACEMENT_FIX.md). Service đã nạp lại; không thêm dependency/checkpoint hoặc đổi API.

## Cập nhật áo/quần · 30/11/2026

**Bản thử nghiệm, chưa đạt nghiệm thu ảnh Outfit.** Chức năng/UI/API đã kiểm tra; model còn dải vải ở eo trong cả hai thứ tự. Mặc định quần→áo, chỉ là lựa chọn ít lỗi hơn trên fixture. Chỉ áo 159,541 s, chỉ quần 159,148 s, áo→quần 309,598 s, quần→áo 311,400 s. Không coi thời gian/HTTP thành công là đúng trang phục. [Ảnh, metrics và kết luận](../../docs/PHOTO_OUTFIT_ACCEPTANCE.md).

Phân vùng kết hợp DWPose với OpenCV GrabCut theo màu/biên vải và vùng bảo vệ món không chọn. Cài thêm `opencv-python-headless==4.11.0.86` (CPU, không có checkpoint mới); đã cập nhật cả requirements và lock. Kiểm tra wheel SHA-256 theo PyPI metadata trước khi cài. Wrapper wheel MIT; thư viện OpenCV trong LICENSE-3RD-PARTY là Apache-2.0, giữ nguyên notices trong package.

UI Photo dùng một ảnh người và ba lựa chọn Không chọn/áo/quần/đầm; ít nhất một món. Đầm loại trừ áo/quần; thay một món rời giữ món rời còn lại. Chọn từ toàn catalog đúng nhóm, không cần thêm cả hai vào fitting list trước. Ảnh riêng là ảnh thay thế cho sản phẩm đã chọn trong slot tương ứng. Dropdown đầm lọc `one-pieces` từ catalog; Noir Evening c02 thuộc nhóm này.

Node vẫn nhận tại `/api/vton`:

```json
{"person":"data:image/...","consent":true,"top":{"productId":"c04","garment":"data:image/..."},"bottom":{"productId":"c03","garment":"data:image/..."}}
```

Có thể gửi chỉ `top`, chỉ `bottom`, cả hai, hoặc chỉ `dress:{productId,garment}`. Không được bỏ cả ba hoặc trộn `dress` với món rời. ID và category lấy từ catalog server, mỗi ảnh tối đa 5 MB. Python vẫn nhận `/try-on` với `{person,top?:{garment},bottom?:{garment},dress?:{garment}}`. Node không tin category do client gửi. Không trộn request legacy với định dạng mới; legacy còn được giữ để không phá client cũ. Một lock bao phủ toàn bộ một hoặc hai lượt; ảnh lỗi ở slot thứ hai bị decode/chặn trước khi chạy lượt đầu.

Đầm có mask toàn trang phục riêng và một lượt nhãn `one-pieces=3`; không ghép hai lượt áo/quần. Quần dùng nhãn `bottoms=2` và kiểm tra khoảng tách hai cẳng chân trước/sau inference; không đủ dữ liệu thì từ chối, không tự gọi ảnh sai là thành công. Đây chưa là bộ phân loại semantic quần/váy. [Nghiệm thu và giới hạn](../../docs/PHOTO_CATEGORIES_ACCEPTANCE.md).

Pipeline trả một ảnh PNG cuối, với tổng thời gian `inference.seconds`. PNG tránh sai khác do nén JPEG ở vùng được giữ. Không có kết quả trung gian được trả như thành công khi lượt thứ hai thất bại. Ảnh người được chuẩn hóa RGB/EXIF và giới hạn cạnh 864 px trước xử lý.

Mask theo DWPose khóa context ngoài vùng trong mỗi bước sampling, rồi bảo toàn pixel ngoài vùng khi hoàn tất từng món. Hai mask tách nhau; đây không phải cắt ảnh thành hai nửa. Chỉ áo cần thấy vai/hông/tay; quần cần thêm đầu gối/cổ chân. Thiếu landmark cần thiết trả lỗi, không âm thầm sinh toàn ảnh. Heuristic chưa là semantic segmentation và chưa bảo đảm tóc dài, váy, đồ rộng, tay bắt chéo. Xem [nghiệm thu](../../docs/PHOTO_OUTFIT_ACCEPTANCE.md).

Smoke test cập nhật dùng fixture người tổng hợp toàn thân, không dùng ảnh cá nhân:

```bash
.venv/bin/python scripts/check-vton.py --top c04 --bottom none --output /tmp/top.png
.venv/bin/python scripts/check-vton.py --top none --bottom c03 --output /tmp/bottom.png
.venv/bin/python scripts/check-vton.py --top c04 --bottom c03 --output /tmp/outfit.png
```

Các lệnh này gọi inference thật và có thể mất nhiều phút; không gọi đồng thời. Script chỉ xác minh kỹ thuật, không tự đánh dấu PASS hình ảnh. Các số 159,54 giây/JPEG và fixture editorial bên dưới thuộc bản single-item trước cập nhật này.

Pipeline riêng của Atelier nằm trong `network.py`, `pose.py`, `engine.py` và `app.py`. Không cài/import source trong `references/`. Checkpoint không được đóng gói vào Git. Photo Try-On chỉ dùng cho quần áo và hiện là thử nghiệm; nạp model thành công không chứng minh chất lượng hình ảnh.

Ngày 29/11/2026 đã chạy một fixture tops qua web → Python → MPS/bfloat16/30 bước: ảnh mới 576×384 sau 159,54 giây, đã mở kiểm tra và thấy áo halter đen đổi thành sơ mi kem. Chưa nghiệm thu chất lượng ba nhóm hoặc ảnh người dùng. [Kết quả kiểm thử](../../docs/TEST_REPORT.md).

## Máy đã thiết lập

macOS arm64, Apple M5, RAM 24 GB; Python 3.11.14, PyTorch 2.6.0, torchvision 0.21.0, ONNX Runtime 1.22.1, FastAPI 0.115.12, Uvicorn 0.34.3, safetensors 0.5.3, Pillow 11.3.0, NumPy 2.2.6. Toàn bộ phiên bản thực cài nằm trong `requirements-macos-arm64.lock.txt` (bao gồm công cụ test). Python và dependencies ở `.tools/` và `.venv/`, không thay Python hệ thống.

## Chạy hằng ngày

Từ thư mục gốc dự án, khởi động cả web và dịch vụ ảnh trong một Terminal:

```bash
npm run dev:all
```

Mở http://localhost:3000/. Nhấn Ctrl+C để dừng cả hai. Nếu muốn chạy riêng, dùng `npm run dev:vton` và `npm run dev` ở hai Terminal. Nếu cổng 3000/8001 đang bận, script báo xung đột, không dừng tiến trình đang chạy.

```bash
curl http://127.0.0.1:8001/health
# Cần inference_ready: true
curl http://localhost:3000/api/health
# vton: true chỉ báo đã có địa chỉ dịch vụ, không chứng minh model sẵn sàng
```

`npm run dev:vton` nạp `.env` rồi chạy `.venv/bin/python -m uvicorn services.vton.app:app --host 127.0.0.1 --port 8001 --no-access-log` từ gốc dự án. Không chạy `uvicorn app:app` bên trong thư mục này vì module dùng relative imports.

## Cấu hình local

File `.env` đã được tạo local, bị Git bỏ qua. Gemini để trống.

```dotenv
VTON_URL=http://127.0.0.1:8001
ATELIER_VTON_WEIGHTS=weights
ATELIER_VTON_DEVICE=mps
ATELIER_VTON_DTYPE=bfloat16
ATELIER_VTON_STEPS=30
VTON_TIMEOUT_MS=2400000
```

MPS dùng GPU Apple, cấu hình local chọn bfloat16 sau kiểm tra attention/normalization thực tế. Có thể đặt `ATELIER_VTON_DTYPE=float32` để so sánh; lượt float32 đầu chạy quá 5 phút và bị ngắt ở tầng HTTP cũ, chưa có kết quả hoàn chỉnh. `cpu` là lựa chọn khác nhưng chưa benchmark. Không đặt `cuda` trên Mac. Số bước hợp lệ 1–50; cấu hình dùng 30, giảm số bước có thể giảm chất lượng. Dịch vụ chỉ xử lý một ảnh mỗi lần. Terminal dịch vụ ghi thời gian mỗi bước, không ghi ảnh.

Proxy dùng HTTP client của Node với deadline theo `VTON_TIMEOUT_MS` cho toàn bộ response, tránh deadline header 5 phút gặp với native fetch trong lượt thử đầu; response bị giới hạn 7 MB. API và kiểm tra ảnh mới giữ nguyên.

## Cài lại dependencies

Yêu cầu Python 3.11. Tạo môi trường từ gốc dự án:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r services/vton/requirements-macos-arm64.lock.txt
```

Phiên thiết lập này dùng `uv==0.9.13` trong `.tools/`, Python managed 3.11.14, và lệnh `uv pip install --python .venv/bin/python -r services/vton/requirements.txt pytest==8.3.5 httpx==0.28.1`. Đặt cache và thư mục Python của uv bên trong `.tools/`.

## Checkpoint đã xác minh

| File local | Nguồn / revision | SHA-256 |
| --- | --- | --- |
| `weights/model.safetensors` | `fashn-ai/fashn-vton-1.5` / `7720683168567eb5a2a4c67f15116c6e29c83ded` | `d6cd38286885bc29fa487ea9383f80ffeb95862e7747c630d42c5d3c05bdd35a` |
| `weights/dwpose/dw-ll_ucoco_384.onnx` | `fashn-ai/DWPose` / `548b5df25b84d9f4aac0611dfa1c2a7a12f15571` | `724f4ff2439ed61afb86fb8a1951ec39c6220682803b4a8bd4f598cd913b1843` |

Tải bằng `curl -fL --retry 4 -C - -o <file-local> https://huggingface.co/<repo>/resolve/<revision>/<filename>`. Hai file tổng cộng 2.078.067.164 byte. DWPose dùng đường dẫn `dw-ll_ucoco_384.onnx` trên repo nguồn, không có prefix `dwpose/`. Chỉ tải sau khi được đồng ý. Script `download.py` cũ không phải quy trình đã dùng cho Mac: chưa ghim revision và mặc định CUDA.

```bash
.venv/bin/python services/vton/checkpoint.py weights/model.safetensors --verify-sha256
shasum -a 256 weights/dwpose/dw-ll_ucoco_384.onnx
.venv/bin/python -m pytest services/vton -q
npm test
npm run test:browser
# Hai dịch vụ cần đang chạy; thực hiện một lượt inference, có thể mất nhiều phút:
.venv/bin/python scripts/check-vton.py --output /tmp/atelier-vton-result.jpg
```

Model cards [FASHN](https://huggingface.co/fashn-ai/fashn-vton-1.5) và [DWPose](https://huggingface.co/fashn-ai/DWPose) ghi Apache-2.0; DWPose thuộc IDEA Research, được FASHN host lại. Giữ attribution khi phân phối. Không tải human parser hoặc YOLOX: pipeline này giới hạn một người ở giữa khung và dùng pose trên toàn ảnh. Không tuyên bố tương đương pipeline upstream; preprocessing/pose còn cần kiểm chứng chất lượng.

## Test giao diện

Đưa Linen Studio vào phòng thử → Thử bằng ảnh → chọn ảnh một người rõ thân trên và ảnh áo trải phẳng/nền trống → đồng ý → Tạo ảnh thử đồ. PNG/JPEG/WebP tối đa 5 MB mỗi file. Ảnh áo mặc trên người khác chưa được pipeline này hỗ trợ đúng preprocessing. Ảnh catalog chỉ là minh họa; nên cung cấp ảnh áo riêng để đánh giá.

Ảnh chỉ được gửi đến dịch vụ local khi bấm tạo và đồng ý. Không ghi ảnh request vào log; chỉ lưu vào thư viện/tải xuống khi người dùng thao tác. Dịch vụ hiện chưa có hàng đợi hoặc tiến độ theo bước trên giao diện. Chưa kiểm chứng độ vừa, mobile thật hoặc chất lượng ba nhóm quần áo.
