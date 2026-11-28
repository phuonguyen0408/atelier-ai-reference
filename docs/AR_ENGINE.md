# Realtime 3D Try-On

Người dùng chủ động bật camera rồi bật lớp 3D. Camera Manager dùng một stream video, chọn camera trước hoặc sau, dừng track khi tắt hoặc rời phòng thử. Camera trước và Canvas được mirror nhất quán ở lớp hiển thị và khi compositing. MediaPipe Tasks Vision 0.10.21 chạy Hand Landmarker, Face Landmarker hoặc Pose Landmarker tùy món, thử GPU rồi CPU khi khởi tạo task thất bại. Three.js 0.170.0 tải GLB từ nguồn riêng của Atelier.

| Nhóm | Anchor và render đã triển khai | Giới hạn cần kiểm chứng |
| --- | --- | --- |
| Nhẫn | MCP/PIP, basis lòng bàn tay, smoothing, proxy cylinder ghi depth. Éclat dùng shader zirconia lồi với phản xạ, khúc xạ và ba IOR | Góc tay cực đoan, che ngón thật, hiệu năng shader trên mobile |
| Vòng tay | Cổ tay, ưu tiên hướng khuỷu khi pose tương ứng, nếu thiếu dùng hướng lòng bàn tay | Size vật lý và tay áo che vòng |
| Dây chuyền | Vai và cằm với fallback anchor theo khuôn mặt, nghiêng/xoay theo vai | Drape và che khuất cổ áo |
| Bông tai | Hai mép mặt, nghiêng và ẩn bên xa theo yaw ước lượng | Tóc che tai và anchor theo tai thật |
| Quần áo | Một GLB Linen Studio có torso, bốn xương tay và skin weights. Retarget từ vai–khuỷu–cổ tay theo parent local space | Độ vừa thật, va chạm vải, mask quần áo hiện tại và khả năng thử váy/quần |

Phòng thử có Smart Mirror, phối tối đa một SKU mỗi nhóm, chụp video và render Canvas thành một ảnh JPEG, xem trước, tải hoặc lưu IndexedDB. Gallery chỉ ghi ảnh khi người dùng bấm Lưu. Có nút xóa riêng.

Chromium đã tải, vẽ các GLB và chạy shader bằng landmark tổng hợp. Fixture canvas kiểm tra luồng camera khi từ chối quyền thật, sau đó phát hình thử trong môi trường kiểm thử để xác minh capture, save, model tải lỗi, WebGL không khả dụng và stop track. Căn chỉnh ngoài thiết bị, hiệu năng, camera thật và cảm nhận quần áo vẫn cần kiểm thử. [Báo cáo kiểm thử](TEST_REPORT.md) · [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
