# Điều tra và sửa lỗi giao vùng áo/quần — 30/11/2026

## Nguyên nhân và phạm vi bằng chứng

Tìm toàn repository bằng `rg` cho chuỗi “Không tách rõ hai vùng vải”. Chuỗi cũ chỉ còn trong lịch sử `docs/PROGRESS.md`; bản đang chạy trước sửa đã đổi lời thông báo nhưng vẫn giữ guard trong `services/vton/regions.py`. Hai lượt GrabCut độc lập có thể nhận cùng một phần vải của ảnh **người**. Guard cũ từ chối khi giao nhau/min(diện tích hai mask) > 0,08. Đây là bước segmentation trước inference, chưa sử dụng ảnh áo/quần đích và chưa kiểm tra ảnh kết quả. Không phải yêu cầu áo/quần sản phẩm phải khác màu.

Tái hiện trên fixture người tổng hợp mặc áo/quần xám cùng tông (`tests/fixtures/vton/person-tonal.jpg`): mask áo thô 36.960 px, quần 61.756 px, giao 14.204 px = **38,43%**, bị bản baseline từ chối. Chưa có file người gốc trong screenshot để chứng minh cùng tọa độ trên ảnh cá nhân của người dùng; không tự lưu lại ảnh người từ request.

Đã bắt request thật từ form qua Node `/api/vton` đến upstream kiểm thử. Audit cố ý trả lỗi `AUDIT_CAPTURED`, không trả ảnh giả thành công. So sánh byte trên cả hai chặng, không chỉ nhìn preview:

| Slot | Sản phẩm thực gửi | Nguồn/crop x,y,w,h | JPEG gửi |
| --- | --- | --- | --- |
| top | c06 Silk Elegance | `/images/products/c06.jpg`, 0,0,1086,1448 | 1086×1448; 193456 byte |
| bottom | c03 Everyday Tailor | `/images/collection.jpg` 1536×1024, 1152,512,384,512 | 384×512; 20933 byte |

SHA256 byte áo: `c7ee84aa8ab3b7c60c4070766b299236f6f2336ce704a1329d8322d50b85d4d4`; quần: `b355856e2e2be163c830cace26475d39ce78e59fa78513b31f161d2b53f2cfd8`. Đã mở cả hai ảnh nhận ở backend: đúng áo lụa nâu và quần taupe. Không phát hiện lỗi crop/swap trong đường đi đã kiểm tra; không sửa catalog để che lỗi segmentation. File audit và JPEG nằm trong `outputs/outfit-fix-debug/request/`.

Ảnh decode giữ EXIF/RGB và thumbnail cạnh tối đa 864 px như baseline. Conditioning letterbox 576×864, mask nearest-neighbor; debug xuất ảnh từ **tensor thực tế** ngay trước sampler, shape/dtype và person crop để đối chiếu preprocessing. Không thay kiến trúc/checkpoint/30 bước hoặc seed 42.

| Bước được yêu cầu điều tra | Kết luận theo bằng chứng |
| --- | --- |
| Ảnh trang phục đầu vào | Đúng ID/byte/hình c06 và c03 trên đường đã audit; chưa có ảnh người gốc của người dùng |
| Crop catalog sprite | c03 đúng ô cuối hàng dưới; c06 dùng ảnh riêng, không qua sprite |
| Preprocessing/resize | Tensor thực tế `[1,4,864,576]`, giữ tỉ lệ bằng letterbox; không thấy swap/cắt sai trên ca đã kiểm |
| Segmentation áo/quần | Xác nhận nguồn guard: hai GrabCut độc lập nhận chung vùng vải, thêm gán nhầm biên khi palette gần nhau |
| Giao ở eo | Raw intersection 14204 px, bbox 204,307,366,411 trên fixture cùng tông; đã phân quyền lại dựa cơ thể |
| Sequential inference | Không phải nguồn thông báo chặn; chưa được chạy khi guard lỗi. Sau sửa, pixel mask món đầu không bị lượt sau ghi đè; vẫn có thể sinh cạp thừa trong vùng món thứ hai |
| Validation kết quả | Không phải nguồn lỗi ban đầu. Kiểm tra finite output/mask/bảo toàn vẫn còn; chưa có bộ đánh giá semantic tự động bảo đảm đúng SKU. Đánh giá ảnh thủ công ghi riêng, không lấy PNG hợp lệ làm PASS |

## Sửa phân vùng

Giữ GrabCut làm ước lượng foreground. Khi mask thô giao quá 8% hoặc thiếu diện tích, phân lại quyền sở hữu chung theo lõi thân trên, vùng chậu và đường tay/chân của DWPose bằng distance transform. Eo dựa trên hình học vai–hông, bổ sung biên ngang khi có bằng chứng đủ mạnh; không dựa vào áo/quần phải có màu tương phản. Mặt, bàn tay và cổ tay được bảo vệ.

