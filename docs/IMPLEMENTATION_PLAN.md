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

Cửa hàng, Stylist demo và AR demo đã qua browser smoke test. Hạng mục đang mở gồm Gemini với khóa đã nhập local, Photo VTON thật, hiệu chỉnh và benchmark camera trên thiết bị, dữ liệu/admin và kiểm thử trước khi công bố. [Tiến độ](PROGRESS.md) · [Giới hạn](KNOWN_ISSUES.md)
