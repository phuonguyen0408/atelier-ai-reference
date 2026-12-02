# Photo Try-On áo, quần và đầm — nghiệm thu 30/11/2026

## Phạm vi và nguyên nhân đã xác minh

Làm trên code local, bao gồm các thay đổi chưa commit. Snapshot trước tác vụ: đường dẫn trong `/tmp/atelier-dress-baseline-path`, 54 file được sao lưu cùng SHA256 và patch. Không reset/commit/push; không thay source Camera, Stylist, catalog, cart hoặc checkout.

1. **Bắt chọn cả áo/quần:** không tái hiện trên snapshot local: hai select không có `required`, Node/FastAPI đã cho phép một món. Browser hiện kiểm tra gửi riêng từng slot, cả hai và không chọn. Không kết luận lỗi do cache hoặc do người dùng khi chưa có bằng chứng.
2. **Thiếu đầm:** xác nhận filter frontend chỉ có `tops/bottoms`; schema mới cũng chưa có slot dress. `c02` thực tế là `one-pieces` trong catalog. Đã thêm dropdown theo metadata và luồng đầm độc lập, không hardcode c02 trong bộ lọc. Chỉ test dùng ID này để kiểm tra sản phẩm cụ thể.
3. **Quần thành váy:** không tái hiện trên các fixture đã có. Ảnh gửi thực sự là c03, crop đúng; nhãn model `bottoms=2`, không phải `one-pieces=3`. Lượt riêng hiện tại có hai ống, byte-identical với lượt riêng trước. Các ảnh phối cũng có hai ống nhưng bị lỗi eo. Chưa có file người/kết quả gốc bị biến thành váy của người dùng để xác nhận nguyên nhân trên ca đó; đã hỏi đường dẫn local, không tự lấy hoặc lưu ảnh cá nhân.
4. **Vải gốc/viền ở hông/eo:** trên outfit fixture đã quan sát dải đỏ, dải jeans xanh và viền xám. Pixel mask món đầu không bị lượt sau ghi đè; dải cạp thừa có thể đã được model sinh ngay trong mask áo ở lượt đầu. Đổi thứ tự không giải quyết được tính nhất quán hình học ở eo. Đối với đầm mới, xác nhận riêng **495 pixel jeans cũ nằm ngoài mask**: 469 tại gấu, 26 tại hông. Mask cũ dừng ở cổ chân và hẹp hơn biên quần cũ; đã mở vùng edit theo hình học hông/gót và bảo vệ giày riêng. Không cắt đôi ảnh hoặc tô màu che lỗi.

Phân tích màu chẩn đoán trên outfit cùng tông: 19.647 pixel tối trung tính trong ROI hông, chỉ 3 pixel trùng nguyên nguồn, 0 pixel đó nằm ngoài mask. Vì vậy không thể gọi toàn bộ viền xám là ảnh gốc bị composite bỏ sót; model cũng có thể tái tạo màu cũ trong vùng được sửa. Nhãn màu này chỉ là chẩn đoán fixture, không là semantic ground truth của ảnh người bất kỳ.

## Request thực và preprocessing

Browser audit gọi form thật → Node thật → upstream kiểm thử, cố ý trả `AUDIT_CAPTURED`, không trả ảnh giả. Lưu request/JPEG tại `outputs/photo-categories/request/`. Các ảnh GPU đọc lại chính byte đã audit:

| Sản phẩm | Nguồn | Crop x,y,w,h | Kích thước gửi | Nhãn model |
| --- | --- | --- | --- | --- |
| Silk Elegance c06 | products/c06.jpg | 0,0,1086,1448 | 1086×1448 | tops=1 |
| Everyday Tailor c03 | collection.jpg 1536×1024 | 1152,512,384,512 | 384×512 | bottoms=2 |
| Noir Evening c02 | collection.jpg 1536×1024 | 768,512,384,512 | 384×512 | one-pieces=3 |

