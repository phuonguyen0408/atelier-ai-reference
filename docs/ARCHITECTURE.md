# Kiến trúc Atelier AI

| Thành phần | Điểm vào | Trách nhiệm |
| --- | --- | --- |
| Cửa hàng | public/index.html, public/js/shop.mjs | Danh mục, bộ lọc, tìm kiếm, phân trang, chi tiết và yêu thích |
| State và luồng | public/js/app.mjs, public/js/state.mjs | Giỏ theo biến thể, phòng thử, checkout và liên kết giữa các module |
| Node HTTP | server/index.mjs, server/checkout.mjs | Phục vụ asset, xác thực yêu cầu, catalog, tính giá checkout, Stylist và proxy ảnh |
| Catalog mẫu | public/js/catalog.mjs, public/js/merchandise.mjs | Dữ liệu demo và variant dùng chung. Giá, tồn kho và xác thực đầu vào thuộc server |
| Stylist | public/js/stylist.mjs, server/stylist.mjs, server/gemini.mjs | Hội thoại UI, demo theo ngữ cảnh, opt-in, Gemini structured output và hậu kiểm |
| Camera | public/js/mirror.mjs, camera.mjs, ar-tracking.mjs, ar-renderer.mjs | Một stream local, lịch suy luận riêng, anchor và render GLB, fullscreen và capture |
| Gesture | public/js/gesture.mjs | Logic landmark, đóng/mở điều khiển, giữ/nhả, swipe, con trỏ và cooldown |
| Ảnh và gallery | public/js/photo.mjs, gallery.mjs, server/photo.mjs | Xem trước, consent, đầu ra riêng, lưu/xóa ảnh camera trên thiết bị |
| Inference ảnh | services/vton/app.py | Contract Python độc lập. Báo chưa sẵn sàng cho đến khi có pipeline đã kiểm chứng |

Storage local giữ ID, biến thể, số lượng, yêu thích và danh sách thử. IndexedDB giữ ảnh camera người dùng đã chọn lưu. Hội thoại và file upload sống trong phiên hiện tại. Camera và GPU inference ảnh có tài nguyên và vòng đời riêng.

Giữ ES modules và Node HTTP để chạy local không cần cài npm packages. Catalog mẫu chưa có database hoặc admin. Các ZIP nghiên cứu nằm ngoài runtime.

Xem [API](API_SPEC.md), [thiết kế database](DATABASE_SCHEMA.md), [kế hoạch](IMPLEMENTATION_PLAN.md) và [nghiên cứu](REFERENCE_REVIEW.md).
