# Điều tra mảng vải trắng khi thử đầm · 30/11/2026

**Trạng thái: chưa xác nhận nguyên nhân của ca người mặc trắng trong vườn; chưa sửa engine và chưa đạt nghiệm thu thị giác.** Thiếu file người gốc, garment thực đã gửi và kết quả lỗi của ca này. Đã yêu cầu đường dẫn local. Không dùng fixture khác để tuyên bố sửa ca người dùng, không tạo ảnh thay thế bằng ImageGen, không commit/push.

## Phạm vi và bảo toàn workspace

- Working directory: `/Users/hathikimhang/Downloads/atelier-ai-reference`.
- Branch: `main`, HEAD `cd80bff4d4c40ed99b0b93d8bc14bb275d8a389d`.
- Đã đọc README, PROJECT_SPEC, PROGRESS, IMPLEMENTATION_PLAN, references/README và REFERENCE_REVIEW; xem code local và diff chưa commit. Workspace đã có nhiều thay đổi về Photo và các module khác trước tác vụ.
- Manifest SHA256 trước khi ghi file nằm ở `outputs/one-piece-leakage-investigation/baseline.json`. Không reset/stash, không sửa Camera, Stylist, commerce hoặc checkout. Giữ nguyên hai service đang listen 3000/8001; không load thêm model hoặc gọi inference cạnh service.
- Chỉ thêm công cụ phân tích trace và tài liệu. Không sửa mask, sampling, preprocessing hoặc composite khi chưa có bằng chứng của ca lỗi.

## Đã xác minh trong luồng hiện tại

| Điểm kiểm tra | Kết quả và giới hạn |
| --- | --- |
| Frontend `public/js/photo.mjs` | `dress → one-pieces`; chọn đầm xóa top/bottom; submit tạo payload person+dress. Không tự nối ảnh kết quả lần trước vào person. |
| Node `server/photo.mjs`, `server/index.mjs` | Đối chiếu product ID/category với catalog, cấm đầm đi cùng separates. Forward dress riêng; legacy forward category từ catalog. Node chỉ validate/forward ảnh trả về, không blend pixel. |
| FastAPI `services/vton/app.py` | Slot dress gọi `generate_dress`, không gọi outfit. Legacy one-pieces cũng đi tới generate_dress. Lock/validate/decode giữ nguyên. API không bật callback debug hoặc lưu ảnh mặc định. |
| Engine `services/vton/engine.py` | `LABELS['one-pieces']=3`. generate_dress lấy person gốc, một pose, một mask, một infer_image rồi composite; seed 42. Không có stage top→bottom hoặc cache ảnh stage trước trong đường dress này. |
| Network `services/vton/network.py` | Category đi vào embedding `y_embedder(category)`; không có bước ghép lại ảnh nguồn trong network. Không đổi kiến trúc/checkpoint. |
| Garment/person preprocessing | decode EXIF→RGB, thumbnail tối đa 864; condition_tensor letterbox giữ tỉ lệ 576×864. Garment pose trống. Chưa thể kiểm tra crop/byte của garment ca mới vì thiếu file/request tương ứng. |
| Pose `services/vton/pose.py` | DWPose toàn ảnh, wholebody 133 điểm + midpoint vai; pose rasterization tự viết. Không có pose ca người mặc trắng để kiểm sai khớp hông/trái/phải. |
| Dress `services/vton/dress.py` | Có mask hình học riêng phủ thân/chân, loại vùng mặt/tay/giày theo landmark. Không gọi GrabCut hoặc semantic clothing parser. Vùng mask không phải phân đoạn chính xác vải/da/tóc/nền. |
| Các module outfit `regions.py`, `region_geometry.py`, `trousers.py` | Dress chỉ dùng protected_regions và preserve_region chung. Không đi qua ownership top/bottom, GrabCut, kiểm khe hai ống hoặc inference tuần tự. |

FASHN snapshot nghiên cứu tại `/tmp/atelier-vton-review/`, commit `7c0f10af3f91ad4048fe9729c470a13ef905d25a`, license Apache-2.0, pipeline.py có chế độ segmentation_free. Đây là nghiên cứu từ phiên trước, không import/chạy/copy runtime. `references/` hiện thiếu các ZIP/source được liệt kê lịch sử. Mask vùng và khóa vùng trong sampling là bổ sung của Atelier; không coi đó là yêu cầu mặc định của FASHN.

## Vì sao chưa thể quy lỗi cho mask hoặc model

Engine dùng **cùng mask ở hai nơi**:

1. Trong mỗi bước sampling: `noise = mask * noise + (1-mask) * frozen`, trong đó frozen nội suy noise ban đầu với person nguồn. Alpha 0 khóa ảnh gốc; alpha trung gian trộn context trong suốt sampling.
2. Cuối cùng: `Image.composite(generated.resize(...), original, mask)`. Alpha 0 lấy nguyên nguồn; alpha trung gian trộn nguồn lần nữa.

