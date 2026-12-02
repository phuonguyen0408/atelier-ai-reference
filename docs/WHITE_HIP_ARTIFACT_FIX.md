# Mảng trắng ở hông khi thử đầm — 01/12/2026

Đã tái hiện bằng đúng ba file người dùng cung cấp: `Nhân vật nữ test.png`, `Váy đen dáng chữ A thanh lịch.png` và ảnh lỗi `tải xuống.png`. Bản sao đầu vào và bằng chứng giữ local tại `outputs/white-hip-case/`. Không dùng ảnh sinh sẵn làm kết quả.

## Nguyên nhân xác nhận

DWPose whole-body đặt cổ tay bên trái ảnh tại (213,389), trên skort trắng. Landmark bàn tay chi tiết bắt đầu tại (206,405). `protected_regions` tạo vòng tròn bán kính 0.11 lần chiều rộng vai quanh cổ tay thô, dù đã có hull bàn tay chi tiết. Vòng tròn bảo vệ nhầm vải trắng. Trong ROI x202:232, y370:408 của ảnh người dùng, 504 pixel trắng trùng nguyên ảnh nguồn và thuộc vùng protected/mask=0.

Sampling hiện có khóa vùng mask=0 về ảnh nguồn mỗi bước, sau đó composite giữ nguyên vùng đó. Vì vậy raw trước composite **đã có mảng trắng**, nhưng đây là hậu quả mask tùy chỉnh trong sampling, chưa phải model tự sinh màu trắng. Không phải lỗi category: một lượt one-pieces=3, không qua outfit tuần tự. Website hiển thị trực tiếp image API trả về.

## Sửa tối thiểu

`services/vton/dress.py`: riêng vùng bảo vệ của đầm, khi có ít nhất sáu landmark bàn tay, dùng hull bàn tay hiện có và bỏ vòng tròn cổ tay thô của tay đó. Khi thiếu landmark chi tiết vẫn dùng fallback cũ. Không đổi pose conditioning, category, model, precision, bước hoặc seed. Không đổi `protected_regions` dùng chung hay nhánh tops/bottoms/outfit; không tô/đổi màu pixel.

`services/vton/test_photo_categories.py`: thêm regression đặt cổ tay thô lên vải trong khi giữ landmark bàn tay; xác nhận vải được thay và vùng bảo vệ tay còn giữ.

## Bằng chứng và kiểm tra

- [Ảnh người gốc](../outputs/white-hip-case/original.png), [đầm gốc](../outputs/white-hip-case/garment.png), [ảnh lỗi website người dùng gửi](../outputs/white-hip-case/website-before.png).
- Trước sửa: [raw](../outputs/white-hip-case/before/dress-result-generated.png), [final](../outputs/white-hip-case/before/final.png), [mask](../outputs/white-hip-case/before/dress-regions-dress-mask.png), [protected](../outputs/white-hip-case/before/dress-regions-protected.png).
- Sau sửa: [raw](../outputs/white-hip-case/after/dress-result-generated.png), [final](../outputs/white-hip-case/after/final.png), [mask](../outputs/white-hip-case/after/dress-regions-dress-mask.png), [protected](../outputs/white-hip-case/after/dress-regions-protected.png).
- [So sánh toàn thân](../outputs/white-hip-case/comparison.png), [hông 100%](../outputs/white-hip-case/hip-100pct.png), [metrics](../outputs/white-hip-case/metrics.json). Đã mở ảnh toàn thân và crop; mảng trắng bầu dục biến mất, biên đầm liên tục, bàn tay/giày còn nhận ra.
- Final khớp composite tái tính. Ngoài edit mask: 0 pixel đổi. Trong alpha=255: 0 pixel khác raw đã resize. Đếm pixel sáng ở ROI chỉ là hỗ trợ phân tích: 517 → 45, còn ánh sáng da/biên; không coi threshold trắng là semantic ground truth hay dùng để sửa ảnh.
- Đúng hai lượt inference: một tái hiện, một xác minh vì mask khóa vùng vải từ sampling, nên raw cũ không thể dùng ghép lại để kiểm thử sửa. Engine 152.934 s trước và 151.925 s sau; seed42, 30 bước, MPS/bfloat16. Timing từng giai đoạn trong before/timings.json và after/timings.json. Không hạ chất lượng/tải model mới.
- Node 22.23.5: `npm test` 74/74. Python 3.11.14: `.venv/bin/python -m pytest services/vton/test_photo_categories.py services/vton/test_replacement.py services/vton/test_outfit.py -q` 28 passed, một warning Starlette/AnyIO. `git diff --check` đạt. Không chạy browser mới hoặc inference hồi quy áo/quần tốn GPU vì nhánh đó không thay đổi; các regression logic đã chạy.

## Giới hạn nghiệm thu

Đạt quan sát trên đúng ca người dùng cung cấp, dừng để nghiệm thu thủ công. Chưa chứng minh mọi pose/ảnh khác; khi landmark bàn tay thiếu vẫn còn fallback cũ. Hull bàn tay là heuristic, không phải semantic segmentation toàn thân. Da/tóc trong vùng editable vẫn có thể được model sinh lại; không tuyên bố bảo toàn pixel tuyệt đối ở đó. Sau sửa chưa gửi một request mới qua website; final lưu ở đây chính là PNG được engine encode để API trả, frontend không có bước ghép tiếp. Khởi động lại VTON bằng lệnh hiện có để dùng code mới. Không commit/push.
