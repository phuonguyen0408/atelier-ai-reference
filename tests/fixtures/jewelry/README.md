# Fixture Photo Jewelry

`person.jpg`: đầu vào tổng hợp không trang sức, người trưởng thành, 1024×1536. ImageGen tích hợp tạo PNG, chuyển JPEG quality 94 bằng Pillow 11.3.0. Tool không trả phiên bản model. PNG nguồn giữ tại `/Users/hathikimhang/.codex/generated_images/01a22d02-3f28-7021-9fe9-10a6420e5683/exec-0058dcd2-2354-402b-baf5-2ba5e4e1e211.png`. Đã mở nguồn: ảnh thực tế đưa lòng bàn tay ra trước nên test dùng surface=palm. Không dùng ImageGen để tạo ảnh kết quả try-on.

Prompt:

> Use case: photorealistic-natural. Asset type: input test photograph for a jewelry fitting program, NOT a virtual try-on output. Create one photorealistic vertical 2:3 studio photograph, adult Vietnamese woman age 30, waist-up portrait facing camera, hair tightly tied back with both whole ears and earlobes fully exposed. No earrings, no necklace, no rings, no bracelets, no accessories at all. Wearing a simple dark navy sleeveless scoop-neck top with bare neck and collarbones. Her right forearm is raised beside her right shoulder on the left of the image, elbow fully visible near waist, wrist straight and entire back of hand facing the camera, all five anatomically correct fingers straight relaxed slightly separated, not covering face or neck. Other arm hangs relaxed at her side. Both shoulders fully in frame with space around raised fingers and visible elbow. Neutral pale grey studio backdrop, sharp natural skin texture including hand, soft diffuse lighting, no text, no collage, no watermark. Medium portrait lens, no wide-angle distortion. This is a synthetic source fixture for landmark detection, do not add any jewelry.

Dái tai annotation sau khi xem ảnh: trái ảnh (.385,.299), phải ảnh (.695,.299). Không dùng tọa độ fixture này cho ảnh khác. UI yêu cầu người dùng đánh dấu tai nhìn thấy.

`orientation6.jpg`: tự tạo bằng Pillow, nền đen 80×120, vuông đỏ ở x/y 0–19, EXIF Orientation=6, JPEG quality 95. Browser phải decode thành 120×80, đỏ ở góc trên phải. Không phải ảnh người.

Fixture tay buông dùng lại `../vton/person.jpg`, nguồn tổng hợp ghi trong docs/ASSET_GUIDE.md. Không thêm ảnh cá nhân hoặc asset bên thứ ba.
