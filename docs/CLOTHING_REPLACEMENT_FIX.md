# Sửa rò vải gốc trong Photo Clothing · 01/12/2026

## Trạng thái

Bản sửa cuối giữ conditioning segmentation-free của FASHN, sửa mask nguồn/sampling/composite. Đầm fixture sinh đúng dạng liền, không thấy jeans cũ; quần thay được thành hai ống. **Chưa hoàn thành toàn bộ yêu cầu hình ảnh:** áo riêng còn cạp kép và outfit còn dải đỏ do model sinh rồi stage sau giữ lại. Chưa có đúng ảnh người mặc trắng trong vườn để nghiệm thu ca đó. Không báo toàn bộ lỗi đã hết hoặc mọi ảnh sẽ đạt.

## Nguyên nhân xác nhận trong code

1. `sample` dùng alpha mềm ở **mọi bước** để trộn trạng thái sinh với đường nội suy về ảnh người gốc. Pixel alpha thấp liên tục bị kéo về màu/vải cũ; sau đó `preserve_region` lại blend nguồn thêm lần nữa. Test vận tốc 0, seed cố định chứng minh sampler cũ đổi lõi được edit tối đa 3,328 đơn vị tensor dù model không yêu cầu thay đổi; sampler mới không đổi lõi đó, ngoài vùng vẫn về ảnh nguồn. Đây là kiểm tra toán học, không là ảnh inference.
2. Mask đầm chỉ là silhouette theo pose; không có đối chiếu foreground vải nguồn và không ép opacity 255 trên vải đã nhận diện. Vải ở biên hoặc ngoài polygon có thể bị giữ lại/trộn lại. Hai mask của áo/quần đã có appearance detection nhưng chưa tách riêng mask sinh binary với alpha cuối.
3. RGB nguồn trong conditioning là ngữ cảnh của model, khác với việc copy pixel nguồn vào kết quả. Category vẫn đúng `one-pieces=3`, đầm vẫn **một lượt inference**, không chạy/reuse top→bottom. Không có overlay ảnh garment hoặc sửa giá/ID/API.
4. Hồi quy GPU xác nhận thêm lỗi sinh: outfit có **825 pixel đỏ** tại eo, **0 pixel** trùng nguyên ảnh nguồn; 419 pixel ở mask quần đã được stage quần sinh ra rồi stage áo bảo toàn, 406 pixel nằm trong full-alpha vùng áo. Raw trước composite đã có lỗi. Đây là nội dung sai được sinh/giữ từ stage hiện tại, không phải cache ảnh request trước. Mask/composite đúng không bảo đảm hai lượt model có eo nhất quán.

Đây là các đường rò đã tái hiện ở mức pipeline; **chưa xác nhận nguyên nhân cụ thể của mảng trắng trên ảnh người dùng** khi thiếu ảnh/request/raw tương ứng.

## Thay đổi kỹ thuật

- `services/vton/replacement.py` mới: tách lõi vải phải thay hoàn toàn khỏi alpha biên; lấp lỗ kín và buffer contour 2 px ở chiều cao 864 (co theo ảnh), **chỉ trong support đã có**, không vượt vùng bảo vệ/món không chọn. Kiểm mask cùng kích thước và mọi pixel lõi vải phải có alpha=255; lỗi/empty từ chối trước sampling. Tạo mask sinh binary từ support.
- `services/vton/dress.py`: dùng appearance detector có sẵn để tìm foreground áo + quần nguồn rồi lấy **union**, validate vùng lan nền và diện tích, ghép với vùng đầm theo pose. Không chia target đầm thành hai lượt sinh, không áp gate hai ống quần. Vải nguồn có opacity 255, feather chỉ ở vùng quanh lõi.
- `services/vton/regions.py`: xuất riêng lõi vải cần thay cho từng slot, refine trong support và giữ hard exclusion mặt/tay, món không chọn. Hai mask áo/quần vẫn rời nhau.
- `services/vton/engine.py`: sampling binary, không reinject ảnh nguồn qua alpha mềm mỗi bước; vùng thay được khởi tạo bằng noise. Chỉ composite alpha ở cuối, lõi vải lấy 100% ảnh model. Giữ RGB gốc làm ngữ cảnh cho model, không dùng nó như lớp vải chồng lên ảnh cuối. Debug CLI thêm source-clothing, generation-support, composite-alpha và context-person.
- `services/vton/test_replacement.py` mới: 9 kiểm tra về white-source/composite, holes/buffer, protected/unselected, binary sampler, ba lựa chọn slots, dress union và tensor context/pose.
- `services/vton/test_outfit.py`: cập nhật fixture stub để cung cấp source-mask theo chữ ký nội bộ mới; giữ assertions bảo toàn món đầu và ngoài vùng.

