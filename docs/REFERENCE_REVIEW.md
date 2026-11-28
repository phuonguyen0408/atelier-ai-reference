# Nghiên cứu source tham chiếu

Đã kiểm tra tám ZIP local. Commit lấy từ trường comment của mỗi ZIP. Đường dẫn triển khai bên dưới tính từ thư mục gốc bên trong archive, số sau dấu hai chấm là dòng của snapshot. Các ZIP được đọc trực tiếp và giữ nguyên. Mọi nhận xét về chi phí xử lý dựa trên source. Chưa chạy hoặc benchmark upstream.

## Snapshot và quyền sử dụng

| ZIP dưới `references/` | Commit trong ZIP | Code | Weights và tài sản |
| --- | --- | --- | --- |
| `photo/fashn-vton-1.5-main.zip` | `7c0f10af3f91ad4048fe9729c470a13ef905d25a` | Apache-2.0, có `LICENSE`. Project 1.5.0 theo `pyproject.toml:7`. | ZIP thiếu checkpoint. Cần kiểm tra riêng quyền sử dụng checkpoint chính, DWPose ONNX, human parser và ảnh mẫu. |
| `jewelry/ring-tryon-main.zip` | `cb6c7135e11851a0ff9750aeb21535f30ed60566` | Chưa tìm thấy cấp phép trong ZIP. | Không có GLB trong ZIP. Model MediaPipe là tài sản tải ngoài. |
| `jewelry/PDJewellers-main.zip` | `a88582f1d7e5a066487ee511c6eacd4bbeb7efe0` | Chưa tìm thấy cấp phép trong ZIP. | Có GLB dưới `public/glb-models/`. Chưa xác minh quyền đối với model và hình ảnh. |
| `jewelry/VTO-try-on-main.zip` | `e477da39e7ddee7132ef86f05b64c74ee853b7fa` | MIT, có `LICENSE`. | Nhẫn procedural, không có GLB trong ZIP. Xét riêng model MediaPipe tải ngoài. |
| `jewelry/jewelleryAI-main.zip` | `e030b29124748f17ff5bff5ac20b6e235e770d6a` | Chưa tìm thấy cấp phép trong ZIP. | Có đồ họa overlay. `public/models/README.txt` hướng dẫn đặt GLB, ZIP chưa có GLB. |
| `clothing/softwear-main.zip` | `96da72dc1762bee3746a307e25e1b7f122dff8de` | `README.md:65` ghi MIT và tên tác giả, ZIP thiếu văn bản giấy phép đầy đủ. Đọc thuật toán, chưa tái sử dụng code. | Có model nhân vật và quần áo, gồm bản mobile. Phạm vi giấy phép từng GLB chưa được xác nhận. |
| `clothing/virtual-try-on-main.zip` | `f5383ffa16942d48532ab1a8108999427c016818` | `README.md:469` ghi mục đích học tập và nghiên cứu, không nêu điều khoản cấp phép. | Có các GLB mặc thử nhưng chưa xác minh quyền sử dụng. |
| `rendering/diamond-shader-lab-main.zip` | `edd718e34c081d3ea0f6c99017b87cf8d022f329` | MIT, có `LICENSE`. | Có Blender, GLB, GLTF và HDR. Xác minh nguồn và quyền của từng tài sản, đặc biệt HDR. |

## Photo VTON

**FASHN VTON v1.5.** PyTorch, DWPose ONNX và human parser. `src/fashn_vton/pipeline.py:206` resize theo tỉ lệ, đổi RGB sang BGR cho DWPose, vẽ pose grayscale, tạo ảnh person/garment có điều kiện, rồi pad cho tensor ảnh và pose. Flat-lay dùng pose giả theo pipeline upstream. Chế độ segmentation-free bỏ mask trên người, code vẫn gọi human parser. `preprocessing/agnostic.py:114` phân nhánh theo độ phủ áo. `pipeline.py:146` tạo nhiễu ảnh rồi tích phân Euler theo rectified-flow schedule, mặc định 30 bước với classifier-free guidance, sau đó clamp, chuyển PIL và bỏ padding. Mỗi bước CFG thực hiện cả nhánh có điều kiện và nhánh rỗng bằng một batch nhân đôi.

`src/fashn_vton/tryon_mmdit.py:368` định nghĩa MMDiT pixel-space 864×576 (H×W), patch 12, hidden size 1280, 10 head, 8 double-stream block, 16 single-stream block, 4 patch-mixer block và buffer `patch_mixer_token` để giữ tương thích. Nhánh người nhận RGB nhiễu, RGB person và pose một kênh. Nhánh garment nhận RGB và pose một kênh. Cả hai nhánh dùng lưới 72×48 patch. Nhãn `tops`, `bottoms`, `one-pieces` lần lượt là 1, 2, 3. `pipeline.py:114` load state dict của `model.safetensors` vào cấu hình mặc định. `scripts/download_weights.py:20` chỉ rõ nguồn checkpoint và hai ONNX pose. README ước lượng khoảng 2 GB tải ban đầu và khoảng 244 MB human parser bổ sung. Kích thước tải khác với VRAM chạy.

