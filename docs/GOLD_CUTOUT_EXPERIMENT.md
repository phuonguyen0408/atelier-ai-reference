# Thử nghiệm conditioning theo vải nguồn · 01/12/2026

**FAIL thị giác. Không đưa vào production; không chạy thêm thử nghiệm.** Thực hiện đúng một lượt tops, seed42, 30 bước, MPS/bfloat16, cùng ảnh decode và landmark của baseline. Script độc lập, mặc định chỉ chuẩn bị mask; không được import bởi service hoặc gắn npm command/API. Mã VTON production khớp checksum trước và sau.

## Thực hiện

Thêm `scripts/experiment-cutout-top.py`. Script dùng lại `outputs/gold-cutout-case/`, không thay baseline. Mask vải nguồn lấy component corset của raw-top, giới hạn bằng contour thủ công; không gồm váy dưới, mặt, cổ hoặc pin rời. Conditioning chỉ đổi RGB vải nguồn sang 127; không đổi màu kết quả. Vùng sinh blouse phủ da cut-out dự kiến được áo che, kết thúc theo đường trên của váy; ngực/cổ/vòng cổ, tóc, bàn tay và phần dưới được bảo vệ riêng. Mask lower-skirt tách riêng để kiểm tra pixel.

Đã mở xem mask overlay và ảnh conditioning trước inference; chỉnh contour vải nguồn một lần trước khi chạy. **Kiểm duyệt thủ công không hoàn hảo:** ảnh sau inference lộ một đảo vàng dưới tóc bên phải ảnh, cho thấy polygon bảo vệ tóc giữ lẫn vải nguồn. Vì thế không coi mask thủ công này là semantic ground truth chính xác.

Thử nghiệm gọi `Engine.infer_image` hiện có, patch conditioning chỉ trong context của process CLI. Pose/category/checkpoint/seed/steps/precision giữ như baseline. Sampling và composite dùng mask thử nghiệm, ảnh gốc dùng làm nguồn pixel cuối. Một marker tạo bằng exclusive write ngăn chạy lại hoặc ghi đè sau khi bắt đầu.

## Nghiệm thu

| Điều kiện | Kết quả |
| --- | --- |
| Loại bỏ dải vàng eo | **FAIL**: vẫn có trong raw/final, thành dải rộng và đơn giản hơn |
| Không còn ranh giới da vuông/không tự nhiên | **FAIL**: hình dạng thay đổi nhưng cut-out/đường nối vẫn thiếu tự nhiên |
| Giữ đúng blouse mục tiêu | **Chưa đạt**: vẫn nhận ra satin nâu, nhưng tay áo/cổ tay thay đổi hình dạng và độ dài |
| Váy dưới giữ nguyên | **PASS trên vùng đã annotation**: 0 pixel RGB đổi; cả vùng dưới đường biên bảo vệ cũng bị khóa |
| Không sinh lỗi mới | **FAIL**: đảo vàng dưới tóc bên phải, đường nối eo/tay áo chưa đạt |

Đây không là sửa lỗi thành công. Vì đổi cả mask và conditioning trong cùng một trial, không quy toàn bộ thay đổi hình ảnh cho riêng blank RGB. Một trial cũng không đủ kết luận mọi cách dùng conditioning đều thất bại.

## Bằng chứng

- [Overlay mask đã xem](../outputs/gold-cutout-case/experiment/mask-overlays.png): đỏ=vải nguồn, xanh dương=vùng sinh, xanh lá=bảo vệ.
- [Conditioning](../outputs/gold-cutout-case/experiment/conditioning-person.png), [source fabric](../outputs/gold-cutout-case/experiment/source-upper-fabric.png), [target region](../outputs/gold-cutout-case/experiment/target-generation.png), [protected](../outputs/gold-cutout-case/experiment/protected.png), [lower skirt](../outputs/gold-cutout-case/experiment/protected-lower-skirt.png).
- [Raw thử nghiệm](../outputs/gold-cutout-case/experiment/raw.png), [final thử nghiệm](../outputs/gold-cutout-case/experiment/final.png).
- [Baseline raw/final và experimental raw/final](../outputs/gold-cutout-case/experiment/comparison.png), [crop eo–hông 100%](../outputs/gold-cutout-case/experiment/waist-hip-100pct.png).
- [Metrics/checksum/review](../outputs/gold-cutout-case/experiment/metrics.json), [input/runtime manifest](../outputs/gold-cutout-case/experiment/manifest.json).

Kiểm tra trước mọi encoding trên buffer RGB: protected 0 pixel đổi, lower-skirt 0, ngoài edit 0, conditioning ngoài source-fabric 0. Chỉ lưu PNG, không JPEG/recompression trong phép kiểm tra. Các số 0 là bảo toàn vùng annotation, không chứng minh ảnh tự nhiên hoặc mask phân loại đúng.

Một model load 1,266 s; conditioning 0,0333 s; sampling 163,1563 s; postprocess 0,0402 s. Baseline sampling 162,5764 s. Không tải model/dependency, không thay chất lượng hoặc inference bước. `npm test` 74/74 (Node22.23.5), mask assertions và kiểm tra runtime checksum đạt; `git diff --check` đạt. Không chạy browser vì pipeline website không thay đổi.

## Cách chạy và quyết định

```bash
# Mặc định chỉ tạo mask để kiểm tra, không inference:
.venv/bin/python scripts/experiment-cutout-top.py
# Lệnh đã thực thi đúng một lần sau khi xem mask:
.venv/bin/python -u scripts/experiment-cutout-top.py --run-once --masks-reviewed
```

Sau lượt đã chạy, script từ chối chạy lại/ghi đè vì có `inference-started.json`. Không xóa marker để tự động thử tiếp.

**Đề xuất loại phương án này khỏi nhánh triển khai hiện tại**, giữ script và ảnh làm bằng chứng nghiên cứu. Production chưa thay đổi nên không cần rollback runtime. Nếu tiếp tục ở milestone khác, cần cải thiện mask tóc/vải/da và phương pháp generation tương thích conditioning trước khi benchmark mới. Không dùng sửa màu, tô vải hoặc compositing để che kết quả FAIL. Chỉ thêm script và báo cáo này; không commit/push.
