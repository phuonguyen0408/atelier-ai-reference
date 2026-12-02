# Photo Try-On áo/quần — nghiệm thu 30/11/2026

**Kết luận: luồng chức năng đã triển khai và kiểm thử; CHƯA ĐẠT nghiệm thu hình ảnh Outfit.** Không coi ảnh trả về hoặc metric bảo toàn bằng 0 là PASS sản phẩm. Bản thử nghiệm hiện chạy mặc định quần→áo; thứ tự này có dải vải dư nhỏ hơn nhưng vẫn FAIL hình ảnh ở eo.

| Trường hợp bắt buộc | Chức năng | Đánh giá hình ảnh |
| --- | --- | --- |
| 1. Chỉ áo | PASS UI/API; chỉ gọi tops | PARTIAL: thay đúng áo kem, nhưng model sinh thêm đường cạp jeans trong vùng áo cũ |
| 2. Chỉ quần | PASS UI/API; chỉ gọi bottoms | PASS trên fixture: quần taupe thay jeans, giữ áo đỏ; chưa phải PASS mọi ảnh |
| 3. Cả áo và quần | PASS UI/API; một ảnh cuối, hai lượt | FAIL: cả hai thứ tự còn dải vải ở eo |
| 4. Không chọn | PASS: chặn submit/API | Không chạy inference |
| 5. Đổi áo, giữ quần | PASS: giữ lựa chọn và ảnh upload của quần | Test trạng thái, không coi là nghiệm thu ảnh áo khác |
| 6. Đổi quần, giữ áo | PASS: giữ lựa chọn áo | Test trạng thái, không coi là nghiệm thu ảnh quần khác |
| 7. Bảo toàn món không chọn | Pixel vùng màu vải gốc và ngoài mask không đổi trên fixture | PARTIAL: vẫn có chi tiết cạp mới phát sinh trong vùng được sửa; chưa đạt bảo toàn ngữ nghĩa toàn diện |
| 8. Đúng cả hai món | Hai lượt không ghi đè pixel vùng món đầu | FAIL: c04/c03 xuất hiện nhưng còn vải thừa; không đánh dấu PASS outfit |

## Thời gian GPU bản cuối

| Case | Thời gian Engine | Lượt/món |
| --- | --- | --- |
| Chỉ áo | 159,541 giây | tops 158,883 giây |
| Chỉ quần | 159,148 giây | bottoms 158,478 giây |
| Áo→quần | 309,598 giây | 153,758 + 155,174 giây |
| Quần→áo | 311,400 giây | 155,067 + 155,660 giây |

Thời gian sau khi nạp model, có tính pose/phân vùng trong Engine; không tính browser upload, HTTP hoặc model load. Một fixture/seed, không là SLA hoặc benchmark nhiều thiết bị. JSON số đo ở `outputs/outfit-acceptance-final/metrics.json`; nhận xét sau mở ảnh và đo ROI ở `review.json`. Ảnh `top.png`, `bottom.png`, `top-bottom.png`, `bottom-top.png` giữ riêng, không ghép hai nửa ảnh.

## Bảo toàn đã đo, giới hạn diễn giải

Tất cả bốn case: **0 pixel thay đổi ngoài mask**, ROI mặt/tóc (x240–324, y5–144) và nền xa (x<120 hoặc x≥450) đều 0. Chỉ áo: 0 pixel jeans xanh gốc thay đổi; chỉ quần: 0 pixel áo đỏ gốc thay đổi theo nhãn màu độc lập của fixture. Áo→quần giữ nguyên toàn bộ vùng áo của lượt đầu; quần→áo giữ nguyên toàn bộ vùng quần của lượt đầu (so với single cùng seed): đều 0 pixel ghi đè. Những số này không phát hiện được vải/cạp model phát sinh thêm trong vùng đang sửa; đã mở ảnh và ghi FAIL/PARTIAL như bảng trên.

Yêu cầu hiện hành: một giao diện, một ảnh người, hai dropdown độc lập Không chọn/áo và Không chọn/quần. Không bắt buộc cả hai món. Hai ảnh trang phục mặc định lấy đúng catalog, hỗ trợ upload thay thế từng món. Một nút Thử trang phục và một ảnh cuối. Giữ endpoint `/api/vton`, Live Camera, Stylist và commerce.

## Thiết kế bảo toàn

`services/vton/regions.py` dùng DWPose và GrabCut với seeds torso/chân. GrabCut ước lượng toàn bộ vải cũ theo màu/biên để lấy cả cạp/túi/đũng quần; vùng vải món không được chọn là vùng khóa cứng. Pixel antialias ở băng biên 3 px được gán khi màu gần và phân biệt được với hai palette vải. Mặt/tay loại khỏi vùng edit. Feather vào trong; vải cũ đã nhận diện được thay 100% để không blend màu cũ trở lại. `sample` khóa context theo quỹ đạo noise→ảnh nguồn ở từng timestep; cuối lượt `preserve_region` giữ pixel ngoài vùng từ ảnh trước. Hai mask tách nhau, lượt sau không ghi đè pixel lượt đầu. Đây là composite theo vùng, không ghép hai nửa ảnh.

Kết quả PNG bảo toàn pixel ngoài mask trên ảnh nguồn đã chuẩn hóa RGB/EXIF và giới hạn cạnh 864 px. Không tuyên bố pixel giống ảnh upload nguyên độ phân giải. Chưa có semantic parser: mask có thể thiếu/thừa vải, không phân biệt tóc dài phủ áo/váy rộng và background bên trong vùng mở rộng. Bảo toàn pixel theo mask không đồng nghĩa đúng sản phẩm hoặc đúng mọi vùng ngữ nghĩa.