Ngưỡng giao 8% không được nâng hoặc bỏ. Nó kích hoạt bước xử lý overlap; diện tích tối thiểu và kiểm tra overlap sau xử lý vẫn còn. Thêm kiểm tra foreground lan ngoài envelope cơ thể, độ phủ lõi giải phẫu, landmark thiếu/nằm ngoài ảnh và tay che eo; lỗi nêu đúng bước/vùng ảnh người đang thiếu dữ liệu. Nếu không xác định được thì dừng trước sampler. Đây vẫn là heuristic pose/appearance, chưa có semantic parser; không bảo đảm tóc dài, váy, đồ rộng hoặc tư thế khó.

Trên fixture cùng tông, foreground ngoài envelope 59 px (0,0698%), hỗ trợ cả hai lõi 100%. Mask sở hữu sau phân giải: áo 26.620 px, quần 57.892 px, giao 0. Trace chứa cả mask edit cuối sau bảo vệ/feather với bbox, diện tích và empty flag. Không ghép nửa trên/nửa dưới ảnh. Lượt hai dùng mask disjoint và ảnh đã có món thứ nhất; pixel ngoài mask được bảo toàn trên ảnh nguồn đã chuẩn hóa.

Tọa độ trên canvas 576×864: vai giữa (285;194,5), hông giữa (285,5;383,5), eo (285,365;332,47). Bbox theo x0,y0,x1,y1, cạnh phải/dưới loại trừ:

| Mask | Diện tích khác 0 | Bbox | Rỗng |
| --- | --- | --- | --- |
| Áo thô | 36960 | 177,164,394,778 | Không |
| Quần thô | 61756 | 194,167,379,777 | Không |
| Giao thô | 14204 | 204,307,366,411 | Không |
| Edit áo sau bảo vệ/feather | 46821 | 152,150,413,438 | Không |
| Edit quần sau bảo vệ/feather | 65625 | 194,333,374,788 | Không |
| Giao edit cuối | 0 | — | Có (đúng kỳ vọng) |

Mask edit lớn hơn foreground vì cần mở vùng tay áo/chân cho sản phẩm đích; hai loại diện tích không đồng nghĩa. Bbox áo thô kéo tới chân do refinement biên bằng palette cùng tông có thể gán các pixel biên chân về áo. Phân quyền giải phẫu chung xử lý cả các pixel này. Đây không phải hai ảnh sản phẩm bị dán chung hoặc crop sai.

## Bằng chứng và lệnh tái chạy

- `outputs/outfit-fix-debug/tonal-regions/trace.json`: tọa độ vai/hông/eo, landmarks, bbox/diện tích/vùng trống, thời gian pose và segmentation.
- `outputs/outfit-fix-debug/tonal-regions/before-raw-overlay.png`: áo đỏ, quần xanh, giao vàng; trước sửa có giao lớn ở eo/hông.
- `outputs/outfit-fix-debug/tonal-regions/after-resolved-overlay.png`: mask edit sau sửa.
- `outputs/outfit-fix-debug/regression/`: từng ca có before/after, raw mask, mask cuối, giao, conditioning tensor, ảnh từng lượt và thời gian. Script mặc định luôn đánh dấu `NOT_REVIEWED` cho hình ảnh; phải mở ảnh mới ghi nhận xét riêng.

```bash
npm test
.venv/bin/python -m pytest services/vton -q
ATELIER_OUTFIT_AUDIT_DIR=outputs/outfit-fix-debug/request npm run test:browser
.venv/bin/python scripts/debug-outfit-regions.py \
  --person tests/fixtures/vton/person-tonal.jpg \
  --output outputs/outfit-fix-debug/tonal-regions \
  --baseline /private/tmp/atelier-outfit-fix-baseline-_g2j_4qn/files/services/vton/regions.py
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/regress-outfit-fix.py \
  --output outputs/outfit-fix-debug/regression
```

Web catalog cần chạy `npm run dev`. Dừng service VTON đang rảnh trước benchmark để không nạp hai model lên GPU; sau đó bật lại `npm run dev:vton`. Debug chỉ ghi khi truyền CLI output/callback rõ ràng, API thông thường không bật lưu ảnh.

## Kiểm thử chức năng

Node: **65 pass**. Python: **38 pass, 2 skip** (integration theo cấu hình), một warning deprecation Starlette/AnyIO. Chín kiểm tra bổ sung bao gồm cùng tông cả ba tổ hợp, thiếu mốc hông, ảnh bị cắt, mask lan nền, không có foreground, tay che eo và ảnh không có chi tiết. Browser audit và hồi quy form/commerce/Stylist/gallery/camera denied đã qua. Browser fixture không là bằng chứng chất lượng FASHN. Chưa kiểm webcam hoặc thiết bị mobile thật.