**Áp dụng.** Khóa phiên bản và provenance từng checkpoint. Viết pipeline riêng dưới `services/vton/`, so khớp tên, shape và dtype của state dict, kiểm chứng preprocessing và đầu ra trên fixture cho từng loại áo. Cần đo peak VRAM, độ trễ và chất lượng trên thiết bị thực. RTX 2050 4 GiB là giới hạn cần đo, chưa xác định khả năng chạy. Xem [thiết kế VTON](VTON_ENGINE.md).

## Trang sức realtime

**ring-tryon.** `public/app.js:115` load GLB bằng Three.js và đo bounding box để chuẩn hóa. `buildOccluder` dòng 136 ghi depth với một cylinder ẩn. `estimateHandDepth` dòng 193 ước tính z từ độ rộng bàn tay giả định và FOV, chi phối chiếu phối cảnh. `computeRingTransform` và `computeBraceletTransform` ở dòng 252 và 260 nội suy MCP/PIP và dùng cổ tay đến MCP giữa làm hướng gần đúng của cẳng tay. One Euro lọc vị trí/trục. `tick` dòng 237 chỉ suy luận khi timestamp video đổi nhưng render mỗi animation frame. Cylinder nhẹ, độ khít và che khuất phụ thuộc góc tay, kích thước hiệu chỉnh và prior độ rộng. Ưu tiên depth proxy có hiệu chỉnh và trục cổ tay–khuỷu dùng pose khi có.

**PDJewellers.** `src/components/ARTryOnModal.tsx:95` có adapter nhẫn R3F. Dòng 133–182 chiếu landmark ra viewport, neo gần MCP, ước lượng scale từ khoảng cách các khớp bàn tay, trực giao trục ngón và trục ngang lòng bàn tay, lọc One Euro rồi slerp quaternion. Dòng 203–259 định vị mặt dây từ cằm và chiều rộng mặt. Vòng lặp dòng 459 tái sử dụng video frame, chọn Hand hoặc Face Landmarker theo sản phẩm. `src/components/RingModels.tsx:64` chuẩn hóa GLB bằng bounds và có thể thay đá bằng mesh vật liệu vật lý. Tham khảo cơ sở trực giao để ổn định nhẫn khi xoay, đưa anchor/đá vào metadata GLB riêng. Độ sâu được quy về mặt phẳng trong adapter nhẫn và dây chuyền thiếu vai, nên cần xử lý che khuất và chuyển động ngực riêng.

**VTO-try-on.** `src/hooks/useHandTracking.js:57` dùng Hand Landmarker delegate GPU và hai bàn tay. `src/utils/landmarkUtils.js:255` đổi pixel sang orthographic, lấy MCP/PIP và kích thước suy ra từ khớp, clamp pitch/roll dựa trên z tương đối. `src/utils/smoothing.js:174` lọc theo vị trí, góc, scale, giảm độ hiện khi mất tracking ngắn. Dòng 262 cô lập lịch sử theo tay. `src/components/ThreeScene.jsx:41` tạo ánh sáng phản xạ procedural. Điểm đáng áp dụng là tách dữ liệu nóng khỏi UI và giữ trạng thái riêng từng tay. Giới hạn là góc ước lượng, kích thước tối thiểu theo pixel và nhẫn procedural. Mất tracking nên tính bằng thời gian để có hành vi nhất quán giữa các FPS.

**jewelleryAI.** `src/components/JewelleryMirror.tsx:332` điều phối Face/Pose/Hand Landmarker. `src/lib/vision/coordinateMapping.ts:17` tính scale và crop của `object-fit: cover`, dòng 41 áp mirror vào x đúng một lần. `src/lib/vision/jewelleryPositioning.ts:132` kết hợp cằm, vai và fit profile cho dây chuyền. Dòng 198 suy ra hai tai từ mép mặt và đổi tỉ lệ/opacity theo yaw. `src/lib/vision/handPositioning.ts:5` tính bangle từ cổ tay và góc lòng bàn tay, dòng 20 định vị nhẫn PIP–DIP bằng heuristics 2D. `src/components/ThreeJewelleryLayer.tsx:20` có lớp GLB orthographic tùy chọn, tách khỏi overlay. Giữ công thức crop, confidence và calibration riêng cho mỗi SKU. Độ chính xác mép mặt, hướng cổ tay và tóc che tai cần kiểm thử riêng, nhiều landmarker đồng thời cần giới hạn tần suất.

