# Atelier AI

Atelier AI là demo mua sắm bằng tiếng Việt cho trang sức và thời trang. Khám phá sản phẩm, chọn biến thể, phối đồ với Stylist, đưa vào phòng thử và tạo đơn mô phỏng. Ảnh, giá, tồn kho và GLB đều là dữ liệu demo.

## Chạy local

Yêu cầu Node.js 22+. Từ thư mục dự án, chạy:

~~~powershell
npm run dev
~~~

Mở [Atelier AI](http://localhost:3000/). Cửa hàng, Stylist demo, giỏ và checkout không cần npm dependencies. Camera 3D tải MediaPipe và Three.js khi người dùng bật lớp 3D. API web mặc định chỉ nghe trên loopback.

## Cấu hình Stylist

Tạo tệp .env trong thư mục gốc từ .env.example nếu tệp chưa có. Đặt GEMINI_MODEL=gemini-flash-latest và lưu khóa vào GEMINI_API_KEY trong .env của server. Khởi động lại tiến trình web sau khi cấu hình. Khóa tải vào Node và được bỏ qua bởi Git. [Google AI Studio](https://aistudio.google.com/api-keys) · [Alias model](https://ai.google.dev/gemini-api/docs/models#latest)

~~~powershell
npm run check:gemini
~~~

Lệnh kiểm tra metadata model và quyền truy cập mà không gửi nội dung Stylist. Trong giao diện, Gemini chỉ xử lý yêu cầu khi người dùng chọn đồng ý gửi dữ liệu. Thiếu cấu hình hoặc đồng ý thì dùng Stylist demo. Hội thoại nằm trong bộ nhớ trang cho đến khi bắt đầu lại hoặc rời trang.

## Phòng thử

- **Camera realtime.** Chọn camera trước hoặc sau, bật camera, rồi bật lớp 3D. Có mẫu GLB cho nhẫn, vòng tay, dây chuyền, bông tai và áo Linen Studio. Công tắc phối nhiều món hiển thị tối đa một sản phẩm mỗi nhóm. Có Smart Mirror, cử chỉ tùy chọn và chụp ảnh composite.
- **Lưu ảnh.** Ảnh chụp xem trước nằm trong trang. Lưu vào thư viện là thao tác riêng và ghi vào IndexedDB trên thiết bị. Có nút tải xuống và xóa.
- **Photo Try-On.** Có chọn ảnh, đồng ý, xem trước, so sánh, xóa và tải kết quả khi kết nối dịch vụ inference. Dịch vụ Python hiện trả 501. Ảnh đầu vào bị trả lại nguyên trạng được báo lỗi. [Hướng dẫn Photo Try-On](docs/VTON_ENGINE.md)

## Kiểm thử

~~~powershell
npm test
npm run test:browser
$env:ATELIER_CHECK_3D = '1'
npm run test:browser
~~~

Browser test dùng Chrome, Edge hoặc Chromium đã cài. Có thể đặt ATELIER_BROWSER thành đường dẫn tuyệt đối của executable. Kiểm thử 3D mở rộng cần Internet để tải Three.js 0.170.0. MediaPipe Tasks Vision ghim ở 0.10.21. Xem kết quả chính xác theo phiên bản và môi trường trong [báo cáo kiểm thử](docs/TEST_REPORT.md).

## Trạng thái

| Phần | Trạng thái |
| --- | --- |
| Commerce | Danh mục năm nhóm, tìm kiếm, bộ lọc, sắp xếp, phân trang, chi tiết, yêu thích, tồn kho mẫu theo biến thể và checkout tính giá ở server |
| Stylist | Nhiều lượt, tổng giá, đưa cả bộ phối vào giỏ hoặc phòng thử. Adapter Gemini đã được kiểm thử bằng fixture |
| Camera 3D | Sáu GLB gốc, shader đá, phối nhiều món, Smart Mirror, thư viện local. WebGL đã chạy với landmark tổng hợp |
| Gesture | Tính tư thế tay từ landmark và điều khiển qua giữ, nhả, cooldown, vuốt, con trỏ, chụm, chụp và tạm dừng |
| Photo Try-On | Luồng ảnh và xác thực API đã có. Inference còn chờ triển khai và kiểm chứng trên môi trường GPU tương thích |
| Vận hành | Demo local. Website công khai, admin, database và quy trình xử lý đơn thật cần milestone tiếp theo |

Xem [tiến độ](docs/PROGRESS.md), [kiến trúc](docs/ARCHITECTURE.md), [giới hạn](docs/KNOWN_ISSUES.md) và [kế hoạch](docs/IMPLEMENTATION_PLAN.md). Thư mục references chứa ZIP nghiên cứu. Mã chạy của Atelier không phụ thuộc vào các ZIP. [Báo cáo tham chiếu](docs/REFERENCE_REVIEW.md)