## Kiểm thử chức năng

- `npm test`: 65 pass; API cả ba tổ hợp, null/rỗng, ID giả, sai category, sai ảnh độc lập, consent, mixed legacy/new, forwarding không tin category từ client, response cuối và timeout.
- `.venv/bin/python -m pytest services/vton -q`: 28 pass, 2 integration skip; kiểm tra decode cả hai ảnh trước khi inference, orchestration/thứ tự mặc định, bảo toàn lượt đầu, sampler khóa context, lỗi thiếu landmark, ảnh chỉ thân trên và phân vùng màu vải. Fixtures không chứng minh chất lượng model. Có một warning deprecation của Starlette TestClient/AnyIO.
- `npm run test:browser`: Chrome 158.0.8127.37, desktop 1440×900 và mobile-width 390×844; commerce/Stylist/gallery/camera denied hồi quy. Photo form kiểm tra chỉ áo, chỉ quần, cả hai, không chọn, đổi áo giữ quần, đổi quần giữ áo, category chính xác, preview, catalog crop/ảnh riêng, hai replacement upload, một ảnh cuối, download, lưu đúng cả hai product IDs và xóa kết quả cũ khi đổi món. Ảnh thành công trong browser fixture là dữ liệu test giao diện, không tính là PASS thị giác.
- `ATELIER_CHECK_3D=1 npm run test:browser`: lần chạy khi GPU bận timeout; chạy lại khi GPU rảnh PASS render jewelry/rigged shirt với landmark tổng hợp, model download failure, no WebGL, capture/save và dừng stream. Không xác minh webcam thật hoặc mobile thật. Đã mở screenshot Photo desktop/mobile. API forwarding và service validation dùng fixture; sáu lượt model thật bên trên chạy trực tiếp Engine trên MPS, không gọi Gemini hoặc API ngoài.

## Inference và độ chính xác hình ảnh

Nguồn người: `tests/fixtures/vton/person.jpg`, sinh bằng ImageGen tích hợp ngày 30/11/2026, người trưởng thành tổng hợp, áo đỏ/jeans xanh, đứng chính diện, tóc búi, không dùng ảnh cá nhân. Model tool không trả phiên bản cụ thể; nguồn PNG `exec-16a9afa6-40b5-437e-b8c8-af3f3202d0b3.png`. Áo đích c04 (T-shirt kem), quần đích c03 (trousers taupe). Bản cuối dùng `outputs/outfit-acceptance-final/` (Git ignore), các thư mục v1/v2/v3 giữ riêng kết quả trước để đối chiếu.

Máy: Apple M5/24 GB, macOS 27.2.1 arm64, Node 22.23.5, Python 3.11.14, torch 2.6.0, ONNX Runtime 1.22.1, OpenCV headless 4.11.0.86, MPS bfloat16, 30 bước/món, seed 42 cho mỗi lượt. Giữ weights/revision/checksum như [setup VTON](../services/vton/README.md). Không tải parser/checkpoint mới, không train, không gọi GPU camera trong benchmark.

```bash
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/evaluate-outfit.py --output outputs/outfit-acceptance-final
```

Thực hiện khi dịch vụ VTON khác đã tắt để tránh hai model/jobs cạnh tranh GPU. Script ghi metrics sau từng case và luôn đặt `visual_quality: NOT_REVIEWED`, kể cả khi đã trả ảnh hợp lệ. Cần mở từng ảnh để nghiệm thu, so sánh cả hai thứ tự và ghi kết luận riêng. Lệnh này thực hiện 6 lượt inference (hai single và hai outfit hai lượt).

### Thất bại đã quan sát

Bản mask đầu: chỉ áo mất 155,20 giây; ngoài mask 0 pixel thay đổi và vùng quần theo mask 0 pixel đổi. Tuy nhiên còn viền áo đỏ ở cổ/vai → **FAIL hình ảnh**, dù inference trả PNG hợp lệ. Bằng chứng giữ ở `outputs/outfit-acceptance-v1/top-failed.png`. Đã điều chỉnh cổ/vai/tay áo và eo rồi chạy lại trước khi chọn thứ tự.

Kết quả bản cuối cập nhật sau khi mở ảnh; chưa đánh dấu PASS cho chất lượng tổng thể, váy, tóc dài, pose khó hoặc độ vừa thực tế.

Bản pose v2: chỉ áo 167,212 giây, chỉ quần 159,778 giây. Đánh giá lại đường eo phát hiện model vẽ thêm đường cạp khi thử áo; thử quần còn viền jeans ở cạp/túi/ống. Cả hai **chưa PASS bảo toàn/hình ảnh** dù ngoài mask 0 pixel đổi. Đã dừng các lượt outfit dùng mask này để tránh nghiệm thu sai, giữ bằng chứng ở `outputs/outfit-acceptance-v2/`. Đây là minh chứng vì sao chỉ đo ngoài mask không đủ.

Đang bổ sung phân vùng appearance bằng OpenCV GrabCut để bao phủ toàn bộ vải cũ và khóa vùng món không được chọn. Không tải parser FASHN: model card dẫn giấy phép SegFormer giới hạn nghiên cứu/đánh giá; không tự thêm checkpoint đó vào runtime thương mại. GrabCut dùng seeds từ pose và màu/biên ảnh, không cần thêm pretrained weights; vẫn không là semantic parser hoặc bảo đảm cho quần áo/nền cùng màu.
