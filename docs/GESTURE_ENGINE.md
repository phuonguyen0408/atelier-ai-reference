# Gesture Engine

Cử chỉ tắt theo mặc định và có công tắc riêng với lớp render. MediaPipe cung cấp landmark. Logic góc đốt, khoảng cách chuẩn hóa theo lòng bàn tay, quỹ đạo vuốt, state machine và hit test được viết riêng trong Atelier. Khi thấy hai tay, engine giữ một tay làm anchor thử và ưu tiên tay còn lại cho điều khiển.

| Tư thế | Tác vụ khi bật cử chỉ |
| --- | --- |
| Lòng bàn tay mở và giữ 700 ms | Kích hoạt |
| Vuốt ngang sau khi giữ bàn tay mở | Món trước hoặc món tiếp theo hướng hiển thị |
| Trỏ bằng ngón trỏ | Hiển thị con trỏ căn theo khung camera |
| Chụm ngón trên điều khiển của gương | Chọn món trước, món tiếp hoặc chụp |
| Giơ ngón cái | Chụp ảnh xem trước |
| Nắm tay và giữ 700 ms | Tạm dừng |

Mỗi action giữ 700 ms khi dùng tư thế tĩnh, phát một lần rồi cần nhả và qua cooldown 1.300 ms. Vuốt ngang đi qua cửa giữ trước khi có quỹ đạo đủ xa. Các điều khiển giới hạn trong Smart Mirror. Người dùng lưu hoặc tải ảnh bằng thao tác thủ công. Có nút bấm tương ứng với các hành động camera và chọn món.

Unit test xác minh nhận diện bằng hình học, tọa độ portrait/landscape, mirror, arming, giữ, nhả, cooldown và một lần phát mỗi lần vuốt. Chưa xác nhận tỷ lệ nhận nhầm trên webcam hoặc FPS thiết bị.
