# AI Personal Stylist

UI có hội thoại nhiều lượt, ngân sách tự do hoặc trường riêng, màu, phong cách, size và số đo tùy chọn. Chỉ ba yêu cầu gần nhất được dùng làm ngữ cảnh. Nút Bắt đầu lại hủy request phía trình duyệt, xóa hội thoại và bộ phối đang xem. Dữ liệu hội thoại và số đo không ghi vào localStorage.

Stylist demo xếp hạng catalog theo từ khóa, ngữ cảnh và sở thích. Backend kiểm tra mỗi SKU có biến thể phù hợp còn hàng, giới hạn số món và ngân sách tổng. Giá sử dụng catalog, ghi trên outfit board và thanh toán demo. Người dùng có thể đưa từng món hoặc cả bộ vào giỏ/phòng thử.

Adapter Gemini gửi qua generateContent bằng opt-in boolean và cấu hình server. responseJsonSchema giới hạn ID theo catalog khả dụng. Backend vẫn hậu kiểm kiểu dữ liệu, ID, hàng còn, trùng và tổng giá. Lỗi mạng, không có quyền, quá quota và output hỏng có thông báo riêng. Trình duyệt dùng textContent cho hội thoại và escape lý do khi dựng thẻ. [API generateContent](https://ai.google.dev/api/generate-content) · [Structured output](https://ai.google.dev/gemini-api/docs/structured-output)

Model local đã chọn là gemini-flash-latest. npm run check:gemini gọi GET models để xác nhận quyền và khả năng generateContent khi có key server. Fixture xác minh opt-in và validation. Lượt gọi Gemini thật còn chờ khóa thay thế trong .env. [Alias model](https://ai.google.dev/gemini-api/docs/models#latest)