Vì vậy ảnh `dress-result-generated.png` là ảnh trước composite cuối, **đã chịu mask trong sampling**. Nếu mảng trắng có ngay trong ảnh đó, chưa thể kết luận model tự sinh lỗi: cần kiểm alpha tại chính mảng đó và tensor mask letterbox. Nếu ảnh thô đúng nhưng final sai, so lại alpha, vùng protected và resize/composite. Chỉ đo pixel trùng nguồn cũng không chứng minh đó là vải, vì nền đồng màu có thể trùng ngẫu nhiên.

Các khả năng còn mở: vải ngoài mask; vải bị protected (ví dụ bàn tay gần hông); feather kéo lại màu cũ; conditioning/pose/garment sai; model giữ/sinh vải trong vùng full alpha. Category và sequential reuse chưa thấy sai ở code hiện tại, nhưng không có request của ca lỗi để loại trừ cho lần chạy đó. Chưa xác nhận bất kỳ mục nào là nguyên nhân của mảng trắng được báo.

## Debug và đối chiếu đã làm

Thêm `scripts/inspect-dress-trace.py`: đọc trace opt-in đã có, căn raw về kích thước nguồn bằng đúng filter composite, tái tính composite và đếm sai khác; xuất overview cùng crop hông trái/phải ở kích thước pixel gốc. Overlay đỏ là vùng edit, xanh là protected; không phải nhãn semantic. Không sửa ảnh inference, không chạy model, không tự gắn PASS, không ghi đè thư mục phân tích có sẵn.

Đã chạy trên **hai trace lịch sử của cùng fixture áo đỏ + jeans**, không phải người mặc trắng trong vườn:

- [Người gốc](../outputs/photo-categories/dress-v2/person.png), [đầm catalog](../outputs/photo-categories/dress-v2/dress-garment.png).
- [Pose conditioning](../outputs/photo-categories/dress-v2/dress/conditioning-person-pose.png), [mask sampling](../outputs/photo-categories/dress-v2/dress/conditioning-mask.png), [mask composite](../outputs/photo-categories/dress-v2/dress/dress-regions-dress-mask.png), [protected](../outputs/photo-categories/dress-v2/dress/dress-regions-protected.png).
- [Raw trước composite](../outputs/photo-categories/dress-v2/dress/dress-result-generated.png), [final](../outputs/photo-categories/dress-v2/dress/dress-result-final.png).
- [Đối chiếu v1 cũ](../outputs/one-piece-leakage-investigation/existing-v1/comparison.png), [đối chiếu v2 cũ](../outputs/one-piece-leakage-investigation/existing-v2/comparison.png).
- [Hông trái 100%](../outputs/one-piece-leakage-investigation/existing-v2/left-hip-100pct.png), [hông phải 100%](../outputs/one-piece-leakage-investigation/existing-v2/right-hip-100pct.png).
- [Số đo v1](../outputs/one-piece-leakage-investigation/existing-v1/analysis.json), [số đo v2](../outputs/one-piece-leakage-investigation/existing-v2/analysis.json).

Đã mở người gốc, raw/final/mask v2 và cả hai crop hông. Không thấy mảng trắng tương ứng ở hông fixture v2. Mask bao cả vùng tay/nền trong lân cận; chỉ protected landmarks không đủ để chứng minh bảo toàn toàn bộ da/tóc/nền ở ảnh mới. Không gán PASS bảo toàn danh tính chỉ dựa protected_pixels_changed=0.

| Kiểm tra trace lịch sử | v1 | v2 |
| --- | ---: | ---: |
| Final khớp tái tính đúng composite hiện tại | true | true |
| Pixel raw→final thay đổi bởi composite cuối | 4.499 | 3.671 |
| Pixel protected đổi so với nguồn | 0 | 0 |

Số pixel raw→final thay đổi không tự là lỗi: composite được thiết kế để giữ nguồn ở vùng ngoài mask. Đây là đối chiếu **hai phiên bản trước tác vụ**, không phải before/after của một bản sửa mới. Báo cáo lịch sử PHOTO_CATEGORIES_ACCEPTANCE ghi từng phát hiện jeans sót và sửa mask; không chuyển kết luận đó sang mảng trắng trên ảnh khác.

## Kiểm thử hiện tại và phần chưa thực hiện

