# Trạng thái thực hiện Atelier AI — 28/11/2026

## Tóm tắt M0 → M10

**Milestone 0** đã hoàn thành ngày 28/11/2026. Dự án hiện đã có:

- ✅ Scaffold Node + ES modules chạy local không cần npm packages.
- ✅ Danh mục năm nhóm (nhẫn, dây chuyền, vòng tay, bông tai, quần áo) với 8 sản phẩm demo.
- ✅ Tìm kiếm, lọc, phân trang, chi tiết, yêu thích, biến thể.
- ✅ Giỏ hàng, phòng thử, checkout mô phỏng với tính giá/tồn ở server.
- ✅ Stylist demo (không có Gemini, dùng rule-based recommendations).
- ✅ Camera realtime với MediaPipe Tasks Vision 0.10.21 và Three.js 0.170.0.
- ✅ Sáu GLB mẫu (nhẫn, vòng tay, dây chuyền, bông tai, áo Linen Studio).
- ✅ Rendering PBR/shader đá (diamond shader từ rendering/diamond-shader-lab).
- ✅ Phối đa-vật (multi-item try-on).
- ✅ Gesture Engine tự phát triển (không dùng reference, MediaPipe Hand Landmark only).
- ✅ Chụp ảnh composite (camera + 3D render).
- ✅ Gallery local (IndexedDB).
- ✅ Smart Mirror.
- ✅ Nghiên cứu tám ZIP (FASHN VTON, ring-tryon, PDJewellers, VTO-try-on, jewelleryAI, softwear, virtual-try-on, diamond-shader-lab).
- ✅ Unit tests 16/16 pass, browser smoke test pass.

## Những gì còn chưa hoàn thành

### Priority 1 — Khác dần dần để demo thêm chất lượng

1. **Gemini API Integration** (Milestone 3)
   - Hiện tại: Stylist demo chạy rule-based.
   - Todo: Thêm Gemini adapter khi user cung cấp API key trong .env.
   - Status: Code sẵn sàng, chờ user cấp key.

2. **Photo Virtual Try-On** (Milestone 4)
   - Hiện tại: Python app.py mới có skeleton, trả 503.
   - Todo: Triển khai FASHN VTON pipeline tương thích checkpoint.
   - Blocker: Cần VRAM, GPU, checkpoint weights.
   - Status: Chưa kiểm thử trên GPU thực.

3. **Realtime Clothing Try-On** (Milestone 7)
   - Hiện tại: Chỉ có áo Linen Studio rigged, nhẫn/vòng/dây chuyền/bông tai là áo khoác.
   - Todo: Body tracking → retarget → rigged mesh garment với occlusion.
   - Status: Khung công tác có, cần GLB rigged cho quần áo khác.

4. **Admin Dashboard** (Milestone 10)
   - Hiện tại: Không có.
   - Todo: CRUD sản phẩm, danh mục, giá, tồn, hình 3D, materials.
   - Status: Chờ database được thiết kế.

5. **Database & Persistence** (Milestone 10)
   - Hiện tại: Demo dữ liệu tĩnh + localStorage + IndexedDB.
   - Todo: PostgreSQL + Prisma, schema hoàn chỉnh.
   - Status: DATABASE_SCHEMA.md có blueprint, chưa triển khai.

6. **Production Readiness** (Milestone 10)
   - Hiện tại: Local demo, không có auth, rate limiting, secure upload.
   - Todo: Security review, authentication, rate limiting, error handling.
   - Status: Chưa bắt đầu.

## Quyết định kỹ thuật hiện tại

### Vì sao không làm Gemini ngay?
- User chưa cung cấp API key.
- Stylist demo hoạt động, kiểm thử được.
- Adapter Gemini có, chờ key để enable.

### Vì sao Photo VTON chậm?
- Cần GPU + VRAM để chạy FASHN (khoảng 8 GB CUDA VRAM được báo).
- RTX 2050 4 GiB có thể không đủ.
- Chưa test trên thiết bị, chưa benchmark.

### Vì sao Clothing Try-On chỉ có một áo?
- Cần GLB rigged cho quần áo khác.
- Hiểu thuật toán dari softwear/virtual-try-on, chưa có model mẫu.

## Nước đi tiếp theo (Priority Order)

### **Phase A — Nâng chất đội ngũ hiện tại (Không phụ thuộc GPU)**

#### M1-M2: Dữ liệu commerce chất lượng cao hơn
- [ ] Thêm 20-30 sản phẩm thực tế (ảnh editorial, GLB chính xác hơn).
- [ ] Fine-tune bộ lọc, sắp xếp, tìm kiếm.
- [ ] Responsive test trên tablet/mobile thật.
- [ ] Home page editorial tốt hơn.