Không đổi network, pose estimator, checkpoint, 30 steps, seed 42, precision, độ phân giải, public API hoặc module frontend/server. Không sửa Jewelry, Live Camera, Stylist, catalog, cart/checkout.

## Hai biến thể đã thử nhưng loại bỏ

Theo yêu cầu xóa vải trước generation, đã benchmark RGB clothing-agnostic gray 127. [Preprocessing upstream](https://raw.githubusercontent.com/fashn-AI/fashn-vton-1.5/7c0f10af3f91ad4048fe9729c470a13ef905d25a/src/fashn_vton/preprocessing/agnostic.py) có masked mode riêng; không đồng nghĩa heuristic của Atelier tương đương semantic masks của upstream.

| Thử nghiệm, 30 steps như nhau | Kết quả mở ảnh | Quyết định |
| --- | --- | --- |
| Chỉ xóa RGB vải nguồn | Thành jumpsuit và sinh dải ở cánh tay | FAIL, không dùng trong bản cuối |
| Xóa RGB toàn workspace | Đầm liền nhưng sinh vải trắng giống tất ở cẳng chân | FAIL, không dùng trong bản cuối |
| Giữ RGB context, sửa opacity/support | Đầm đen liền, không thấy jeans cũ hoặc dải/tất mới trên fixture | Bản cuối, chờ nghiệm thu ảnh người dùng |

Masking trong bản cuối áp vào **trạng thái generation và ghép kết quả**, không blank RGB conditioning. Không tuyên bố đã triển khai semantic clothing removal. Hai thử nghiệm lỗi được giữ trong `outputs/clothing-leakage-fix/rejected-experiments.json` và ảnh raw/final tương ứng, không làm fallback hay trình bày như thành công. Không tô màu/paint ảnh để che lỗi.

## Bằng chứng đầm trên fixture

- [Nguồn](../outputs/clothing-leakage-fix/gpu-final-dress/person.png), [garment](../outputs/clothing-leakage-fix/gpu-final-dress/dress-garment.png), [pose](../outputs/clothing-leakage-fix/gpu-final-dress/dress/conditioning-person-pose.png).
- [Detected clothing](../outputs/clothing-leakage-fix/gpu-final-dress/dress/dress-regions-dress-detected-clothing.png), [lõi opacity](../outputs/clothing-leakage-fix/gpu-final-dress/dress/dress-regions-dress-source-clothing.png), [alpha](../outputs/clothing-leakage-fix/gpu-final-dress/dress/dress-regions-dress-mask.png), [support binary](../outputs/clothing-leakage-fix/gpu-final-dress/dress/conditioning-mask.png), [protected](../outputs/clothing-leakage-fix/gpu-final-dress/dress/dress-regions-protected.png).
- [Raw model](../outputs/clothing-leakage-fix/gpu-final-dress/dress/dress-result-generated.png), [final](../outputs/clothing-leakage-fix/gpu-final-dress/dress/after.png), [so nguồn/mask/raw/final](../outputs/clothing-leakage-fix/dress-audit/comparison.png), [hông trái 100%](../outputs/clothing-leakage-fix/dress-audit/left-hip-100pct.png), [hông phải 100%](../outputs/clothing-leakage-fix/dress-audit/right-hip-100pct.png).

Annotation màu chỉ trên fixture áo đỏ/jeans tổng hợp: 19.752 pixel shirt torso, 55.537 pixel jeans; **0 pixel** ở hai annotation đó còn nguyên nguồn. 91.034 pixel lõi vải nhận diện, **0 pixel** lõi có alpha<255. Ngoài edit mask và trong vùng protected đều 0 pixel đổi; final khớp phép composite tái tính. Đây không là semantic ground truth cho ảnh người bất kỳ; không đánh đồng protected bằng 0 với bảo đảm toàn bộ da/tóc/body giữ chính xác.

Trước sửa dùng lại trace lịch sử `outputs/photo-categories/dress-v2`: source code trước tác vụ khớp hash engine/dress/regions từ manifest thời điểm đó; cùng ảnh audited, checkpoint và seed. Không ghi đây là baseline GPU vừa chạy lại. Trace lịch sử vốn đã đạt trên fixture này; ca vải trắng thực chưa có bộ ảnh để so trước/sau.

## Kiểm thử và hiệu năng

`npm test`: **74 pass**. `.venv/bin/python -m pytest services/vton -q`: **54 pass, 2 integration skip**, một warning Starlette/AnyIO. `npm run test:browser`: Chrome **158.0.8127.37**, desktop/mobile-width PASS, clothing slots/đầm/outfit, catalog/cart/checkout/Stylist/gallery và camera denied. Không có webcam/mobile vật lý hoặc Live 3D mới. Không coi các test này là đạt thị giác.

| Hồi quy model thật, code cuối | Kết quả chức năng và ảnh | Engine / stage |
| --- | --- | --- |
| Đầm c02 | Một lượt one-pieces, đã mở raw/final và hai hông 100%; không thấy áo đỏ/jeans cũ, không có jumpsuit/dải tay/tất trắng như trial bị loại. Đạt quan sát trên fixture này, chưa là ca trắng/garden | 157.873 s |
| Áo c06 riêng | Thay hết áo đỏ, giữ jeans ngoài vùng; **FAIL chất lượng cạp kép** trong raw | 157.785 s |
| Quần c03 tương đương riêng | Đúng hai ống taupe, áo đỏ giữ; dùng stage đầu outfit sau khi xác minh ảnh người/garment/mask/source-core giống hệt chỉ-quần, category=2/seed42/30 bước. Không chạy thêm HTTP hoặc sampling trùng | 153.738 s stage, không gồm prep/encode request riêng |
| Outfit quần→áo | **FAIL ảnh** dải đỏ ở eo trong raw; ngoài edit/protected 0 đổi, mask món đầu 0 pixel bị stage sau ghi đè, nhưng stage đầu đã chứa vải sai | 306.525 s |

[Áo sau thử](../outputs/clothing-leakage-fix/gpu-regressions/top/after.png), [quần stage đầu](../outputs/clothing-leakage-fix/gpu-regressions/bottom-top/bottom-output-preserved.png), [outfit FAIL](../outputs/clothing-leakage-fix/gpu-regressions/bottom-top/after.png). [Eo áo raw/final/alpha ở 100%](../outputs/clothing-leakage-fix/top-waist-100pct.png), [eo outfit](../outputs/clothing-leakage-fix/bottom-top-waist-100pct.png), [audit dải đỏ](../outputs/clothing-leakage-fix/outfit-red-audit.json), [bằng chứng reuse quần](../outputs/clothing-leakage-fix/bottom-stage-reuse-proof.json). Debug/raw giữ nguyên; chỉ crop figure phân tích, không sửa ảnh để che lỗi.

Mọi source-core của các ca có alpha=255. Ngoài edit/protected của các ảnh cuối đều 0 pixel đổi. **Các invariant này chứng minh không blend/copy vải nguồn vào lõi; không chứng minh model không tái tạo màu hoặc hình dạng giống vải cũ.** Không chạy dress thứ hai khác form/màu hoặc ảnh garden thiếu đầu vào; không đánh dấu những ca này PASS.

Đầm bản cuối: pose .0975 s, appearance/mask .5323 s, conditioning .0252 s, sampling 157.0284 s, postprocess .0318 s, composite .0011 s, encode .0270 s; **engine 157.873 s**. Hai trial đã loại mất 160.398 và 152.238 s. Đây là CLI/engine timing, chưa đo HTTP end-to-end, không là SLA.

Áo riêng: pose .0951 s, mask .5357 s, conditioning .0264 s, sampling 156.7750 s, postprocess .0300 s, composite .0005 s, encode .0232 s. Outfit: pose .0972 s, mask .5406 s dùng chung; sampling quần 153.5844 s + áo 151.7670 s, conditioning .0221/.0103 s, postprocess .0100/.0021 s, composite .0005/.0006 s, encode chung .0253 s. JSON summary/trace có thời gian từng stage; overhead debug cũng nằm trong wall-time. Không hạ steps/precision/quality để tăng tốc. Tổng 6 lượt sampling mới gồm 2 trial đã loại và 4 lượt của bản cuối; không gọi 6 lượt là 6 ảnh nghiệm thu đạt.

Môi trường như trước: Node 22.23.5; Python 3.11.14; torch 2.6.0/MPS/bfloat16; ORT 1.22.1; OpenCV headless 4.11.0.86; NumPy 2.2.6; Pillow 11.3.0. Không thêm dependency, tải checkpoint hoặc train. Model load theo batch, không nạp lại giữa hai stage outfit; load đầm cuối 1.1185 s, decode batch .0263 s. Service tạm dừng trong benchmark tránh hai model tranh GPU, **đã bật lại 8001 với code cuối**, health `inference_ready:true, reason:null`; website 3000 vẫn chạy. Không gọi thêm inference sau restart.

```bash
npm test
.venv/bin/python -m pytest services/vton -q
npm run test:browser
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/accept-photo-categories.py --cases dress \
  --output outputs/clothing-leakage-fix/gpu-final-dress
ATELIER_VTON_DEVICE=mps ATELIER_VTON_DTYPE=bfloat16 ATELIER_VTON_STEPS=30 \
  .venv/bin/python -u scripts/accept-photo-categories.py --cases top bottom-top \
  --output outputs/clothing-leakage-fix/gpu-regressions
```

## Giới hạn

Appearance/GrabCut + pose vẫn không là semantic parser. Tóc dài, vải rộng, nền cùng màu, tay che vải hoặc biên người khó có thể còn thiếu/sai vùng hoặc bị từ chối. Vùng model sinh lại vẫn có thể tạo vải/chi tiết sai dù không copy pixel nguồn; không sửa được mọi lỗi model chỉ bằng opacity. RGB conditioning gốc được giữ có chủ đích sau hai trial gây hồi quy, nên yêu cầu blank RGB trước inference chưa thể áp dụng đáng tin trong bản này.

Cần đúng ảnh garden/white skirt và raw/final của ca lỗi để xác nhận chất lượng. Nếu vấn đề nằm ở vùng được bảo vệ nhầm hoặc model tự sinh màu trắng trong lõi full-alpha, cần semantic masks có license phù hợp và benchmark preprocessing/conditioning checkpoint. Với outfit còn cần phương pháp sinh nhất quán nhiều món/eo, thay vì khóa lỗi stage đầu rồi sinh món thứ hai. Đây là hướng cần kiểm chứng, chưa là giải pháp được chứng minh hoặc đã triển khai. Không nới polygon mù, tô đen, tự tải parser có hạn chế license, gửi ảnh tới provider khác hoặc train trong tác vụ này.

Working directory và branch main đã xác minh; baseline SHA/backup ở `outputs/clothing-leakage-fix/`. Không reset/clean/commit/push. Debug chỉ lưu fixture tổng hợp khi gọi CLI; API thường không tự lưu ảnh người.
