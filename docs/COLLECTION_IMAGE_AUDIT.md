# Audit ảnh Collection · 01/12/2026

Đã kiểm tra toàn bộ **27 SKU**, qua **5 trang** ở desktop 1440×900 và mobile 390×844. **12 SKU có ảnh hợp lệ; 15 SKU thiếu asset. Không có ảnh sẵn nào cần sửa thêm mapping/path/render trong lần này (0 ảnh sửa mới). Chưa giải quyết được 15 ảnh thiếu.**

Kiểm tra file trên đĩa, mở trực quan contact sheet và bốn JPEG riêng; kiểm tra URL thực từ DOM (currentSrc/src hoặc computed CSS background-image), HTTP status/content-type, decode, kích thước ảnh và phần tử. Contact sheet 1536×1024 dùng tám ô 384×512, background-size 400% 200%. JPEG riêng 1086×1448. Cả desktop/mobile có cùng 12 SKU render đạt và 15 mục báo ảnh đang cập nhật; không bỏ SKU khỏi catalog.

| SKU và tên | Đường dẫn ảnh hiện tại | File tồn tại | Nguyên nhân / kết quả |
| --- | --- | --- | --- |
| r01 — Auréole | `/images/collection.jpg` · ô 0 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| r02 — Éclat | `/images/collection.jpg` · ô 1 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| r03 — Luminé | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| r04 — Obsidienne | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| r05 — Rubis Passion | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| n01 — Lune | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| n02 — Étoile | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| n03 — Soleil | `/images/collection.jpg` · ô 2 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| n04 — Océan | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| n05 — Diamant | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| b01 — Sol | `/images/collection.jpg` · ô 3 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| b02 — Flux | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| b03 — Corail | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| b04 — Céleste | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| b05 — Forge | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| e01 — Perle | `/images/collection.jpg` · ô 4 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| e02 — Fleur | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| e03 — Prisme | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| e04 — Crescent | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| e05 — Iris | `image=null; imageIndex=null` | Không có ảnh cho SKU | Thiếu asset; phải cung cấp hoặc tạo ảnh đúng thiết kế |
| c01 — Linen Studio | `/images/collection.jpg` · ô 5 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c02 — Noir Evening | `/images/collection.jpg` · ô 6 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c03 — Everyday Tailor | `/images/collection.jpg` · ô 7 | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c04 — Crème Comfort | `/images/products/c04.jpg` | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c05 — Denim Classic | `/images/products/c05.jpg` | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c06 — Silk Elegance | `/images/products/c06.jpg` | Có | HTTP 200, decode/render đạt trên desktop và mobile |
| c07 — Casual Canvas | `/images/products/c07.jpg` | Có | HTTP 200, decode/render đạt trên desktop và mobile |

## Nguồn ảnh còn thiếu

Cần cung cấp hoặc tạo ảnh riêng cho: **r03, r04, r05, n01, n02, n04, n05, b02, b03, b04, b05, e02, e03, e04, e05**. Đề xuất lưu theo ID tại public/images/products/<id>.jpg rồi gán image của SKU tương ứng. Đây là đích đề xuất, chưa phải file tồn tại.

Đã rà danh sách ảnh repository gồm public, tests/fixtures, file ẩn/ignored ngoài dependencies và tài liệu asset. public chỉ có editorial.jpg, collection.jpg và bốn ảnh c04–c07; fixture là ảnh người phục vụ kiểm thử, favicon là logo. Các GLB dùng chung ở SKU khác chỉ là mẫu phòng thử, không chứng minh có ảnh đúng thiết kế. Không lấy ảnh của SKU khác, ảnh người, ảnh output VTON hoặc ảnh trong thư viện công cụ để lấp chỗ trống. references là đầu vào nghiên cứu, không phải catalog asset.

Mapping Soleil n03 → ô 2 đã có từ lần trước; audit này xác nhận giữ mapping đó. 15 mục thiếu có cả image và imageIndex bằng null; vì vậy UI chủ động hiển thị thông báo, không có URL bị 404 để sửa. Không thay đổi mã runtime, card, pagination, filter hoặc hành vi cuộn.

## Kiểm thử và thay đổi

- Node.js 22.23.5: npm test đạt 74/74.
- Chrome 158.0.8127.37: ATELIER_COLLECTION_AUDIT=outputs/collection-image-audit npm run test:browser đạt; ảnh tất cả trang desktop/mobile, hồi quy filter/pagination/cuộn đạt. Mobile là viewport mô phỏng, chưa phải thiết bị thật.
- Chứng cứ: outputs/collection-image-audit/desktop.json, mobile.json và files.json ghi từng SKU, trang, URL, status, dimensions, CSS crop và kết quả render/file.
- Thay đổi lần này: tests/browser-smoke.mjs thêm audit tùy chọn; docs/COLLECTION_IMAGE_AUDIT.md là báo cáo này. Giữ các sửa chưa commit có trước; không commit/push.