- `npm test`: **65 pass, 0 fail**, cả trước và sau khi thêm script. Lượt sandbox ban đầu 60 pass/5 fail vì `listen EPERM 127.0.0.1`; chạy lại ngoài sandbox với quyền loopback thì toàn bộ pass. Không sửa test hoặc bỏ validation để cho qua.
- `.venv/bin/python -m pytest services/vton -q`: **45 pass, 2 skip**, 5,56 giây; hai integration test skip theo env. Một warning Starlette/AnyIO deprecated. Có test dress một lượt/category, mask/protected và API reject mixed slots; các test mock không chứng minh chất lượng ảnh.
- Script phân tích chạy thành công trên v1/v2; final tái tính khớp chính xác cả hai.
- Không chạy browser mới vì không thay hành vi browser; browser lịch sử được ghi riêng trong PHOTO_CATEGORIES_ACCEPTANCE. Không có kiểm webcam/device mới.
- **Không chạy inference mới** tops-only, bottoms-only, outfit, đầm thứ hai hoặc ca garden. Chưa có đúng regression input; không tái chạy fixture khác để thay nghiệm thu yêu cầu. Kết quả GPU lịch sử: tops còn lỗi cạp, bottom còn viền eo, outfit FAIL eo, một đầm v2 được báo đạt trên fixture tổng hợp; không gọi đây là kết quả hồi quy mới.

## Hiệu năng

Không có số đo mới cho request lỗi hoặc HTTP end-to-end. Sau đây chỉ là số trace **đầm v2 lịch sử**, không benchmark của tác vụ này:

| Giai đoạn | Giây |
| --- | ---: |
| Decode/preprocessing cả batch ảnh | 0,0253 |
| Pose | 0,1180 |
| Mask hình học, không semantic segmentation | 0,0023 |
| Conditioning ảnh/pose/mask | 0,0230 |
| Sampling | 152,7560 |
| Postprocessing | 0,0198 |
| Composite | 0,0004 |
| Encode | 0,0266 |
| Tổng engine | 153,042 |
| Tổng request HTTP/upload | Chưa đo |

Batch preprocessing gồm cả các garment khác; không cộng vào tổng engine để tự suy ra latency request. Model load lịch sử 1,1063 giây. Không đổi 30 steps, precision bfloat16, resolution, weights hoặc seed để giảm thời gian.

Phiên bản kiểm tra hiện tại: Node 22.23.5; Python 3.11.14; torch 2.6.0; onnxruntime 1.22.1; Pillow 11.3.0; NumPy 2.2.6; opencv-python-headless 4.11.0.86; pytest 8.3.5. Không thêm dependency/download/train.

```bash
npm test
.venv/bin/python -m pytest services/vton -q
.venv/bin/python scripts/inspect-dress-trace.py \
  --trace outputs/photo-categories/dress-v2/dress \
  --output outputs/one-piece-leakage-investigation/existing-v2
.venv/bin/python scripts/inspect-dress-trace.py \
  --trace outputs/photo-categories/gpu/dress \
  --output outputs/one-piece-leakage-investigation/existing-v1
```

Hai lệnh phân tích yêu cầu output mới; muốn chạy lại hãy chọn tên thư mục khác. `npm run dev` tiếp tục là lệnh web local, `npm run dev:vton` cho service; không mở thêm khi 3000/8001 đã chạy.

## Bước cần thiết để sửa có căn cứ

Cần đường dẫn ảnh người garden, ảnh garment thực đã dùng và ảnh kết quả lỗi nếu còn. Dùng cùng ảnh/seed/steps để lưu person, garment, pose, mask/protected, raw trước composite và final trong một trace mới. Đánh dấu ROI mảng trắng để kiểm alpha/source/raw/final tại đúng vị trí, không dùng ngưỡng màu trắng toàn ảnh vì da/giày/nền cũng có thể sáng. Nếu cần đối chứng mask, dùng cùng conditioning/noise và chỉ chạy biến thể đã có lý do; ảnh đối chứng không tự trở thành kết quả cung cấp người dùng.

Chỉ sau khi xác định stage gây lỗi mới chọn sửa nhỏ nhất. Nếu mask sai semantic, cần vùng vải/da/tóc có nhãn đáng tin và quyền sử dụng phù hợp, không nới polygon mù hoặc tô đen. Nếu lỗi trong full-alpha generation, đánh giá conditioning/pose tương thích và một pipeline/provider khác trên cùng bộ fixture; chưa thể cam kết khắc phục được bằng FASHN local. Không tự tải parser/checkpoint, huấn luyện hoặc gửi ảnh tới provider ngoài.

Sau bản sửa có bằng chứng, chạy mới đúng ca garden cùng tops, bottoms, outfit và đầm thứ hai khác form/màu; đo từng giai đoạn và HTTP total, mở ảnh 100%, rồi dừng cho nghiệm thu thủ công. **Hiện đang dừng vì thiếu đầu vào để xác minh, chưa phải bàn giao một bản sửa thành công.**