SHA256 garment JPEG lần lượt `c7ee84aa8ab3b7c60c4070766b299236f6f2336ce704a1329d8322d50b85d4d4`, `b355856e2e2be163c830cace26475d39ce78e59fa78513b31f161d2b53f2cfd8`, `e6c7d6e163865f15305c5e40d2dbe84b3c91616988269ddb861d24bc9e51b448`. Đã mở ảnh c02/c03/c06; không thấy crop nhầm/váy nằm trong ảnh quần. Có nền catalog quanh món đồ, không cắt lại tùy tiện khi chưa có bằng chứng đó là nguyên nhân.

Person decode EXIF/RGB, cạnh tối đa 864; letterbox conditioning 576×864 giữ tỉ lệ. Trace xuất tensor ảnh/pose/mask thực tế, category và label. DWPose hips/knees/ankles trên fixture: hông (333,385)/(237,388), gối (330,590)/(233,590), cổ chân (328,775)/(233,777). Không phát hiện đảo chân hoặc category trên ca đã kiểm. Raster pose hiện là triển khai xấp xỉ của Atelier; không tuyên bố chất lượng ngang upstream chỉ vì checkpoint strict-load đúng.

## Logic mới và validation

Ba dropdown mặc định Không chọn. Chọn dress xóa hai separates và upload thay thế của chúng. Chọn top/bottom xóa dress, giữ separate còn lại. Một ảnh người, một submit, một ảnh cuối và gallery/download chung. Không đổi Live Camera/Stylist/commerce.

Giữ endpoint `/api/vton`. Node nhận `person,consent:true` và một trong: `top`, `bottom`, cả hai, hoặc `dress`; mỗi slot `{productId,garment}`. Server đối chiếu category chính xác với catalog; reject empty/mixed dress+separates và ảnh sai. Python `/try-on` nhận slot chỉ có `{garment}`, không tin category từ client. Legacy one-pieces cũng dùng pipeline đầm mới có bảo vệ vùng, không còn chạy sinh toàn ảnh không mask.

Đầm: một `generate_dress`, mask trang phục toàn thân riêng, một lượt `one-pieces`; không gọi `clothing_regions` để chia top/bottom. Mặt, tay và giày được bảo vệ. Mask mới phủ toàn bộ nhãn jeans của fixture (0 pixel jeans nằm ngoài mask; 61 pixel biên có feather <255, còn lại full alpha). Kiểm tra này không là cam kết mọi váy/tóc/đồ rộng đều được phân đoạn chính xác.

Quần: kiểm tra khoảng nền giữa hai cẳng chân dựa vào hai đường gối–cổ chân và nền hai mép ảnh. Cần ≥60% corridor có bằng chứng nền và tương phản chân/nền đủ; sau sinh cần giữ ≥90% khoảng nền đã xác nhận. Sai/không đủ bằng chứng trả `TROUSER_GAP_UNCERTAIN` hoặc `TROUSER_STRUCTURE_UNCONFIRMED`, không trả ảnh như thành công. Các ngưỡng được giữ cố định, không hạ để cho test qua. Không so sánh màu áo với màu quần, không chỉnh pixel để tạo khe chân giả.

**Giới hạn gate:** đây là kiểm tra hình học/bằng chứng nền, chưa phải semantic pants-vs-skirt classifier. Chân khép, nền phức tạp hoặc chân/nền khó phân biệt có thể bị từ chối; không bảo đảm loại bỏ mọi sai SKU/form/chi tiết hoặc vải thừa ở eo. Fixture nối kín khoảng chân được chặn; các ảnh jeans/taupe/cùng tông cũ kiểm lại đều giữ 100% khoảng đã xác nhận (2309/2644 pixel). Không coi gate qua là PASS thị giác.

