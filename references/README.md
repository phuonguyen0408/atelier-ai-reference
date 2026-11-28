# Kho source tham chiếu — không phải dependency runtime

Tải hoặc giải nén các repository của bạn vào các thư mục bên dưới. Không cần tải tất cả; chọn theo chất lượng demo và giấy phép. Tên thư mục có thể thay đổi, cập nhật manifest tương ứng.

- photo/fashn-vton-1.5 — https://github.com/fashn-AI/fashn-vton-1.5
- jewelry/ring-tryon — https://github.com/AlexPaulMarley/ring-tryon
- jewelry/PD_Jewellers — https://github.com/Tharul-J/PD_Jewellers
- jewelry/VTO-try-on — https://github.com/dhritisxn/VTO-try-on
- jewelry/jewelleryAI — https://github.com/rkvelpsg-cyber/jewelleryAI
- clothing/softwear — https://github.com/TechAngelX/softwear
- clothing/virtual-try-on — https://github.com/Tmh3101/virtual-try-on
- rendering/diamond-shader-lab — https://github.com/ehsanwwe/diamond-shader-lab

Danh sách ứng viên từ cuộc trao đổi, không xác nhận chất lượng, giấy phép hoặc khả năng chạy của từng repo. WebAR.rocks không được chọn theo yêu cầu người dùng. Source chưa được tải kèm. Tạo thư mục hoặc giải nén ZIP bằng tay; có thể git clone URL vào đúng đường dẫn. Giữ nguyên LICENSE và notices.

Codex: đọc README, LICENSE, dependencies, entry points và luồng dữ liệu; chỉ đọc reference, không sửa, không cài package trực tiếp từ reference, không import runtime hoặc copy cả dự án. Ghi kết quả vào docs/REFERENCE_REVIEW.md. Phân biệt ý tưởng/thuật toán, mã nguồn, weights và assets; quyền sử dụng của chúng có thể khác nhau. Nếu không có giấy phép rõ ràng, không sao chép code/asset. Các thư viện nền tảng cài qua package manager chính thức được phép.

Nếu dùng weights FASHN có sẵn, triển khai kiến trúc và pipeline tương thích checkpoint trong services/vton; kiểm tra giấy phép weights và dependencies. Không tự nhận đã tái tạo model nếu mới có wrapper. Không cần train lại model nếu weights tương thích và được phép sử dụng.

Không tải source tham chiếu cho Gesture Engine hoặc Gemini Stylist. Chỉ các nhóm photo, jewelry, clothing, rendering được đưa vào kho này. Hai module độc lập dùng thư viện/tài liệu chính thức nếu cần.
