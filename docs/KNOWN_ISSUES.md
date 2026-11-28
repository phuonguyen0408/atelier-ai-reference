# Giới hạn còn mở

- Gemini live chờ khóa thay thế nhập vào .env local. Adapter đã có unit test bằng fixture và lệnh xác minh metadata.
- Photo VTON có UI và proxy với trạng thái 503/501. Cần pipeline thật, runtime GPU được phép dùng, checkpoint, lựa chọn parser theo quyền sử dụng và benchmark. FASHN công bố khoảng 8 GB VRAM, máy demo có 4 GiB.
- Realtime có năm adapter và sáu GLB demo. Chỉ áo Linen Studio có rig hiện tại. Chưa có mẫu váy/quần rigged, occlusion tóc/thân hoàn chỉnh, cloth physics hoặc kết quả trên webcam thật. Chưa báo FPS.
- Mua sắm dùng tồn kho tĩnh mẫu, giỏ/phòng thử/yêu thích localStorage và checkout mô phỏng. Database, lịch sử đơn server và admin quản trị còn chờ. Xác thực, rate limiting và kiểm thử tích hợp production cần hoàn thành trước khi phát hành công khai.
- Stylist demo giữ hội thoại theo phiên trang. Catalog giới hạn tám sản phẩm minh họa, mỗi ảnh và GLB là thiết kế demo.

Xem [báo cáo kiểm thử](TEST_REPORT.md) và [thứ tự triển khai](IMPLEMENTATION_PLAN.md).