Kiểm tra âm tính tách riêng segmentation thật: ảnh phẳng một màu, truyền pose đã biết từ fixture để cô lập bước này. GrabCut cũ kẹt ở khởi tạo GMM, đã dừng tiến trình test và thêm guard **toàn ảnh không có bất kỳ biến thiên pixel nào** (không so sánh màu hai món). Guard mới trả `NO_IMAGE_DETAIL` sau 0,0172 giây, không chạy inference hoặc tạo mask giả; trace ở `outputs/outfit-fix-debug/insufficient-segmentation/trace.json`. Đây là negative control của component, không phải tuyên bố pose nhận diện được người trong ảnh phẳng. Một negative end-to-end Engine khác dùng ảnh crop thiếu hông/chân, ghi riêng trong regression.

## Kết quả GPU và thị giác cuối

Đã thực thi **8 lượt FASHN thật** (5 ảnh cuối), không dùng ảnh nguyên bản làm kết quả thành công. Tất cả ảnh trả về: 0 pixel đổi ngoài mask edit và trong vùng bảo vệ. Ba ca hai món: 0 pixel thuộc mask món đầu bị lượt sau ghi đè. Nhãn màu độc lập trên fixture đỏ/xanh: chỉ áo giữ nguyên 55.537 pixel jeans; chỉ quần giữ nguyên 27.289 pixel áo đỏ. Các số đo này **không** phát hiện mọi lỗi vải sinh thêm bên trong mask.

| Ca nghiệm thu | Chức năng/segmentation | Hình ảnh sau khi mở kiểm tra | Thời gian Engine |
| --- | --- | --- | --- |
| 1. Chỉ Silk Elegance | Trả ảnh, thay áo, giữ vùng jeans gốc | FAIL: thêm dải cạp phía trên cạp gốc; nét nhỏ ở biên tay áo | 166,786 s |
| 2. Chỉ Everyday Tailor | Trả ảnh, thay quần, giữ vùng áo gốc | PARTIAL: đúng quần taupe, còn viền mảnh tại eo khi phóng to | 168,301 s |
| 3. Silk Elegance + Everyday Tailor | Trả một ảnh hai món, không còn guard overlap | FAIL: còn dải đỏ tại eo; chưa đạt ảnh phối hoàn chỉnh | 325,240 s |
| 4. Áo sáng c04 + jeans tối c05 | Trả ảnh hai món | FAIL: hai cạp/hai nút chồng nhau; model sinh cạp thứ hai trong vùng áo | 325,336 s |
| 5. Cùng tông: người mặc xám, áo/quần đích nâu/taupe | Fixture baseline bị guard 38,43%; bản sửa chạy đủ hai lượt | PARTIAL: áo/quần đúng hình dáng chính, eo không còn dải đỏ, nhưng còn viền xám ở hai bên hông khi phóng to | 321,341 s |
| 6. Người toàn thân, hông/eo rõ | Dùng chính fixture toàn thân của ca 3; không đếm thêm lượt GPU trùng | Cùng lỗi eo như ca 3; không PASS riêng | Như ca 3 |
| 7. Thiếu dữ liệu | Crop mất hông/chân: từ chối `POSE_LANDMARKS_MISSING` trước mask/inference. Negative control segmentation thật ảnh phẳng: từ chối `NO_IMAGE_DETAIL` | Không tạo ảnh kết quả giả | 0,137 s / 0,0172 s |

Chỉ sửa được blocker phân vùng trên fixture cùng tông; **chưa hoàn tất nghiệm thu chất lượng Outfit**. Không tuyên bố đã sửa mọi lỗi eo. Cạp thừa trong mask lượt sau là vấn đề khác với việc ghi đè pixel mask món đầu. Không đổi thứ tự mặc định quần→áo; hai thứ tự đã được đánh giá trước tại PHOTO_OUTFIT_ACCEPTANCE.md và chưa có thứ tự đạt toàn bộ. Không thêm thuật toán cắt đôi ảnh hoặc hậu xử lý tô màu để che vải còn sót.

Thời gian từng bước (giây; bật debug nên có overhead lưu ảnh):