## Quần áo realtime

**softwear.** React, MediaPipe Holistic và Three.js. `src/components/VtoCanvas.js:157` render từ dữ liệu mới nhất, chọn world landmarks khi có và áp root transform trước khi retarget xương. `src/vto/VtoPoseEngine.js:63` dùng vai, khoảng mặt–vai làm cue quy mô, FOV để chọn depth, basis thân trên để suy ra yaw, rồi lerp/slerp. `src/vto/SMPLXBoneMapper.js:42` lấy rest axis từ xương con trong rig thật, dòng 80 đổi hướng mục tiêu về local space của xương cha rồi slerp. Mapping hiện tập trung chuỗi tay. `src/vto/garmentPhysics.js:28` lấy vận tốc ngang của vai để tạo sway giảm dần. Tham khảo split root/rig, rest pose và bản GLB mobile. Sway đơn giản không giải quyết va chạm vải/cơ thể. Threshold mất vai tính bằng frame nên cần đổi sang thời gian nếu áp dụng.

**virtual-try-on.** Vue, legacy MediaPipe Pose, Three.js và Kalidokit. `src/services/PoseDetector.js:117` đợi mỗi lần suy luận trước khi lên lịch frame tiếp theo. `src/services/ThreeScene.js:259` xử lý pose và áp xoay lên spine/tay, dòng 306 tắt tính chân và có hông suy diễn cho tư thế ngồi. Dòng 398 chiếu vai, ước lượng scale và lerp root transform. Ý tưởng proxy depth ở dòng 639–646 nằm trong đường dọn scene, trong khi load model đặt vật thể debug hiển thị ở dòng 202–239. Không có bằng chứng occlusion production trong bản này. Dùng danh sách bone/mesh khai báo theo tài sản và trạng thái mất tracking rõ ràng, tránh phụ thuộc tên debug hoặc biến hông suy diễn thành dữ liệu đo.

## Render kim loại và đá

**diamond-shader-lab.** Next.js 16.2.10, React 19.1.0, Three.js 0.178.0, GLSL/WebGL và Blender. `src/lib/three/hullPlanes.ts:7` lấy các mặt phẳng từ convex hull. `src/shaders/hullDiamond.ts:27` giao tia với các nửa không gian. Dòng 45–79 áp Fresnel xấp xỉ Schlick, khúc xạ/phản xạ toàn phần tối đa năm lần và IOR khác nhau theo RGB. `src/lib/three/ringScene.ts:164` dùng HDR equirectangular cho tia, PMREM cho kim loại và tái dùng hull cho các viên đá cùng hình. Convex hull giả định viên đá lồi. Mỗi fragment có thể quét nhiều mặt phẳng qua nhiều lần bounce cho ba kênh. Bắt đầu từ PBR/HDR, sau đó đo shader lồi trên một viên đá thật trước khi bật cho nhiều món. Bậc chất lượng cho mobile cần mốc FPS và so sánh hình ảnh.

## Quyết định chung

Ưu tiên một GLB ring có quyền sử dụng với anchor chính xác; tiếp theo thêm vòng tay, dây chuyền, bông tai và quần áo dưới các adapter riêng. Test phép chiếu trước khi bật occlusion, kiểm tra trái/phải và đối chiếu frame chụp với preview. Mỗi overlay phải có hành vi rõ khi mất track hoặc lỗi model. Ghi quyền sử dụng code, notices, weights và tài sản độc lập. Xem [thiết kế AR](AR_ENGINE.md) và [hướng dẫn tài sản](ASSET_GUIDE.md).

Gesture Engine và Stylist nằm ngoài so sánh này. Các module nghiệp vụ, gesture và trợ lý trong ZIP không được dùng làm đầu vào thiết kế của Atelier AI.

## Xác minh tài liệu model · 28/11/2026

FASHN báo khoảng 8 GB VRAM để inference bản 1.5. Header checkpoint revision 0a14430 xác nhận 366 tensor và shape của các lớp chính. Kiểm tra hash và load state dict cần file checkpoint thực sự. Checkpoint chính và DWPose được FASHN ghi Apache-2.0. Human parser kế thừa license SegFormer giới hạn phi thương mại. [Model VTON](https://huggingface.co/fashn-ai/fashn-vton-1.5) · [Checkpoint](https://huggingface.co/fashn-ai/fashn-vton-1.5/blob/main/model.safetensors) · [DWPose](https://huggingface.co/fashn-ai/DWPose) · [Giấy phép SegFormer](https://github.com/NVlabs/SegFormer/blob/master/LICENSE)
