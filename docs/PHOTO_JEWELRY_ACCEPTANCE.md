# Photo Jewelry độc lập · 01/12/2026

**Đã có luồng chức năng và ảnh dựng thực cho bốn nhóm; dừng nghiệm thu thủ công. Chưa đạt chất lượng chân thực tổng quát.** Dây chuyền còn cứng/hở đầu; vòng tay có ca depth bị chặn; tóc/vải chưa được phân đoạn. Không coi landmark hoặc PNG xuất được là PASS chất lượng.

## Phạm vi và file

Working directory `/Users/hathikimhang/Downloads/atelier-ai-reference`, branch main, HEAD `cd80bff4d4c40ed99b0b93d8bc14bb275d8a389d`. Đã đọc README/spec/progress/plan/reference review và code/diff liên quan. Giữ các sửa đổi có trước, không reset/clean/commit/push. Manifest trước tác vụ: `outputs/jewelry-photo/baseline.json`.

| File mới | Mục đích |
| --- | --- |
| `public/js/jewelry-photo.mjs` | Module chính: validate/decode, UI, điều phối IMAGE/GLB, hủy kết quả cũ, timing, PNG download và gallery |
| `public/js/jewelry-photo-geometry.mjs` | Bốn adapter hình học thuần, chọn tay/ngón, scale/basis, occlusion proxy, gate và danh sách SKU hiệu chỉnh |
| `public/js/jewelry-photo-runtime.mjs` | IMAGE task riêng, GLTFLoader/RoomEnvironment/shader gốc, cache GLB, render/composite/dispose |
| `tests/jewelry-photo.test.mjs` | Chín unit test mới cho geometry, scale, confidence, guard, cache/dispose và input |
| `tests/jewelry-photo-browser.mjs` | Chrome UI/EXIF, tracking/render thật, gallery/cache và lỗi model/WebGL |
| `tests/fixtures/jewelry/person.jpg`, `orientation6.jpg`, `README.md` | Ảnh nguồn tổng hợp, fixture EXIF và prompt/provenance |
| `docs/PHOTO_JEWELRY_ACCEPTANCE.md` | Báo cáo này |

File sửa: `public/index.html` thêm panel/form và ba nhãn tab; `public/js/app.mjs` setup/lifecycle ba tab; `public/style.css` thêm CSS canvas riêng; `tests/browser-smoke.mjs` nối test; README, PROGRESS, IMPLEMENTATION_PLAN, REFERENCE_REVIEW và TEST_REPORT ghi trạng thái.

Không sửa `photo.mjs`, `services/vton/`, Live renderer/tracking/placement, catalog, server, Stylist, cart/checkout hoặc gallery implementation trong tác vụ này. Các file đó có thể dirty từ trước. Module mới dùng chung catalog, product-art, gallery và gem-shader; không dùng FASHN hoặc task VIDEO của Live.

## Sản phẩm và kiến trúc

Hỗ trợ **r01 Auréole, r02 Éclat, b01 Sol, n01 Lune, e01 Perle**, tương ứng aureole/eclat/sol/lune/perle.glb gốc của Atelier. SKU khác cùng nhóm được liệt kê nhưng disable với nhãn Chưa hiệu chỉnh vì catalog dùng GLB placeholder chung cho thiết kế khác. Không đổi giá/tồn kho/catalog.

Luồng: file → decode EXIF → MediaPipe IMAGE → category adapter → GLB + depth proxy → WebGL trong suốt → canvas nguồn + overlay → PNG. Một sản phẩm mỗi lượt; adapter trả danh sách transform (bông tai có thể hai), renderer tách biệt để mở rộng nhiều món sau này. Không nhân bản Live Camera hoặc thêm backend.

- **Nhẫn:** 21 hand points, chọn tay theo phía ảnh và năm ngón. Neo trong MCP→PIP, scale theo khoảng ngón lân cận/độ dài đốt, basis từ trục ngón/bề ngang tay/z tương đối. Chọn mu/lòng tay để phân biệt phía mặt đá. Cylinder depth-only che phần phía sau. Chặn ngón gập/quá hướng vào lens. Không đo size thật hoặc semantic bề rộng da.
- **Vòng:** cần hand + pose wrist khớp gần nhau và elbow đủ confidence. Trục elbow→wrist, size từ palm width theo tỉ lệ cổ tay, cylinder depth-only. Không fallback đặt tùy ý khi không đủ hướng cẳng tay. Pose depth ở chân dung cắt thân có thể sai, dẫn tới reject.
- **Dây chuyền:** face + hai vai, vị trí từ cằm/vai, scale theo vai, yaw/roll theo shoulder line; ellipsoid proxy vùng cổ. Chặn xoay nhiều, yêu cầu xác nhận đường dây không bị tóc/áo che. Chưa deform lên thân; đầu dây còn nổi/hở và chain cứng, chưa đạt hình ảnh tự nhiên.
- **Bông tai:** Face kiểm tỉ lệ/góc đầu/vùng cạnh mặt; không coi contour 234/454 là dái tai. Người dùng chọn một/hai tai rồi đánh dấu dái tai nhìn thấy bằng click hoặc tọa độ %. Gate chặn điểm giữa má/quai hàm, ngoài ảnh, thiếu anchor hoặc tai phía khuất khi xoay. Chưa tự nhận tóc che tai; không chọn tai bị tóc che.

