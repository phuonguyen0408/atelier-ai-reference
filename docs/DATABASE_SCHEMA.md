# Thiết kế dữ liệu

M0 dùng catalog mẫu định nghĩa trong ES module và localStorage cho giỏ/phòng thử. Thiết kế dưới đây dành cho milestone bổ sung lưu trữ server. Chưa có migration.

| Nhóm | Thực thể và mối quan hệ |
| --- | --- |
| Catalog | Category có nhiều Product. Product có nhiều ProductVariant, ProductImage và ProductModel3D. ProductVariant có SKU duy nhất, giá VND dạng số nguyên, stock, size, màu và trạng thái bán. ProductModel3D liên kết TryOnCalibration theo phiên bản asset và loại anchor. |
| Danh tính | User có UserProfile tùy chọn. UserProfile chứa tùy chọn người dùng chủ động lưu. Favorite liên kết User và Product với cặp khóa duy nhất. |
| Mua sắm | Cart có nhiều CartItem trỏ ProductVariant, duy nhất theo cặp cart và variant. FittingRoom có nhiều FittingRoomItem trỏ Product hoặc ProductVariant. Outfit có nhiều OutfitItem theo variant có hàng. |
| Đơn | Order có nhiều OrderItem. Chép SKU, tên, giá đơn vị và số lượng đã xác thực tại thời điểm xác nhận. Đơn demo có trạng thái riêng. |
| Stylist | StylistConversation có nhiều StylistMessage khi người dùng đã chọn lưu. Mặc định xử lý tạm thời. Outfit lưu ID dùng đối chiếu catalog tại thời điểm hiển thị. |
| VTON và gallery | TryOnJob có owner, loại quần áo, trạng thái, thời hạn và private asset key. Snapshot có owner hoặc lưu local do người dùng chọn. Có luồng hết hạn và xóa riêng cho ảnh và kết quả. |

Giá và tồn kho được kiểm tra lại ở backend khi tạo đơn. Khi có tồn kho ghi được, cập nhật số lượng và tạo OrderItem trong cùng transaction. Mật khẩu, nếu tự quản lý danh tính ở milestone sau, nằm ngoài hồ sơ Stylist.
