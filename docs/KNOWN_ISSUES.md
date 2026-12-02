# Giới hạn còn mở

- **Photo Outfit chưa đạt nghiệm thu ảnh:** cả hai thứ tự còn dải vải/chi tiết cạp ở eo; quần→áo là default thử nghiệm, không phải một phương pháp đã PASS. Chỉ quần đạt trên một fixture; chỉ áo còn cạp sinh thêm. Các phép đo pixel bảo toàn không phát hiện vải mới phát sinh trong vùng đang sửa. Xem [kết quả thực](PHOTO_OUTFIT_ACCEPTANCE.md).

- Photo 30/11: bảo toàn theo mask pose là thử nghiệm, không phải semantic segmentation. Ảnh cần đứng thẳng, thấy vai/hông/tay và khi thử quần thấy chân; tóc dài, váy/đồ rộng và tay bắt chéo chưa được bảo đảm. Ảnh được chuẩn hóa tối đa 864 px; PNG giữ pixel ngoài mask trên ảnh chuẩn hóa, không cam kết giữ nguyên độ phân giải upload. Kết quả nghiệm thu từng case, thứ tự outfit và latency ở [báo cáo](PHOTO_OUTFIT_ACCEPTANCE.md).

- Gemini live chờ khóa thay thế nhập vào .env local. Adapter đã có unit test bằng fixture và lệnh xác minh metadata.
- Photo VTON đã có pipeline riêng, checkpoint đã xác minh và nạp trên Apple M5/24 GB qua MPS; cần chạy thêm `npm run dev:vton`. Chất lượng ảnh và độ vừa chưa được nghiệm thu. Pipeline chỉ xử lý một người ở giữa khung với ảnh áo flat-lay, pose toàn ảnh còn xấp xỉ; không có parser hoặc detector YOLOX. Cấu hình GPU Windows 4 GiB trong báo cáo cũ không phải máy Mac hiện tại. Xem [setup](../services/vton/README.md).
- Realtime có năm adapter và sáu GLB demo. Chỉ áo Linen Studio có rig hiện tại. Chưa có mẫu váy/quần rigged, occlusion tóc/thân hoàn chỉnh, cloth physics hoặc kết quả trên webcam thật. Chưa báo FPS.
- Mua sắm dùng tồn kho tĩnh mẫu, giỏ/phòng thử/yêu thích localStorage và checkout mô phỏng. Database, lịch sử đơn server và admin quản trị còn chờ. Xác thực, rate limiting và kiểm thử tích hợp production cần hoàn thành trước khi phát hành công khai.
- Stylist demo giữ hội thoại theo phiên trang. Catalog hiện có 27 sản phẩm demo; bảy món quần áo có ảnh minh họa. Mười lăm trang sức mở rộng chưa có ảnh riêng và hiện thông báo đang cập nhật. Ảnh/GLB đều là thiết kế demo; bốn ảnh quần áo mới chưa qua nghiệm thu inference.

Xem [báo cáo kiểm thử](TEST_REPORT.md) và [thứ tự triển khai](IMPLEMENTATION_PLAN.md).