Hand/Face thực trả `visibility:0` mặc định, không là confidence có nghĩa như Pose. Đã sửa adapter chỉ áp per-point confidence cho Pose và thêm test riêng; không hạ gate cẳng tay để ảnh giơ tay qua. Three.js giữ material GLB và dùng studio PMREM/RoomEnvironment cùng shader zirconia gốc. Chưa có bóng tiếp xúc, body mesh, photometric lighting hoặc semantic hair/cloth occlusion.

## Ảnh, riêng tư và tài nguyên

JPG/PNG/WebP ≤5 MB, kiểm MIME/signature trước decode. `createImageBitmap(imageOrientation:from-image)`, cạnh 64–4096 px, tối đa 12 MP; vượt giới hạn trả lỗi, không crop/kéo giãn. Giữ kích thước/tỉ lệ sau EXIF, không mirror tự động. Click theo intrinsic canvas; marker tai chỉ ở preview, không xuất PNG.

Không bật webcam, upload ảnh/landmark hoặc lưu server. Model/library tải theo nhu cầu. Bitmap, URL và GPU/task resources được đóng/thu hồi; cache GLB và landmark theo phiên, đóng khi rời tab/route. Gallery chỉ ghi IndexedDB khi bấm Lưu; giữ giới hạn 12 ảnh và báo lỗi/full. PNG gồm nguồn+overlay, không có UI. Không tự xóa trang sức có sẵn trong nguồn.

## Kiểm thử

Môi trường: macOS arm64/M5, Node 22.23.5, Chrome 158.0.8127.37, Three.js **0.170.0**, Tasks Vision **0.10.21**, CPU delegate IMAGE. Hand/Face float16 task v1, Pose Lite float16 v1 từ Google như Live. Không thêm npm dependency. Python 3.11.14/Pillow 11.3.0 chỉ làm fixture/crop.

- **Node 74 pass/0 fail**: 65 cũ + 9 mới. Geometry test dùng landmark tổng hợp, không là tracking thực.
- **Chrome desktop/mobile-width PASS**: ba tab, filter/SKU/controls, preview, signature lỗi, aspect, EXIF 6 và không mirror. Mobile-width là emulation 390×844, không là điện thoại thật.
- **IMAGE + GLB thực PASS chức năng**: detect/render, PNG download, gallery/save/delete, đổi sản phẩm xóa kết quả cũ, không webcam. Test lặp xác nhận cả GLB và landmark cache. Jewelry model download bị chặn/WebGL unavailable báo lỗi đúng.
- **Hồi quy clothing/browser PASS**: áo riêng, quần riêng, outfit, đầm, chuyển lựa chọn, validation/crop/upload/gallery. Commerce, Stylist, checkout, camera denied và Live 3D fixture/capture/save/stop/model failure/WebGL failure đều qua.
- **Python clothing: 45 pass/2 integration skip**, 4,98 s, một warning Starlette/AnyIO. Không chạy FASHN GPU mới hoặc nhận PASS chức năng là chất lượng clothing đã đạt; hạn chế Outfit/one-piece trước đó giữ nguyên.
- Không có webcam vật lý, mobile thật hoặc bộ ảnh cá nhân mới.

## Ảnh đã mở và kết luận thị giác

ImageGen chỉ tạo **đầu vào không trang sức**; mọi PNG sau thử là module MediaPipe/Three.js thực. [Nguồn/prompt/annotation](../tests/fixtures/jewelry/README.md). Portrait giơ tay dùng `tests/fixtures/jewelry/person.jpg`; tay buông dùng fixture VTON gốc.

| Ca | Quan sát ở PNG và crop 100% | Kết luận |
| --- | --- | --- |
| Auréole áp út, lòng tay | Đúng vùng gốc ngón, phần sau khuất theo cylinder, viền còn kiểu render | Dựng demo được; chưa nghiệm thu độ khít/chân thực |
| Éclat ngón trỏ, lòng tay | Có ảnh, mặt đá hướng về mu theo lựa chọn | Chưa đánh giá đá trên ảnh mu tay thật |
| Sol giơ tay | Pose depth quá lớn, hướng không đủ tin cậy | **REJECTED**, không xuất ảnh thay thế |
| Sol tay buông | Đúng vùng cổ tay, nhưng cung vòng còn cảm giác hở và depth xấp xỉ | Demo, chưa đạt occlusion/realism tổng quát |
| Lune chính diện | Đúng vùng cổ/ngực nhưng chain cứng, đầu dây nổi/hở | **PARTIAL, chưa đạt tự nhiên** |
| Perle hai tai rõ | Gắn theo dái tai đã xác nhận, không tự kéo về giữa má | Demo, size/anchor cần người dùng kiểm; chưa hair occlusion |

