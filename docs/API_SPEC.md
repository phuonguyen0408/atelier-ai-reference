# API local

| Phương thức và đường dẫn | Dữ liệu gửi | Phản hồi |
| --- | --- | --- |
| GET /api/health | | ok, stylist, vton. Hai trường sau cho biết cấu hình tiến trình |
| GET /api/products | | Catalog gồm ID, category, tên, giá VND, mô tả, chất liệu, màu, tags, variants có SKU/size/stock và đường dẫn GLB nếu có |
| POST /api/stylist | need bắt buộc. Tùy chọn height, weight, budget, style, color, size, history tối đa ba chuỗi và consent dạng boolean | mode, message và picks có ID, lý do |
| POST /api/checkout | items gồm key và quantity. key là ID sản phẩm cho biến thể đầu tiên hoặc productId:variantId | mode demo, mã mô phỏng, SKU, giá đơn vị, số lượng, subtotal và total |
| POST /api/vton | productId quần áo, person và garment dạng data URL PNG/JPEG/WebP, consent boolean | Thành công theo contract trả image data URL |

POST nhận Content-Type application/json. Khi trình duyệt cung cấp Origin, origin phải khớp host ứng dụng local. UI và API mặc định hoạt động qua localhost/loopback. API lỗi trả error. Stylist và checkout có giới hạn 20.000 byte. Photo có giới hạn body 15.000.000 byte và giới hạn 5.000.000 byte mỗi ảnh.

VTON trả 503 khi thiếu URL dịch vụ, 501 khi service chỉ có stub, 400 khi thiếu consent hoặc dữ liệu sai, và 502 khi upstream lỗi hoặc trả ảnh bằng bytes đầu vào. Health ghi nhận URL đã cấu hình. Availability inference thuộc health của service riêng.

Checkout kiểm tra catalog server, gộp các key trùng biến thể và kiểm tồn kho mẫu. Đơn mô phỏng tạo mã xác nhận cho phiên hiện tại. Hợp đồng chưa có thanh toán, giữ tồn kho hoặc lưu đơn vào database.
