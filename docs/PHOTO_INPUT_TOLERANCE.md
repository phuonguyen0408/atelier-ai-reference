# Độ dung sai đầu vào Photo VTON · 01/12/2026

## Nguyên nhân và thay đổi

Không tìm thấy blur/Laplacian/sharpness gate trong upload, preprocessing, pose hoặc mask hiện tại. Upload vẫn giới hạn 5.000.000 byte, validate signature/MIME và kích thước. Chưa có ảnh cụ thể đang bị báo mờ từ yêu cầu mới để gán chính xác một lỗi runtime cho người dùng.

Các điều kiện từ chối đã xác định trong mã: pose cũ loại mọi landmark có score <=0.3, bắt ít nhất 5 mốc trong 17 body landmarks; áo cần đủ vai/hông/khuỷu/cổ tay, đầm cần đủ vai/hông/khuỷu/cổ tay/gối/cổ chân. Mask có các guard riêng: foreground lan ngoài vùng cơ thể >20%, diện tích vải <0.18 lần bình phương chiều rộng vai (đầm union <0.36), eo bị cổ tay che, khoảng chân không đủ để xác nhận quần. Không gọi tất cả các lỗi này là lỗi ảnh mờ.

- `services/vton/pose.py`: detect lần đầu như trước; khi mốc cần thiết yếu hoặc tay chưa đủ, retry đúng một lần bằng contrast 1.08 và UnsharpMask radius1/percent80/threshold3. Detector vẫn dùng resize affine đầu vào ONNX hiện có, không crop/warp ảnh người. Chọn nguyên bộ detection tốt hơn, không trộn các lần hoặc bịa tọa độ. Body landmarks có score >0.2 được dùng best-effort kèm warning nếu <=0.3; mặt/tay chi tiết giữ ngưỡng >0.3. Score này là ngưỡng heuristic, không là xác suất đã hiệu chuẩn. Mốc ngoài ảnh trở thành None. Mốc bắt buộc thiếu sau retry nêu tên vùng cần bổ sung.
- `services/vton/regions.py`: áo cần vai và hông, không bắt đủ tay. Chỉ vẽ đoạn tay có cả hai endpoint quan sát được; không nối tới tọa độ (0,0). Guard cổ tay ở eo áp dụng outfit hai món, không chặn một món chỉ vì tay gần eo. Quần vẫn cần gối và cổ chân để bảo vệ cấu trúc hai ống. Giữ guard chống lan nền và ràng buộc vùng vải, không nới mask mù.
- `services/vton/dress.py`: cần vai/hông/cổ chân; gối và khớp tay không bắt buộc, đoạn tay thiếu không được vẽ. Giữ sửa mảng trắng hông trước đó.
- `services/vton/engine.py`: truyền yêu cầu mốc theo món và cảnh báo trong inference metadata. RGB context/ảnh nguồn để composite vẫn là ảnh gốc đã decode, không phải ảnh sharpen. Không đổi checkpoint/seed/steps/precision.
- `server/index.mjs`, `public/js/photo.mjs`: chuyển cảnh báo tiếng Việt đến trạng thái kết quả bằng textContent; chỉ thêm warnings khi có, giữ tương thích response cũ.

## Kiểm tra đã thực hiện

- `.venv/bin/python -m pytest services/vton -q`: 61 passed, 2 integration skipped, một warning Starlette/AnyIO. Bổ sung `test_pose_quality.py`: một detection cho ảnh rõ; retry tối đa hai detection tổng; không sửa bytes ảnh nguồn; giữ None ở mốc thiếu; một bộ detection nhất quán; error vùng thiếu; tay giơ best-effort; đầm thiếu khuỷu/gối vẫn tạo mask hợp lệ.
- `npm test`: 74/74. `tests/photo-selection.test.mjs` xác nhận warning từ upstream đi qua API cho áo/quần/outfit/đầm.
- `npm run test:browser`: Chrome158 desktop/mobile-width đạt; `tests/browser-smoke.mjs` xác nhận warning best-effort trong trạng thái kết quả. UI fixture không phải ảnh inference thực.
- CPU DWPose checkpoint local và GrabCut thực trên 5 biến thể, mỗi biến thể top/bottom/dress: clear, busy-background và GaussianBlur1.2 đều POSE_MASK_READY; crop thân trên và crop mất chân qua top, từ chối bottom/dress kèm tên gối/cổ chân thiếu. Input và mask/JSON local tại `outputs/pose-quality/`. Đây là 15 kiểm tra pose/mask, không phải 15 lượt FASHN.
- Không chạy GPU inference mới trong tác vụ này, không tải model/dependency. Tay giơ và che một phần kiểm tra bằng landmark có kiểm soát, chưa có ảnh thật tay giơ để nghiệm thu model. Không kết luận độ tự nhiên/identity cuối cùng chỉ từ mask hoặc unit test. Node22.23.5, Python3.11.14, ORT1.22.1, Pillow11.3.0 như môi trường hiện có.

## Giới hạn

Vẫn có thể từ chối nền rất khó nếu foreground lan nền, pose không đủ mốc thật, ảnh mất cổ chân khi thử đầm dài/quần hoặc chân chéo không xác nhận được khoảng chân. Không tự dựng phần cơ thể ngoài khung. Retry detector không thể khôi phục chi tiết đã mất hoặc đảm bảo nhận diện đúng người ở ảnh nhiều người. Sharpen nhẹ chỉ giúp detector, không bảo đảm hết lỗi model. Cần ảnh thật tay giơ/che nhiều và ảnh đang bị từ chối của người dùng để nghiệm thu thị giác tiếp. Khởi động lại Node và VTON để dùng metadata/UI mới; không commit/push.