[Nhẫn](../outputs/jewelry-photo/actual/ring.png) · [Ngón trỏ](../outputs/jewelry-photo/actual/ring-index.png) · [Vòng](../outputs/jewelry-photo/actual/bracelet-arms-down.png) · [Dây chuyền](../outputs/jewelry-photo/actual/necklace.png) · [Bông tai](../outputs/jewelry-photo/actual/earrings.png).

So sánh nguồn/kết quả pixel gốc: [nhẫn](../outputs/jewelry-photo/actual/ring-100pct.png), [vòng](../outputs/jewelry-photo/actual/bracelet-arms-down-100pct.png), [dây chuyền](../outputs/jewelry-photo/actual/necklace-100pct.png), [bông tai](../outputs/jewelry-photo/actual/earrings-100pct.png). [JSON landmark/transform/timing](../outputs/jewelry-photo/actual/results.json), [log browser](../outputs/jewelry-photo/browser-final.log), [UI desktop](../outputs/jewelry-photo/jewelry-desktop.png), [UI mobile-width](../outputs/jewelry-photo/jewelry-mobile.png). Outputs lưu local/gitignore, không publish.

Ma trận unit đã kiểm năm ngón, tay chọn, bề rộng ngón/cổ tay, scale, xoay 0/45/90°, mu/lòng tay, vai rộng/hẹp, xoay đầu trái/phải và thiếu anchor/confidence. **Chưa có ảnh tracking thực đầy đủ** cho ngón/cổ tay mảnh/dày, đủ năm ngón, nhiều khoảng cách, mu tay, cổ tay 45–90°, portrait quay nhẹ/trái/phải, một tai rõ, tóc che cổ/tai và nhiều độ rộng vai. Không đánh dấu các ô này PASS bằng unit test. Ca tóc/vải che cần module segmentation phù hợp riêng.

## Hiệu năng thực

Đơn vị **ms**, lần Chrome/M5 cuối. Tải model có thể dùng HTTP cache, không là cold-network benchmark. Số 0 là cache hoặc dưới độ phân giải đo, không phải bỏ giai đoạn.

| Ca | Decode | Tải MediaPipe | Detect | Geometry | Khởi tạo 3D | GLB | Render | Export | Tổng process |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Auréole đầu phiên | 4,1 | 6755,0 | 98,9 | 0 | 228,4 | 3,3 | 37,5 | 25,6 | 7148,9 |
| Éclat, landmark cache | đã decode | 0 | 0 | 0 | 0 | 1,7 | 14,5 | 27,5 | 43,7 |
| Auréole lặp, cả hai cache | đã decode | 0 | 0 | 0,1 | 0 | 0,1 | 12,2 | 24,1 | 36,5 |
| Sol tay buông, Pose đã load | 3,2 | 0 | 126,4 | 0 | 0 | 2,1 | 14,3 | 21,5 | 164,3 |
| Lune, load Face | đã decode | 1646,6 | 128,4 | 0 | 0 | 1,5 | 14,8 | 25,6 | 1816,9 |
| Perle, Face đã load | đã decode | 0 | 42,2 | 0,1 | 0 | 1,4 | 10 | 24,8 | 78,5 |

Tổng process sau decode đến PNG; Auréole đầu phiên cộng decode ≈ **7,153 s**. Warm Auréole ≈ **0,037 s**, không cộng lại decode cũ để suy ra wall-time. UI hiển thị tổng pipeline gồm decode source + bitmap copy an toàn cho cancellation. Một phiên trước đầu tiên khoảng 1,7–1,9 s; tải mạng biến thiên lớn. Mục tiêu 10 s không là cam kết. Ca reject chưa có breakdown đầy đủ, không gán thời gian thành công cho ca đó.

## Chạy local và dừng nghiệm thu

```bash
cd /Users/hathikimhang/Downloads/atelier-ai-reference
npm run dev
# http://localhost:3000 → Phòng thử đồ → Ảnh · Trang sức
```

Nếu 3000 đang chạy, refresh, không mở bản trùng. Trang sức không cần Python/API key/quyền camera; lần đầu cần Internet. Chọn ảnh, sản phẩm và tùy chọn tay/ngón hoặc đánh dấu tai/xác nhận cổ không che, rồi Thử trang sức. Kiểm nguồn/kết quả trước khi chủ động tải PNG/lưu gallery.

```bash
npm test
npm run test:browser
mkdir -p outputs/jewelry-photo
ATELIER_CHECK_JEWELRY=1 ATELIER_CHECK_3D=1 \
  ATELIER_QA_SCREENSHOTS=outputs/jewelry-photo npm run test:browser
.venv/bin/python -m pytest services/vton -q
```

Clothing inference thật: terminal thứ hai `npm run dev:vton` nếu 8001 chưa chạy. Không đổi Gemini/checkpoint. Ưu tiên sau nghiệm thu: necklace deform/anchor trên neck/chest, wrist depth đáng tin, true-SKU meshes, hair/cloth segmentation có license phù hợp. Không tự tải thêm checkpoint/train/provider. Dừng ở demo này, không tuyên bố đã giải quyết occlusion chỉ bằng landmark.