Giữ validation finite output, input, diện tích/overlap mask và bảo toàn vùng. Thêm so sánh pixel nguồn/kết quả để không trả ảnh gốc được encode lại thành PNG như ảnh sinh thành công. Debug chỉ ghi khi CLI chỉ định output/callback; API thường không tự lưu ảnh người.

## Kiểm thử chức năng

`npm test`: 65 pass. Python: 45 pass, 2 integration skip theo env; một warning Starlette/AnyIO. Browser Chrome 158.0.8127.37: desktop/mobile-width, ba dropdown/category, c02 hiện diện, slot riêng/cả hai/none, chuyển đầm↔separates, giữ món rời còn lại, ảnh catalog/upload, gallery/download và hồi quy commerce/Stylist/camera denied. Fixture browser/API không chứng minh chất lượng model. Không kiểm webcam hoặc mobile vật lý mới.

## Kết quả từng ca — chức năng khác với chất lượng ảnh

| Ca | Chức năng/UI/API | Bằng chứng model và hình ảnh |
| --- | --- | --- |
| 1. Chỉ Silk Elegance | PASS, không bắt chọn quần | GPU trước: 166,786 s, FAIL ảnh do cạp thừa trong vùng áo; không chạy lại chỉ để nhận cùng ảnh lỗi |
| 2. Chỉ Everyday Tailor | PASS, không bắt chọn áo | GPU mới 160,232 s, hai ống rõ; SHA trùng ảnh trước, áo gốc giữ. PARTIAL do viền mảnh eo |
| 3. Áo + quần | PASS, một ảnh cuối | GPU mới áo→quần 313,671 s: FAIL dải cạp xanh. Quần→áo trước 325,240 s: FAIL dải đỏ; đổi thứ tự không giải quyết |
| 4. Chỉ Noir Evening | PASS, một lượt one-pieces | Lượt đầu 156,714 s FAIL sót jeans. Sau sửa 153,042 s: ĐẠT trên fixture tổng hợp đã mở; 0 pixel jeans gốc còn nguyên, không còn gấu jeans lộ. Chưa nghiệm thu ảnh thật |
| 5. Không chọn | PASS, chặn submit trước request; backend cũng từ chối | Không gọi model, không ảnh giả |
| 6. Đầm → áo + quần | PASS, dress bị xóa; thêm quần giữ áo | Kiểm tra browser selection/request/preview |
| 7. Áo + quần → đầm | PASS, cả hai separates bị xóa | Audit thực qua Node chỉ gửi person+dress, không giữ slot ẩn |
| 8. Quần rộng + jeans | c03/c05 đều đúng bottoms | c03 GPU mới có hai ống. c05 GPU trước trong outfit sáng/tối 325,336 s có hai ống nhưng cạp lặp: FAIL chất lượng. Gate mới kiểm lại ảnh đó giữ 100% khoảng chân; không gọi đây là GPU mới |
| 9. Cùng tông | PASS segmentation/gap không phụ thuộc tương phản áo/quần | GPU trước 321,341 s, PARTIAL viền xám hông. Gate hiện tại kiểm lại giữ 100% khoảng chân; không nhận là đã sửa vải thừa |
| 10. Toàn thân, eo/hông/gối/chân rõ | PASS trên fixture đã audit | Landmarks/mask/pose tensor lưu trong trace các lượt mới; không thay thế kiểm ảnh người thực |

Nhãn PASS chức năng **không** có nghĩa đúng form/SKU hoặc không còn lỗi eo. Báo cáo cũ và ảnh cũ được giữ riêng tại `outputs/outfit-fix-debug/regression/`; bản mới tại `outputs/photo-categories/`. Đã chạy mới **5 lượt sampling thật**, cho 4 ảnh kết quả (bao gồm bản đầm đầu FAIL), không dùng ImageGen để tạo ảnh nghiệm thu đầu ra.

## Ảnh và thời gian từng bước