| Ca | Pose | Segmentation | Conditioning từng lượt | Sampling từng lượt | Postprocess từng lượt | Composition từng lượt | Encoding |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chỉ áo | .0912 | .5196 | .2005 | 165.2224 | .1138 | .0012 | .0246 |
| Chỉ quần | .1233 | .6089 | .0118 | 167.2612 | .0033 | .0009 | .0311 |
| Silk + Tailor (quần→áo) | .1184 | .5404 | .0090 / .0112 | 162.4440 / 161.6839 | .0055 / .0032 | .0011 / .0009 | .0254 |
| Sáng/tối (quần→áo) | .1059 | .5312 | .0098 / .0110 | 162.9806 / 161.2408 | .0032 / .0102 | .0009 / .0017 | .0257 |
| Cùng tông (quần→áo) | .1233 | .7587 | .0460 / .0106 | 156.0381 / 163.9387 | .0027 / .0035 | .0004 / .0009 | .0263 |

Model load 1,559 giây. Đây là số đo chẩn đoán trên một máy/seed, không phải SLA hoặc benchmark kiểm soát nhiệt/nhớ. Các lượt đầu service cũ còn nằm trong bộ nhớ nhưng không xử lý job; sau đó đã dừng service cũ và chỉ chạy benchmark. JSON gốc: `regression/summary.json`, `inputs.json`, `trace.json` từng ca; thời gian mỗi sampling step trong `regression/inference-steps.log`. Nhận xét mở ảnh được ghi riêng trong `regression/visual-review.json` kèm SHA256 ảnh, không thay nhãn NOT_REVIEWED mặc định của script.

Ảnh để đối chiếu: [mask trước](../outputs/outfit-fix-debug/tonal-regions/before-raw-overlay.png), [mask sau](../outputs/outfit-fix-debug/tonal-regions/after-resolved-overlay.png), [phối trên người đỏ/xanh](../outputs/outfit-fix-debug/regression/silk-tailor/after.png), [phối trên người cùng tông](../outputs/outfit-fix-debug/regression/tonal-person/after.png). Mỗi ca có `before.png`, `after.png` và ảnh từng lượt; chi tiết eo có `waist-detail.png` ở các ca đã phóng to.

Đã khởi động lại service bằng `npm run dev:vton`; log xác nhận startup complete trên 127.0.0.1:8001, PID 93211. Kiểm tra HTTP health sau khởi động không được thực thi vì automatic approval review hết hạn mức; chưa xác nhận `inference_ready` qua HTTP. Không tìm cách vượt xét duyệt. Dừng để người dùng nghiệm thu bằng ảnh thật; không gửi lại request GPU tự động.

## Môi trường và bảo toàn thay đổi local

Apple M5/24 GB; Node 22.23.5, Python 3.11.14, PyTorch 2.6.0, ONNX Runtime 1.22.1, OpenCV headless 4.11.0.86, NumPy 2.2.6, Pillow 11.3.0. MPS bfloat16, 30 bước/món, seed 42; không tải weights/parser mới, không training. Fixture cùng tông sinh bằng ImageGen tích hợp, người trưởng thành tổng hợp; công cụ không cung cấp phiên bản model. PNG nguồn `exec-01e6be08-b97c-41fa-bbf0-1d17f20a56af.png`, chuyển JPEG quality 94. Landmark fixture được lấy từ DWPose đã có, không chép từ repository tham chiếu.

Lần `npm test` sau cập nhật tài liệu cuối trong sandbox: 60 pass, 5 lỗi `listen EPERM` do test HTTP cần localhost. Trước đó cùng source đã chạy ngoài sandbox 65/65 pass. Không thể chạy lại với quyền localhost ở cuối vì automatic approval review hết hạn mức; không đổi test để bỏ các ca này. Python 38 pass/2 skip và browser audit pass như ghi bên trên. Giới hạn kiểm thử cuối là quyền môi trường, không có bằng chứng mới về regression code.

Đã sao lưu toàn bộ 46 file local thay đổi trước tác vụ tại `/private/tmp/atelier-outfit-fix-baseline-_g2j_4qn` cùng hash/diff; không reset, commit hoặc push. Không sửa source Live Camera, Stylist hoặc E-commerce. Báo cáo kiểm tra hash cuối được lưu cùng thư mục debug.

File source sửa trong tác vụ: `services/vton/regions.py`, `services/vton/engine.py`; thêm `services/vton/region_geometry.py`, `services/vton/debug.py`. Harness/test: sửa bổ sung Photo audit trong `tests/browser-smoke.mjs`, cập nhật fake inference nhận keyword debug trong `services/vton/test_outfit.py`; thêm `services/vton/test_region_fix.py`, fixture cùng tông và landmarks, `scripts/debug-outfit-regions.py`, `scripts/regress-outfit-fix.py`. Tài liệu: báo cáo này, liên kết README và cập nhật riêng trong PROGRESS/TEST_REPORT/REFERENCE_REVIEW. Các thay đổi có sẵn ở những file khác không thuộc tác vụ này.
