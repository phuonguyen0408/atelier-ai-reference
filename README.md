# Atelier AI

Atelier AI là demo mua sắm bằng tiếng Việt cho trang sức và thời trang. Khám phá sản phẩm, chọn biến thể, phối đồ với Stylist, đưa vào phòng thử và tạo đơn mô phỏng. Ảnh, giá, tồn kho và GLB đều là dữ liệu demo.

## Chạy local

Yêu cầu Node.js 22+. Từ thư mục dự án, chạy:

~~~bash
npm run dev:all
~~~

Lệnh trên chạy web và Photo VTON cùng lúc; nhấn Ctrl+C để dừng. Cần môi trường `.venv` Photo VTON đã cài. Để chạy riêng, dùng `npm run dev` (web) hoặc `npm run dev:vton` (VTON). Nếu cổng 3000/8001 đã có dịch vụ chạy, script sẽ báo xung đột và không dừng tiến trình đó. Mở [Atelier AI](http://localhost:3000/). Cửa hàng, Stylist demo, giỏ và checkout không cần npm dependencies. Camera 3D tải MediaPipe và Three.js khi người dùng bật lớp 3D. API web mặc định chỉ nghe trên loopback.

## Cấu hình Stylist

Tạo tệp .env trong thư mục gốc từ .env.example nếu tệp chưa có. Đặt GEMINI_MODEL=gemini-flash-latest và lưu khóa vào GEMINI_API_KEY trong .env của server. Khởi động lại tiến trình web sau khi cấu hình. Khóa tải vào Node và được bỏ qua bởi Git. [Google AI Studio](https://aistudio.google.com/api-keys) · [Alias model](https://ai.google.dev/gemini-api/docs/models#latest)

~~~powershell
npm run check:gemini
~~~

Lệnh kiểm tra metadata model và quyền truy cập mà không gửi nội dung Stylist. Trong giao diện, Gemini chỉ xử lý yêu cầu khi người dùng chọn đồng ý gửi dữ liệu. Thiếu cấu hình hoặc đồng ý thì dùng Stylist demo. Hội thoại nằm trong bộ nhớ trang cho đến khi bắt đầu lại hoặc rời trang.

## Phòng thử

- **Ảnh · Trang sức.** Module local độc lập, không bật camera/không gọi FASHN. Hỗ trợ r01/r02/b01/n01/e01 bằng GLB; chọn tay/ngón, bông tai cần đánh dấu dái tai nhìn thấy. Có PNG, gallery và thời gian. **Chưa nghiệm thu chân thực**: dây chuyền còn cứng/hở, cổ tay có góc bị chặn, chưa phân đoạn tóc/vải. [Cách chạy/ảnh/kiểm thử](docs/PHOTO_JEWELRY_ACCEPTANCE.md).

- **Camera realtime.** Chọn camera trước hoặc sau, bật camera, rồi bật lớp 3D. Có mẫu GLB cho nhẫn, vòng tay, dây chuyền, bông tai và áo Linen Studio. Công tắc phối nhiều món hiển thị tối đa một sản phẩm mỗi nhóm. Có Smart Mirror, cử chỉ tùy chọn và chụp ảnh composite.
- **Lưu ảnh.** Ảnh chụp xem trước nằm trong trang. Lưu vào thư viện là thao tác riêng và ghi vào IndexedDB trên thiết bị. Có nút tải xuống và xóa.
- **Photo Try-On.** Một ảnh người, ba dropdown áo/quần/đầm với tùy chọn Không chọn. Có thể thử riêng áo, riêng quần, áo+quần hoặc chỉ đầm; đầm loại trừ áo/quần. Mỗi món lấy ảnh catalog hoặc upload thay thế và có preview. Một nút Thử trang phục, một ảnh cuối để so sánh/tải/lưu thư viện. Chạy cùng web bằng `npm run dev:all`. Pipeline dùng mask theo pose để bảo toàn vùng còn lại; chất lượng vẫn thử nghiệm, chưa đảm bảo cho tóc dài/váy/đồ rộng/pose khó. [Cách chạy](services/vton/README.md) · [Nghiệm thu riêng chức năng, hình ảnh và thời gian](docs/PHOTO_OUTFIT_ACCEPTANCE.md)

## Kiểm thử

Sửa đường rò pixel vải gốc: mask nguồn opaque, sampling binary và feather cuối. [Kết quả mới](docs/CLOTHING_REPLACEMENT_FIX.md): đầm fixture đúng dạng, quần hai ống; **áo/outfit vẫn chưa đạt ảnh do model sinh cạp/dải vải trong raw**. Hai trial blank RGB gây sai trang phục đã bị loại. Chưa có đúng bộ ảnh trắng/garden để nghiệm thu.

Điều tra mảng vải trắng khi thử one-piece: [báo cáo](docs/ONE_PIECE_LEAKAGE_INVESTIGATION.md). Chưa có đúng bộ ảnh người mặc trắng trong vườn để xác nhận/sửa nguyên nhân; không coi đối chiếu fixture cũ là nghiệm thu ca này.

Nghiệm thu áo/quần/đầm và giới hạn chất lượng: [báo cáo hiện tại](docs/PHOTO_CATEGORIES_ACCEPTANCE.md). Điều tra phân vùng Outfit cùng tông trước đó: [báo cáo sửa lỗi](docs/OUTFIT_REGION_FIX.md). Kết quả chức năng và chất lượng hình ảnh được đánh giá riêng; ảnh trả về không tự được tính là đạt.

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
| Photo Jewelry | Bốn adapter IMAGE riêng, năm GLB demo; UI/MediaPipe/WebGL/export/gallery đã chạy thực. Chưa đạt chất lượng tổng quát, dừng nghiệm thu thủ công |
| Commerce | Danh mục năm nhóm, tìm kiếm, bộ lọc, sắp xếp, phân trang, chi tiết, yêu thích, tồn kho mẫu theo biến thể và checkout tính giá ở server |
| Stylist | Nhiều lượt, tổng giá, đưa cả bộ phối vào giỏ hoặc phòng thử. Adapter Gemini đã được kiểm thử bằng fixture |
| Camera 3D | Sáu GLB gốc, shader đá, phối nhiều món, Smart Mirror, thư viện local. WebGL đã chạy với landmark tổng hợp |
| Gesture | Tính tư thế tay từ landmark và điều khiển qua giữ, nhả, cooldown, vuốt, con trỏ, chụm, chụp và tạm dừng |
| Photo Try-On | Áo/quần hoặc đầm độc lập (một lượt one-pieces), preview/upload riêng, một PNG cuối; chức năng đã qua kiểm thử. **Chưa đạt nghiệm thu ảnh Outfit**: còn dải vải ở eo trong cả hai thứ tự. Một món khoảng 160 giây, hai món khoảng 310 giây trên fixture M5; xem báo cáo ảnh/giới hạn riêng |
| Vận hành | Demo local. Website công khai, admin, database và quy trình xử lý đơn thật cần milestone tiếp theo |

Xem [tiến độ](docs/PROGRESS.md), [kiến trúc](docs/ARCHITECTURE.md), [giới hạn](docs/KNOWN_ISSUES.md) và [kế hoạch](docs/IMPLEMENTATION_PLAN.md). Thư mục references chứa ZIP nghiên cứu. Mã chạy của Atelier không phụ thuộc vào các ZIP. [Báo cáo tham chiếu](docs/REFERENCE_REVIEW.md)