[Người gốc](../outputs/photo-categories/gpu/person.png) · [Garment quần](../outputs/photo-categories/gpu/bottom-garment.png) · [Quần sau thử](../outputs/photo-categories/gpu/bottom/after.png) · [Áo→quần có lỗi eo](../outputs/photo-categories/gpu/top-bottom/after.png) · [Đầm trước sửa còn jeans](../outputs/photo-categories/gpu/dress/after.png) · [Đầm sau sửa](../outputs/photo-categories/dress-v2/dress/after.png).

Trace mỗi ca gồm mask và ảnh conditioning từ tensor, ảnh generated trước composite, preserved sau mỗi lượt và ảnh cuối. Overlay/mask đầm: `dress-v2/dress/dress-regions-dress-mask.png`; mask cũ để đối chiếu tại `gpu/dress/dress-regions-dress-mask.png`. Nhận xét đã mở ảnh và SHA ở `visual-review.json`; script vẫn để NOT_REVIEWED mặc định, không tự đánh dấu PASS. UI screenshot `ui/photo-dress-desktop.png` và `ui/photo-dress-mobile.png` đã mở kiểm tra, không overflow.

| Ca (giây) | Pose | Mask | Conditioning | Sampling | Postprocess | Composite | Encode | Tổng Engine |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Đầm v1 FAIL | .1052 | .0032 | .0304 | 156.2892 | .0295 | .0004 | .0264 | 156.714 |
| Quần riêng | .0989 | .5772 | .0202 | 159.2629 | .0099 | .0006 | .0250 | 160.232 |
| Áo→quần, lượt áo | .0973 chung | .5675 chung | .0098 | 156.9344 | .0022 | .0004 | .0254 chung | 313.671 cả hai |
| Áo→quần, lượt quần | — | — | .0195 | 155.6181 | .0090 | .0005 | — | — |
| Đầm v2 | .1180 | .0023 | .0230 | 152.7560 | .0198 | .0004 | .0266 | 153.042 |

Decode/preprocessing toàn bộ bộ ảnh: .0250 s ở batch đầu, .0253 s batch đầm v2; model load 1.0897/1.1063 s, tách khỏi Engine. Tổng thời gian Engine cho bốn ca mới (kể cả FAIL ban đầu) **783,659 s**; đây không phải latency một request. Request một món khoảng 153–160 s, hai món 314 s trên fixture/máy này; upload/HTTP không nằm trong số Engine. Có overhead lưu debug và biến thiên nhiệt/GPU, không là SLA. Mỗi sampling step có log riêng trong `gpu/inference-steps.log`, `dress-v2/inference-steps.log`; JSON gốc lưu đầy đủ trong `summary.json` và `trace.json` mỗi thư mục.

Mọi ca mới đo 0 pixel đổi ngoài edit mask và trong mask bảo vệ; outfit áo→quần đo 0 pixel mask áo lượt đầu bị lượt quần ghi đè. Điều này chứng minh compositing giữ vùng đã đánh dấu, **không** chứng minh vùng đánh dấu đúng semantic hoặc không có cạp model sinh thừa. Mask v2 đầm và kiểm tra pixel mới không thay sampling/steps.

## Bàn giao thực tế

Đã bật lại website 3000 và service 8001. Health sau khởi động: web `{ok:true,vton:true}`, VTON `{ok:true,inference_ready:true,reason:null}`. Không chạy thêm request GPU sau khi nạp lại. Chỉ refresh http://localhost:3000, không mở thêm tiến trình trùng cổng.

**Chưa hoàn tất chất lượng Outfit**: lỗi dải cạp/viền ở eo vẫn có bằng chứng FAIL ở cả hai thứ tự. Không tuyên bố đã tái hiện/sửa chắc chắn ca quần thành váy hoặc mảng trắng của ảnh người dùng khi chưa có file gốc. Đã triển khai chức năng ba nhóm, sửa vùng sót jeans xác nhận ở đầm và bổ sung chặn các cấu trúc chân không xác nhận được. Dừng để người dùng nghiệm thu thực tế; hướng xử lý sâu hơn nằm bên dưới.

