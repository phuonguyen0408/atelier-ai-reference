# 📸 Photo VTON — Setup Guide (Local CPU)

**Status**: ✅ **HOẠT ĐỘNG**  
**Date**: 28 Nov 2026  
**Service**: http://127.0.0.1:8001  
**Device**: CPU (RTX 2050 4GB không đủ cho 10–12GB peak)

---

## 🚀 Quick Start

### Terminal 1 — VTON service
```bash
cd "e:\KHÓA LUẬN\atelier-ai-reference-v2\atelier-ai-reference"
start-vton.cmd
```

### Terminal 2 — Node app
```bash
cd "e:\KHÓA LUẬN\atelier-ai-reference-v2\atelier-ai-reference"
npm run dev
```

### Browser
```
http://localhost:3000
→ Phòng thử → Thử bằng ảnh
→ Chọn sản phẩm quần áo
→ Upload ảnh người + ảnh quần áo
→ Tick consent
→ "Tạo ảnh thử đồ"
```

---

## ⏱️ Thời gian chờ (CPU)

| Steps | Thời gian | Chất lượng |
|-------|-----------|------------|
| 3 | ~4 phút | Preview (nhiễu) |
| 10 | ~13 phút | Tạm được |
| 30 | ~40 phút | ✅ Chuẩn |

**Tip**: Đổi `ATELIER_VTON_STEPS` trong `.env` rồi restart service để đổi tốc độ.

---

## 🔧 Cấu hình

**`.env` (root)**:
```bash
VTON_URL=http://127.0.0.1:8001
VTON_TIMEOUT_MS=2400000      # 40 phút cho CPU
ATELIER_VTON_WEIGHTS=weights
ATELIER_VTON_DEVICE=cpu
ATELIER_VTON_STEPS=30
```

---

## 📁 Cấu trúc weights

```
weights/
├── model.safetensors              (1.85 GB) — FASHN VTON 1.5
└── dwpose/
    ├── yolox_l.onnx               (206 MB) — person detection
    └── dw-ll_ucoco_384.onnx       (128 MB) — keypoint estimation
```

**Nguồn** (Apache-2.0):
- `fashn-ai/fashn-vton-1.5` (HuggingFace)
- `fashn-ai/DWPose` (HuggingFace)

---

## 🐛 Lỗi đã sửa trong quá trình setup

| Lỗi | Nguyên nhân | Fix |
|-----|-------------|-----|
| `AttributeError: module 'torch.nn.functional' has no attribute 'rms_norm'` | torch 2.2.0 quá cũ (cần 2.4+) | Nâng lên torch 2.6.0 + torchvision 0.21.0 |
| `numpy 1.x cannot be run in numpy 2.2.6` | torch 2.2 build cũ không tương thích numpy 2 | Hạ numpy xuống 1.26.4 |
| `Thiếu checkpoint FASHN hoặc DWPose` | ONNX files sai thư mục | Chuyển vào `weights/dwpose/` |
| 502 "Kiểm tra dịch vụ GPU" | Proxy nuốt mất message thật | Proxy giờ truyền `detail` từ upstream |
| Timeout 10 phút | CPU inference lâu hơn | `VTON_TIMEOUT_MS=2400000` |

---

## 📝 Scripts hỗ trợ

| File | Mục đích |
|------|----------|
| `start-vton.cmd` | Chạy VTON service (Windows) |
| `test-vton-ready.py` | Chờ model load xong |
| `test-vton-tryon.py` | Test trực tiếp VTON service |
| `test-vton-proxy.py` | Test qua Node proxy (giống browser) |
| `make-test-assets.py` | Tạo ảnh test mẫu |
| `vton-service.log` | Log của service |

**Chạy test:**
```bash
vton-env\Scripts\python test-vton-proxy.py test-assets/person.jpg test-assets/garment.png c01
```

---

## ⚙️ Tương lai: GPU mode

Khi có GPU mạnh hơn (RTX 3080+ / 12GB+ VRAM):
```bash
# .env
ATELIER_VTON_DEVICE=cuda
```
Cài torch CUDA build tương ứng:
```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
```

**Hiện tại RTX 2050 chỉ có 4GB** → peak cần ~10–12GB → OOM. Nên dùng CPU.

---

## ⚠️ Giới hạn

1. **Chỉ quần áo** — Không áp dụng cho trang sức (ring, necklace...)
2. **Chậm trên CPU** — 4–40 phút tùy steps
3. **Cần 1 người rõ nét** — DWPose phải detect được ≥ 5 khớp
4. **Ảnh quần áo nền trắng** — flat-lay style
5. **Category bắt buộc** — tops / bottoms / one-pieces
6. **Segmentation license** — SegFormer (non-commercial) dùng cho clothing mask

---

## ✅ Verification

```bash
# Health check
vton-env\Scripts\python test-vton-ready.py

# Expected:
# ✅ READY | inference_ready: True
```

```bash
# Full flow test
vton-env\Scripts\python test-vton-proxy.py test-assets/person.jpg test-assets/garment.png c01

# Expected:
# Status: 200
# ✅ SUCCESS — result image length ...
```

---

## 📊 Status

| Hạng mục | Status |
|----------|--------|
| Dependencies | ✅ torch 2.6.0, numpy 1.26.4, fastapi, onnxruntime |
| Weights | ✅ 2.19 GB downloaded |
| Service | ✅ Running on :8001 |
| Model load | ✅ inference_ready: True |
| Inference | ✅ Verified 200 OK with result image |
| Proxy | ✅ Error messages now specific |
| Tests | ✅ Manual verification passed |

---

## 🎯 Next

- [ ] Chạy 30 steps một lần để xác nhận chất lượng đầy đủ
- [ ] Test với ảnh thật của bạn
- [ ] Cân nhắc GPU mode khi có máy mạnh hơn
- [ ] Document latency trong `docs/KNOWN_ISSUES.md`
