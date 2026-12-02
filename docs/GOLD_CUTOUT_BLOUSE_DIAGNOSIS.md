# Váy vàng cut-out → blouse satin nâu · 01/12/2026

**Tái hiện thành công lỗi, chưa có bản sửa được nghiệm thu hình ảnh.** Một lượt tops/seed42/30 steps/MPS/bfloat16 dùng đúng `ngoctrinh-02-fixed.jpg` và `ảnh áo-01.jpeg`. Kết quả đã mở trực quan: blouse sinh đúng phần lớn, có dải vàng kiểu cạp quanh eo và biên cut-out vuông. Không chạy inference lặp lại khi chưa có giả thuyết sửa đủ chắc.

## Kết luận có bằng chứng

1. Dải vàng giữa eo đã nằm trong raw trước composite. ROI x250:340,y610:633 trên ảnh decode 490×864: 99,758% pixel alpha=255, raw/final giống nhau 100%, chỉ 0,242% còn nguyên nguồn (đúng phần alpha=0). Vì vậy không phải final blending kéo vải vàng cũ trở lại trong lõi này. Với RGB context giữ trang phục gốc, model có thể tái tạo chi tiết giống cạp/vải vàng. Đây là hiện tượng quan sát được, chưa chứng minh riêng thành phần conditioning nào gây ra nó.
2. Vùng cut-out trái x185:250,y635:660 và phải x365:404,y635:677 đều alpha=0, khớp ảnh gốc 100%. Mask top bị chặn bởi vùng lower hình học bắt đầu ở eo y633, trong khi corset vàng nguồn còn kéo đến khoảng y675. Phần thân giữa được nhận là source_top và mở tới thấp hơn; phần da hai bên được giữ, tạo biên vuông. Đây là giới hạn phân vùng dựa pose+appearance, không phải semantic garment/skin segmentation. Không được gọi những pixel da được giữ này là vải sót.
3. Phần váy dưới ROI x220:370,y700:740 được giữ 100%, đúng chế độ top-only. Xóa toàn bộ vải vàng quanh hông sẽ vi phạm yêu cầu giữ lower garment.
4. Final khớp phép composite tái tính; ngoài edit mask 0 pixel đổi; trong alpha255 0 pixel khác raw đã resize. Raw này vẫn qua sampling có mask; không phải đầu ra model hoàn toàn không ràng buộc.

## Bằng chứng local

- [Người gốc](../outputs/gold-cutout-case/original.jpg), [blouse gốc](../outputs/gold-cutout-case/garment.jpg), [ảnh lỗi website người dùng gửi](../outputs/gold-cutout-case/website-before.png).
- [Raw trước composite](../outputs/gold-cutout-case/before/top-output-generated.png), [final tái hiện](../outputs/gold-cutout-case/before/final.png), [mask](../outputs/gold-cutout-case/before/regions-top-mask.png), [phân vùng áo/quần](../outputs/gold-cutout-case/before/regions-resolved-overlay.png).
- [So sánh đầy đủ](../outputs/gold-cutout-case/comparison.png), [eo/hông 100%](../outputs/gold-cutout-case/waist-hip-100pct.png), [metrics](../outputs/gold-cutout-case/analysis.json), [timing](../outputs/gold-cutout-case/before/timings.json).

Thời gian engine 164,345 s: pose 0,0974; segmentation 1,2725; conditioning 0,1021; sampling 162,5764; postprocessing 0,0275; composite 0,0007; encode 0,0199. Không hạ steps/precision/quality, không tải checkpoint hoặc gửi ảnh tới bên ngoài.

## Quyết định và giới hạn

Không sửa runtime/mask khi chưa chứng minh được cách bảo toàn da và thân váy dưới trong ca cut-out. Chưa có ảnh sau sửa, không đánh dấu PASS hoặc trình bày ảnh tái hiện như kết quả sửa. Không tô màu, xóa vàng, dùng ảnh giả hoặc tự chọn trang phục dưới mới.

Cần phương pháp phân vùng semantic xác định vải/da/phụ kiện và biên thân váy dưới; sau đó benchmark conditioning removal tương thích checkpoint trên đúng một trường hợp này. Không nên chỉ nới mask: dải vàng trong vùng full-alpha đã do generation tạo ra. Các trial blank RGB trước trên fixture khác từng gây hồi quy, nên không áp dụng lại như giải pháp đã xác minh. Một phương án khác cần kiểm thử riêng là model/provider VTON hỗ trợ mask hướng dẫn hoặc multi-garment/source one-piece; chưa tích hợp hay truyền ảnh sang provider đó.

Ảnh này cắt trước gối/cổ chân nên không dùng làm nghiệm thu bottom/dress hoặc outfit toàn thân trong pipeline hiện có. Không đổi logic các mode; chưa chạy GPU regression mode khác. Face/hair/necklace và da nằm trong workspace có thể được model tái tạo hoặc mất chi tiết; không cam kết bảo toàn tuyệt đối chỉ từ invariant ngoài mask.

Chỉ thêm báo cáo này; script tái hiện, bản sao source trước điều tra và artefact nằm ở outputs/gold-cutout-case (local ignored). Không thay đổi các sửa chưa commit có trước; không commit/push. Dừng ở kết luận có bằng chứng, chưa hoàn thành yêu cầu sửa hình ảnh cho mọi trang phục bất thường.