## File sửa và bảo toàn

Source: `public/index.html`, `public/js/photo.mjs`, `server/photo.mjs`, `services/vton/app.py`, `services/vton/engine.py`, `services/vton/regions.py`; thêm `services/vton/dress.py`, `services/vton/trousers.py`. Tách hàm bảo vệ mặt/tay chung trong regions; không đổi thuật toán mask top/bottom ngoài refactor đó (lượt quần mới trùng byte ảnh trước).

Test/debug: `tests/photo-selection.test.mjs`, `tests/browser-smoke.mjs`, thêm `services/vton/test_photo_categories.py`, `tests/fixtures/vton/person.landmarks.json`, `scripts/accept-photo-categories.py`. Tài liệu README, services/vton/README, PROJECT_SPEC, PROGRESS, IMPLEMENTATION_PLAN, REFERENCE_REVIEW, TEST_REPORT và báo cáo này. Những file dirty khác là thay đổi đã có trước; không nhận là của tác vụ này. Integrity JSON cuối ở `outputs/photo-categories/baseline-integrity.json`.

## Môi trường và lệnh

Apple M5/24 GB, macOS arm64; Node 22.23.5; Python 3.11.14; torch 2.6.0, ORT 1.22.1, OpenCV headless 4.11.0.86, NumPy 2.2.6, Pillow 11.3.0. MPS bfloat16, **30 steps/món, seed 42** như trước. Không đổi/download/train model, không thêm dependency. Fixture người tổng hợp và catalog giữ nguyên nguồn được ghi trong OUTFIT_REGION_FIX/PHOTO_OUTFIT_ACCEPTANCE.

```bash
npm test
.venv/bin/python -m pytest services/vton -q
ATELIER_OUTFIT_AUDIT_DIR=outputs/photo-categories/request npm run test:browser
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/accept-photo-categories.py --output outputs/photo-categories/gpu
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/accept-photo-categories.py --cases dress --output outputs/photo-categories/dress-v2
```

Benchmark chỉ chạy khi service VTON cũ đã xác nhận rảnh và dừng; model được nạp một lần mỗi batch, không nạp lại giữa hai lượt của outfit. Batch v2 riêng vì đã sửa mask sau khi thấy ảnh đầm đầu lỗi. Không gọi inference đồng thời với camera/GPU khác. Sau kiểm thử bật lại `npm run dev` và `npm run dev:vton`; nếu chúng đã chạy thì chỉ refresh trang, không mở thêm bản trùng cổng.

## Phương án tiếp theo khi cần chất lượng ổn định

Pipeline local hiện chưa bảo đảm trang phục phối có eo nhất quán; không đánh đồng hạn chế của triển khai Atelier với toàn bộ các sản phẩm FASHN. Cần benchmark semantic masks có giấy phép phù hợp để phân biệt vải/tóc/tay/nền và phương pháp outfit-aware sinh hai món đồng thời, thay vì chỉ đổi thứ tự hai lần single-garment. Chưa tự tải checkpoint hoặc train cho phương án này.

Một hướng so sánh ngoài hệ thống local là [Try-On Max chính thức](https://docs.fashn.ai/api-reference/tryon-max): có input người/sản phẩm và prompt chỉnh cách mặc. Đây chỉ là ứng viên benchmark, chưa gọi API, chưa kiểm chứng sửa được fixture này hoặc hỗ trợ hai ảnh món riêng trong một call. [Tài liệu v1.6](https://docs.fashn.ai/guides/tryon-parameters-guide) cũng cho thấy category bottoms gồm cả pants và skirts; category đúng không là bằng chứng hai ống. Muốn đánh giá provider ngoài cần cấu hình, chi phí và đồng ý gửi ảnh riêng; không thay adapter hiện tại hoặc gửi ảnh tự động trong tác vụ này.
