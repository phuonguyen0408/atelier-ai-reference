# Official tops adapter — thử nghiệm có kiểm soát

## Triển khai

`services/vton/official_top.py` dùng package FASHN VTON 1.5.0 từ commit `7c0f10af3f91ad4048fe9729c470a13ef905d25a` (Apache-2.0, LICENSE giữ trong distribution). Source tải tại `/tmp/atelier-official-vton`, không import từ references/. Yêu cầu lần này cho phép dùng pipeline chính thức qua adapter, thay cho quy tắc reference-only trước đây, chỉ trong chiến lược opt-in.

`engine.py` dispatch riêng top-only khi `ATELIER_VTON_TOP_STRATEGY=official`. Các mode khác và mặc định vẫn đi nhánh Atelier. Adapter giữ model đã nạp giữa các request; không retry inference ngầm. Fallback là khởi động lại với strategy mặc định; không âm thầm chạy thêm lượt khi official thất bại.

Official preprocessing + YOLOX/DWPose + human parser + Euler/CFG sampling. Category tops, flat-lay, segmentation_free=True, seed42, 30steps, MPS/bfloat16. Không đưa mask Atelier vào sampling, không gray RGB conditioning. Trên Mac, wrapper positional embedding tính RoPE float64 nguyên bản trên CPU rồi chuyển tensor float32 sang MPS; không thay công thức sampling. Đây là thay đổi tương thích phần cứng cần thiết, upstream chưa hỗ trợ trực tiếp MPS.

Final composite dùng semantic top/arms của ảnh sinh, bảo vệ các lớp lower/identity từ ảnh nguồn. Source dress không có nhãn upper/lower riêng nên adapter thử chia theo hem blouse sinh ở từng cột. Không có tọa độ hay màu của ảnh test trong runtime. Feather chỉ hướng vào vùng edit, vùng protected giữ đúng buffer RGB. Cách phân quyền dress này chưa bảo đảm đúng thân váy dưới thật, cần nghiệm thu thị giác. Không khẳng định bảo toàn vật thể chỉ bằng invariant mask.

## Môi trường riêng

`.tools/official-env` tách packages mới, đọc các dependency nền đã có qua `atelier_base.pth`; không ghi vào `.venv`. Có Python3.11.14/PyTorch2.6.0/torchvision0.21.0, parser0.1.1, transformers4.51.3; phiên bản cụ thể trong artifact environment.txt. Đã tải duy nhất checkpoint thiếu YOLOX và parser; tái dùng model.safetensors và pose ONNX hiện có. Parser kế thừa giới hạn giấy phép SegFormer; chỉ đánh giá local, chưa phê duyệt triển khai thương mại.

Lệnh setup thực hiện: tạo venv `.tools/official-env`, thêm đường dẫn `.venv/lib/python3.11/site-packages` vào `.pth`; `uv pip install --python .tools/official-env/bin/python --no-deps /tmp/atelier-official-vton`, rồi cài parser0.1.1, transformers4.51.3, einops/tqdm/matplotlib với torch2.6.0/numpy2.2.6/Pillow11.3.0 được ghim. ONNX Runtime CPU1.22.1 thay cho onnxruntime-gpu CUDA mà upstream kê khai; dùng backend OpenCV hiện có/compatible. Pipeline không tự tải weights khi chạy adapter (`HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`).

Nếu nghiệm thu thành công mới cân nhắc bật strategy bằng môi trường này khi chạy uvicorn. `npm run dev:all` vẫn dùng `.venv` cũ và strategy mặc định. Không bật cờ với `.venv` cũ thiếu package official.

## Ngân sách inference

Hai lần gọi tối đa: lần đầu lỗi MPS float64 tại step0, không có output; lần thứ hai dùng RoPE CPU adapter. Không xóa marker hoặc chạy thêm tự động. Script `scripts/check-official-top.py` chỉ dùng CLI, exclusive marker bảo vệ output. Baseline và các thử nghiệm cũ giữ nguyên.

## Kết quả nghiệm thu — FAIL

Đã mở comparison và crop eo–hông 100%. Official raw vẫn có cạp/belt vàng mỏng quanh eo; váy dưới bị biến đổi thành bề mặt trơn, mất các nếp gấp và chi tiết gốc. Blouse vẫn nhận ra satin nâu nhưng kết quả raw không đáp ứng giữ lower garment. Raw cũng làm mất một số phụ kiện cổ.

Final semantic composite FAIL nặng hơn: giữ lại phần corset vàng nguồn dưới hem, đường nối răng cưa quanh eo/vai; các vùng parser bảo vệ găng tay tạo mảng vàng hở giữa tay áo mới. Đường cut-out đổi hình nhưng chưa tự nhiên. Đây không phải bản sửa thành công. Không dùng artifact cuối như output mẫu đã sửa. Hai invariant `protected_pixels_changed=0`, `lower_pixels_changed=0` chỉ đúng với mask parser tự sinh, không chứng minh giữ đúng toàn bộ vật thể lower skirt.

Official sampling hoàn thành 30/30 bước khoảng156,3s, adapter generation+parser+composition162,813s (không tính model load). Lần đầu dừng step0 do MPS; tổng hai lần gọi, chỉ một lần hoàn thành generation. Không chạy lần thứ ba. Seed42, 30steps, bfloat16, input person.png/garment.png giữ nguyên.

- [So sánh baseline / official raw / final](../outputs/gold-cutout-case/official-top-integrated/comparison.png)
- [Crop eo–hông 100%](../outputs/gold-cutout-case/official-top-integrated/waist-hip-100pct.png)
- [Raw](../outputs/gold-cutout-case/official-top-integrated/raw.png), [final](../outputs/gold-cutout-case/official-top-integrated/final.png), [alpha](../outputs/gold-cutout-case/official-top-integrated/alpha.png)
- [Metrics](../outputs/gold-cutout-case/official-top-integrated/metrics.json), [versions](../outputs/gold-cutout-case/official-top-integrated/environment.txt)

**Quyết định: giữ strategy official tắt mặc định, không rollout.** Runtime có adapter để tiếp tục nghiên cứu nhưng pipeline ổn định vẫn là default. Thử nghiệm cho thấy bỏ sampling mask Atelier chưa đủ loại cạp trong raw; không quy lỗi duy nhất cho custom sampling hoặc khẳng định mọi đầu ra FASHN đều thất bại. Tách thân váy dưới khỏi dress liền và quan hệ blouse/waist vẫn chưa được parser18 lớp giải quyết. Cần mô hình/điều khiển có phân quyền trang phục phù hợp hơn; không tiếp tục nới mask hoặc đổi màu.

Hồi quy: Python64 pass/2skip/1warning Starlette; npm74/74 pass; thêm3 test cho giữ pixel semantic, parser không thấy blouse, dispatch top-only và reuse adapter. Sau sửa xử lý ImportError,3 test mới pass lại và npm74pass. `git diff --check` pass. Không chạy browser vì không sửa UI; không inference các mode còn lại vì ngân sách đã hết. GPU endpoint đầy đủ qua web chưa kiểm chứng; lượt hoàn thành gọi adapter trực tiếp, dispatch runtime kiểm tra bằng stub, không tự gọi đó là end-to-end acceptance.

Files tác vụ: `services/vton/engine.py` chỉ thêm model_directory và opt-in dispatch; `services/vton/official_top.py` adapter mới; `services/vton/test_official_top.py` tests; `scripts/check-official-top.py` runner exclusive marker; báo cáo này. Các thay đổi uncommitted trước giữ nguyên; không commit/push.