#### M3: Gemini live (khi user cung cấp key)
- [ ] User nhập API key vào .env.
- [ ] Adapter Gemini đã sẵn sàng, enable khi có key.
- [ ] Test live trên device thật.

#### M6-M8: Trang sức chi tiết
- [ ] Bracelet 3D có hình dáng thực tế hơn (không procedural).
- [ ] Necklace 3D với váy/áo sẽ che khuất tự nhiên hơn.
- [ ] Earrings 3D chi tiết hơn.
- [ ] Ring bóng sáng, đá chính xác hơn.

#### M9: Gesture polish
- [ ] Test gesture trên webcam thật, webcam điện thoại.
- [ ] Điều chỉnh thresholds, cooldown tùy theo feedback.
- [ ] Hỗ trợ gesture off/on UI.

### **Phase B — GPU-dependent (Chờ GPU test)**

#### M4: Photo VTON
- [ ] Chuẩn bị Python environment: `pip install torch torchvision onnxruntime pillow opencv-python`.
- [ ] Tải checkpoint FASHN (cần kiểm tra quyền sử dụng).
- [ ] Triển khai pipeline trong services/vton/app.py.
- [ ] Benchmark trên device (nếu GPU đủ).
- [ ] Nếu không đủ VRAM, báo rõ và chuyển sang Phase A.

#### M5-M7: Realtime AR advanced
- [ ] Full-body tracking (shoulders, hips, legs).
- [ ] Skeleton retargeting cho quần áo.
- [ ] GLB rigged cho quần áo khác.
- [ ] Occlusion (tóc che tai, áo che tay).

#### M8: Gesture + gesture UI
- [ ] Gesture được test trên webcam thật.
- [ ] Swipe/pinch chính xác.

### **Phase C — Hạ tầng & Production (Cuối cùng)**

#### M10: Database & Admin
- [ ] Thiết kế schema (nếu chưa có).
- [ ] PostgreSQL + Prisma migrations.
- [ ] Admin CRUD.
- [ ] User accounts (tùy chọn).

#### M10: Security & Testing
- [ ] Auth (JWT hoặc session).
- [ ] Rate limiting.
- [ ] Input validation.
- [ ] Error handling.
- [ ] Integration tests.
- [ ] E2E tests.

## Recommendation cho bước kế tiếp

**Tôi đề xuất**: Tiếp tục với **Phase A** ngay. Tăng chất lượng dữ liệu commerce, fine-tune Gesture, thêm GLB chất lượng cao cho trang sức. Những công việc này không phụ thuộc GPU và có thể hoàn thành trong vòng **1-2 tuần**.

**Nếu có GPU**:
- Chạy Photo VTON test, benchmark, báo cáo kết quả.
- Nếu OK, triển khai thực.
- Nếu không, chốt quyết định chuyên trách.

**Nếu user cung cấp Gemini API key**:
- Enable Gemini adapter ngay (code đã sẵn).

## Các file tài liệu để tham khảo

| File | Nội dung |
| --- | --- |
| PROGRESS.md | Tiến độ M0 đã hoàn thành. |
| KNOWN_ISSUES.md | Những hạn chế hiện tại. |
| IMPLEMENTATION_PLAN.md | Lộ trình milestone 0-10. |
| REFERENCE_REVIEW.md | Phân tích tám ZIP. |
| TEST_REPORT.md | Kết quả M0 tests. |
| ARCHITECTURE.md | Cấu trúc module. |
| API_SPEC.md | Contract API. |
| DATABASE_SCHEMA.md | Blueprint database. |
| VTON_ENGINE.md | Hướng dẫn Photo VTON. |
| AR_ENGINE.md | Hướng dẫn Realtime AR. |
| GESTURE_ENGINE.md | Hướng dẫn Gesture. |
| ASSET_GUIDE.md | Hướng dẫn tài sản. |
| AI_STYLIST.md | Hướng dẫn AI Stylist. |

Tất cả các file này đã tồn tại. Tôi sẽ tiếp tục phát triển dựa trên kế hoạch này.

---

## Bước action đầu tiên từ chat này

1. ✅ Scan workspace, xác minh M0 hoàn thành.
2. ✅ Đọc tài liệu hiện có.
3. ⏳ **Tiếp theo**: User sẽ chọn Phase A hay Phase B, hay cả hai?

**Khuyến nghị**: Bắt đầu Phase A ngay để nâng chất lượng. Chuẩn bị Python/GPU cho Phase B nếu có tài nguyên.
