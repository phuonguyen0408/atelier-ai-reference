# Tài sản Atelier

## Favicon · 01/12/2026

`public/favicon.svg`: vector gốc tự vẽ, chữ A dạng path trong vòng nhẫn vàng champagne trên nền espresso bo góc; 64×64, không phụ thuộc font hoặc asset bên thứ ba. Gắn ở storefront và admin. SVG giữ nét khi thu nhỏ; chưa có bản apple-touch-icon hoặc kiểm thử Safari/device thật.

## Fixture Photo outfit · 30/11/2026

`tests/fixtures/vton/person.jpg`: người trưởng thành tổng hợp đứng chính diện, T-shirt đỏ và jeans xanh, tóc búi, không phải ảnh cá nhân. Tạo bằng ImageGen tích hợp; PNG nguồn `exec-16a9afa6-40b5-437e-b8c8-af3f3202d0b3.png`, chuyển JPEG quality 94 bằng Pillow, giữ nguồn không sửa. Tool không cung cấp version model. Prompt: adult Vietnamese woman age 28, full body, arms relaxed away from torso, legs separated, tied hair, burgundy crewneck T-shirt tucked into medium blue jeans, white sneakers, pale gray seamless background, no props/text. Chỉ dùng kiểm thử; không là ảnh sản phẩm hoặc kết quả VTON.

## Bổ sung ảnh quần áo · 29/11/2026

Sửa ánh xạ ảnh theo ID thay vì vị trí trong catalog 27 món. Contact sheet cũ có đúng tám ô: r01=0, r02=1, n01=2, b01=3, e01=4, c01=5, c02=6, c03=7. Các trang sức chưa có ảnh riêng hiển thị thông báo đang cập nhật, không dùng ảnh của sản phẩm khác.

| File | Món minh họa | Nguồn |
| --- | --- | --- |
| `public/images/products/c04.jpg` | Crème Comfort, T-shirt cotton kem | ImageGen tích hợp, output `exec-7994bf9a-76c2-41f3-9300-1132df0ffe96.png` |
| `public/images/products/c05.jpg` | Denim Classic, jeans indigo | ImageGen tích hợp, output `exec-057a4566-cc30-46c9-a467-f053abf24da2.png` |
| `public/images/products/c06.jpg` | Silk Elegance, blouse lụa taupe | ImageGen tích hợp, output `exec-2306ec99-ac92-4308-be80-6e86a3c28ace.png` |
| `public/images/products/c07.jpg` | Casual Canvas, shorts khaki | ImageGen tích hợp, output `exec-e6d53534-549b-466f-8b19-07fd34509a79.png` |

Ảnh mới tạo riêng từng món, đã mở kiểm tra, 1086×1448 px. Nguồn PNG giữ nguyên dưới thư mục generated_images của Codex; bản JPEG chất lượng 90 được lưu trong dự án bằng Pillow 11.3.0. Tool không trả phiên bản model cụ thể. Không tải asset bên thứ ba. Chỉ là ảnh minh họa sinh bằng AI, không phải ảnh SKU thật hoặc kết quả VTON.

Prompt chung: photorealistic ecommerce product photograph, portrait 3:4; one garment laid flat, unfolded, front facing, entirely visible, centered on plain pale warm ivory background; soft diffuse studio light; no person, mannequin, hanger, accessories, text, logos or watermark. Mô tả riêng lần lượt là cream cotton crewneck T-shirt; dark indigo slim jeans; warm taupe long-sleeve silk blouse; khaki beige canvas shorts.

`public/js/product-art.mjs` dùng chung descriptor ảnh cho storefront và photo form. Ảnh riêng dùng toàn ảnh; contact sheet dùng crop đúng ô. Chưa kiểm chứng inference thực cho bốn ảnh mới.

| Tài sản | Đường dẫn và nguồn |
| --- | --- |
| Ảnh editorial | public/images/editorial.jpg. Tạo bằng ImageGen tích hợp, mã hóa JPEG chất lượng 88 |
| Catalog tám hình | public/images/collection.jpg. Tạo bằng ImageGen tích hợp, crop từng ô 3:4 tại CSS |
| Trang sức | public/models/aureole.glb, eclat.glb, lune.glb, perle.glb và sol.glb. Hình học và vật liệu procedural do Atelier tạo |
| Quần áo | public/models/linen-studio.glb. Hình học gốc có skin cho torso và bốn khớp tay |
| Model và runtime tracking | SDK MediaPipe Tasks Vision 0.10.21, model Hand, Face và Pose Lite từ Google. Browser tải khi có nhu cầu, không đóng gói lại |
| Renderer | Three.js 0.170.0 và addons từ jsDelivr. RoomEnvironment tạo ánh sáng studio, shader của Atelier dùng cho đá zirconia của Éclat |

Sinh lại GLB bằng python scripts/generate-jewelry.py với Python 3.12.2. Mọi asset catalog mang tính minh họa. Các source nghiên cứu giữ nguyên trong references.

## Prompt ảnh

> Use case: photorealistic-natural. A luxury Vietnamese independent fashion studio homepage hero photograph, landscape 3:2. Extremely art directed warm outdoor daylight, stone Paris-meets-Saigon studio walls, close editorial cropped view of adult Vietnamese woman with a minimalist folded black halter top, clean gold ring and small teardrop earrings, one hand resting lightly by her neck, face in side profile turned toward window. Composition balanced with subject in middle right, clean sand limestone background, confident understated tone. Warm subtle grain and real human skin texture. Palette dark espresso, ivory, pale gold. Gallery quality fashion magazine photograph. Edge-to-edge full frame, no text, logos, collage or graphics.

> Use case: product-mockup. Create a 4 columns by 2 rows contact sheet of eight individually photographed ecommerce products. Edge-to-edge equal rectangular cells, division by background only, precisely equal cell size, no borders, no text, branding or props outside cell. Canvas 3:2 landscape. Each product occupies the central 55% of its cell with generous space around. Warm neutral studio backgrounds, soft clean shadows, luxury brand still life. Order left to right top row: thin plain yellow gold ring band, silver ring with single bright solitaire stone, delicate yellow gold necklace with small round sun disc centered, rigid slim yellow gold oval bracelet. Bottom row: matched pair of silver teardrop earrings, folded ivory linen button-down shirt, elegant long black sleeveless evening dress hanging straight, folded taupe wide leg tailored trousers. Crisp materials, restrained tonal palette. Exactly 4x2 grid, every object fully within its cell.

## Tài sản bổ sung

Với GLB sản phẩm thật, lưu SKU, đơn vị, trục, anchor và quy mô hiệu chỉnh. Với áo cần rig/rest pose, bone mapping và vật liệu. Với ảnh, texture, HDR và weights, lưu nguồn, revision, giấy phép, quyền phân phối và ghi công theo từng tài sản. [Review nguồn và license](REFERENCE_REVIEW.md)
