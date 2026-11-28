# Tài sản Atelier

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
