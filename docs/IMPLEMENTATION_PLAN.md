# Kế hoạch triển khai

Tên giai đoạn theo roadmap trong yêu cầu tổng thể. [PROJECT_SPEC](PROJECT_SPEC.md) gom các giai đoạn dưới tên ngắn gọn hơn.

| Giai đoạn | Phạm vi | Điều kiện kiểm tra |
| --- | --- | --- |
| 0. Nghiên cứu và xác minh nền | Kiểm kê ZIP và giấy phép, đo cấu hình, vạch kiến trúc và chạy kiểm thử scaffold | Báo cáo đủ tám archive, unit/API pass, smoke test trình duyệt |
| 1. Nền dự án | Design system Việt, catalog server, dữ liệu demo, phân tuyến và state | Local chạy với năm nhóm sản phẩm, kiểm tra responsive và API contract |
| 2. Commerce | Homepage, tìm kiếm/lọc, detail/variant, favorites, cart, phòng thử, checkout demo | Một sản phẩm đi qua khám phá → phòng thử → checkout với đúng SKU và giá |
| 3. Stylist | Hội thoại, đề xuất outfit tự viết, demo provider, adapter Gemini và kiểm tra dữ liệu | Chạy fixture tại chỗ, kiểm tra đồng ý, ID, budget và thao tác với outfit. Kiểm thử live sau khi có cấu hình |
| 4. Photo VTON | Pipeline FASHN-compatible riêng, job state, lỗi và lưu ảnh theo lựa chọn | License từng weight, load state dict chính xác, fixture thật cho ba loại áo, đo VRAM |
| 5. Nền realtime | Camera/track/render loop, GLB loader, crop, mirror, calibration và che khuất | Đo alignment khi xoay thiết bị, test quyền camera, GPU và tải model thất bại |
| 6. Trang sức | Ring trước, sau đó bracelet, necklace, earrings, PBR/HDR và shader | Mỗi adapter qua movement test riêng, benchmark một/multi-item |
| 7. Quần áo | Rigged GLB, retarget, skinning và body occlusion | Đúng anchor khi đưa tay, xoay thân, che khuất và mất tracking |
| 8. Gesture Engine | Nhận diện từ landmarks, giữ/nhả, con trỏ, pinch, swipe và toggle | Replay fixture có hành động dương và âm, click tương đương và test trên webcam |
| 9. Luồng tích hợp | Smart Mirror, phối nhiều món, chụp composite, gallery và kết nối Stylist/cart | Chạy xuyên suốt trên browser và thiết bị thật, ảnh chỉ lưu theo thao tác |
| 10. Hoàn thiện | Accessibility, performance, bảo mật, tích hợp và cấu hình triển khai | Chạy test matrix, đo FPS và latency, xác nhận hạn chế phát hành |

Giai đoạn 1 là phần tiếp theo theo thứ tự. Quyền tài sản, weights và khả năng GPU là cổng riêng cho VTON và AR. Commerce, Stylist demo và logic cử chỉ có thể phát triển độc lập với các cổng đó.

## Trạng thái hiện tại

01/12/2026 — sửa direct pixel leakage ở Photo: source-core opaque, binary sampling và source-aware dress union đã có/kiểm thử MPS. **Chưa hoàn thành chất lượng áo/outfit**: raw model sinh cạp/dải đỏ, stage sau giữ lỗi stage đầu. Không blank RGB mặc định vì hai trial gây jumpsuit/tất trắng. Cần đúng ảnh trắng/garden và benchmark semantic masks + phương pháp outfit nhất quán trước khi đóng nghiệm thu; không thêm model/train/provider tự động. [CLOTHING_REPLACEMENT_FIX](CLOTHING_REPLACEMENT_FIX.md).

01/12/2026 — Photo Jewelry riêng có bốn adapter IMAGE, năm GLB, export/gallery và kiểm thử thực. Dừng nghiệm thu thủ công, không coi landmark/render PASS là chất lượng đạt. Necklace còn cứng/hở đầu, wrist depth và hair occlusion còn hạn chế; xem [PHOTO_JEWELRY_ACCEPTANCE](PHOTO_JEWELRY_ACCEPTANCE.md). Clothing pipeline giữ nguyên trong tác vụ.

30/11/2026 — điều tra mảng trắng one-piece: chờ đúng đường dẫn ảnh người garden/garment/kết quả để xác định stage trước khi sửa. Không nới mask hoặc đổi model theo mô tả. Công cụ phân tích trace đã có; chưa chạy hồi quy GPU mới hoặc nghiệm thu ca này. Xem [ONE_PIECE_LEAKAGE_INVESTIGATION](ONE_PIECE_LEAKAGE_INVESTIGATION.md).

30/11/2026, yêu cầu mới nhất: milestone Photo ba nhóm áo/quần/đầm đã triển khai UI/API và mask one-pieces riêng, bổ sung kiểm tra khe hai chân trước/sau inference. Đầm v2 đạt trên fixture; chất lượng phối hai món vẫn FAIL eo ở cả hai thứ tự, không đóng nghiệm thu chung. Model/steps giữ nguyên; phương án thay thế và số đo nằm trong [PHOTO_CATEGORIES_ACCEPTANCE](PHOTO_CATEGORIES_ACCEPTANCE.md). Dừng cho người dùng kiểm ảnh thật, không mở rộng model/train/provider tự động.

30/11/2026: milestone hiện tại là Photo Try-On áo/quần optional theo yêu cầu mới. Giao diện/API/mask và kiểm thử chức năng đã có; nghiệm thu ảnh chỉ áo, chỉ quần và hai thứ tự outfit bằng GPU thật được ghi riêng trong [báo cáo](PHOTO_OUTFIT_ACCEPTANCE.md). Không commit/push; không thay Live Camera, Stylist hoặc commerce ngoài điểm đồng bộ lựa chọn Photo.

Kết quả: chức năng PASS, hình ảnh Outfit chưa đạt (còn dải vải eo). Không đóng cổng nghiệm thu thị giác bằng kết quả API. Chưa chọn được thứ tự đạt đầy đủ; quần→áo là default thử nghiệm có lỗi nhỏ hơn. Cần giải quyết lỗi sinh thêm/giữ lại vải ở vùng tiếp giáp trước khi coi tính năng hoàn tất về chất lượng.

29/11/2026: đã xử lý lỗi ảnh sau khi mở rộng catalog: ánh xạ ảnh theo ID, bổ sung bốn ảnh quần áo minh họa và thống nhất nguồn ảnh giữa storefront/VTON. Còn thiếu ảnh riêng cho các trang sức mở rộng; hiển thị trạng thái đang cập nhật.

Cập nhật 29/11/2026: setup Photo VTON local trên Mac M5 đã hoàn tất. Checkpoint đã tải có đồng ý, checksum/strict load đã qua, MPS hoạt động, hai dịch vụ local đã kết nối. Một fixture tops qua web đã sinh ảnh mới sau 159,54 giây và được mở kiểm tra. Tiếp theo nghiệm thu ảnh người dùng và chất lượng ba nhóm quần áo; không mở rộng sang huấn luyện hoặc migration frontend. Xem [setup](../services/vton/README.md).

Cửa hàng, Stylist demo và AR demo đã qua browser smoke test. Hạng mục đang mở gồm Gemini với khóa đã nhập local, Photo VTON thật, hiệu chỉnh và benchmark camera trên thiết bị, dữ liệu/admin và kiểm thử trước khi công bố. [Tiến độ](PROGRESS.md) · [Giới hạn](KNOWN_ISSUES.md)
