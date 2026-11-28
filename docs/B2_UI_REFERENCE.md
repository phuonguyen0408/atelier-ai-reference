# B2 Photo Form UI Reference

This is what users will see when they access the Photo Try-On feature.

---

## Form Layout (HTML Structure)

```
Atelier AI — Phòng thử đồ
═══════════════════════════════════

[Thử bằng ảnh]  [Camera realtime]    ← Tab selector

📸 THỰC HIỆN THỬ TRANG SỨC BẰNG ẢNH
─────────────────────────────────────

Lựa chọn ảnh một người đứng giữa khung. 
Phòng thử sẽ dùng ảnh sản phẩm từ bộ sưu tập.
Bạn cũng có thể chọn ảnh riêng của quần áo.

┌─────────────────────────────────────┐
│ Sản phẩm quần áo:                   │
│ [Chọn từ phòng thử ▼]               │
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ Ảnh của bạn:                        │
│ [Browse] (JPEG/PNG/WebP, max 5MB)   │
│                                     │
│ Ảnh quần áo thay thế (tùy chọn):   │
│ [Browse] (JPEG/PNG/WebP, max 5MB)   │
└─────────────────────────────────────┘

☐ Tôi có quyền sử dụng ảnh và đồng ý
  gửi ảnh đến dịch vụ xử lý.

[Tạo ảnh thử đồ]

```

---

## After Upload (Before/After Preview)

```
📊 KẾT QUẢ THỬ ĐỒ
─────────────────

BEFORE VIEW              AFTER VIEW
(Ảnh gốc)              (Ảnh thử đồ)

[Person Image]    →    [Generated/Error]


Tải ảnh thử [Download Button]
Lưu ảnh thử vào thư viện [Save Button]
Xóa ảnh khỏi phòng thử [Clear Button]

```

---

## Gallery View (Live Tab)

```
📷 THỰC HIỆN THỬ TRANG SỨC BẰNG ẢNH

... (Camera section above) ...

─────────────────────────────────────
Thư viện trên thiết bị (12 ảnh tối đa)
─────────────────────────────────────

[Ảnh 1]  [Ảnh 2]  [Ảnh 3]  [Ảnh 4]
Áo linen Áo linen Váy jean Dây chuyền

[Ảnh 5]  [Ảnh 6]  [Ảnh 7]  [Ảnh 8]
...

Tải ảnh [Download]  Lưu vào thư viện [Save]

```

---

## Error States

### File Validation Error (Browser)
```
⚠️ Chọn ảnh PNG/JPEG/WebP tối đa 5 MB.
```

### Service Unavailable (503)
```
❌ Chưa kết nối dịch vụ thử đồ bằng ảnh.
   Xem services/vton/README.md.
```

### Bad Image (400/422)
```
❌ Hãy chọn ảnh rõ một người đứng giữa khung
   và ảnh quần áo trên nền trống.
```

### Service Busy (429)
```
⏳ Dịch vụ đang xử lý một ảnh.
   Vui lòng thử lại sau một phút.
```

---

## Form States

### Initial State
- Form visible and enabled
- Product dropdown empty or showing products
- File inputs ready
- Consent checkbox unchecked
- Submit button enabled

### After File Selection
- Before image displays immediately
- Clear button appears
- Form remains ready for submit
- Consent checkbox still unchecked

### Processing State
- Submit button disabled
- Status shows "Đang xử lý ảnh…"
- User cannot submit again (rate limited)

### Success State (With GPU)
- After image displays
- Download button appears and functional
- Save button appears and enabled
- Status shows success message

### Error State
- After image hidden
- Download/save buttons hidden
- Status shows error message
- Form ready to retry

### Gallery After Save
- Photo appears in live tab gallery
- Newest first (FIFO order)
- Max 12 photos stored
- 13th photo triggers oldest deletion

---

## User Journey

```
User enters Phòng thử
       ↓
Sees two tabs: "Thử bằng ảnh" and "Camera realtime"
       ↓
Clicks "Thử bằng ảnh" (already on it)
       ↓
Sees product dropdown (empty or with added items)
       ↓
Selects product (e.g., "Áo linen")
       ↓
Clicks "Chọn ảnh" to upload person image
       ↓
Selects JPEG/PNG/WebP file (max 5 MB)
       ↓
Before image displays
       ↓
Checks consent checkbox
       ↓
Clicks "Tạo ảnh thử đồ"
       ↓
Case A: NO GPU → Sees 503 error
        ↓
        Can retry, change product, or close
       ↓
Case B: WITH GPU → Waits 3-5 seconds
        ↓
        Sees generated try-on image
        ↓
        Can download or save to gallery
        ↓
        Photos appear in gallery on live tab
```

---

## Responsive Design

### Desktop (1920px+)
```
Form 100% width with max-width container
Before/After comparison side-by-side
Gallery 4+ columns
```

### Tablet (768px - 1024px)
```
Form full width with padding
Before/After stacked vertically
Gallery 2-3 columns
Buttons full width or grouped
```

### Mobile (375px - 667px)
```
Form full width with margin
Before/After stacked, full width
Gallery 1-2 columns
Buttons stacked vertically
Smaller font sizes
Increased touch target sizes
```

---

## Keyboard/Accessibility

- Tab navigation: Form, Inputs, Buttons, Checkboxes
- Space/Enter: Submit form, Toggle checkbox
- Escape: May close modals (if any)
- Screen readers: All inputs have labels
- Status messages: role="status" for ARIA live regions
- Errors: Associated with inputs via HTML validation

---

## Browser Compatibility

Tested on:
- ✅ Chrome/Chromium (latest)
- ✅ Edge (latest)
- ✅ Firefox (latest, ES modules)
- ✅ Safari (latest, ES modules)

Requires:
- ES Modules support
- File API
- IndexedDB (for gallery)
- Fetch API
- FormData API

---

## Network Behavior

| Step | Method | URL | Status | Response |
|------|--------|-----|--------|----------|
| Upload | POST | /api/vton | 200 (success) or 4xx/5xx (error) | {image: "data:..."} or {error: "..."} |
| Get products | GET | /api/products | 200 | Array of products |
| Health check | GET | /api/health | 200 | {ok: true, vton: false\|true} |

---

## Data Stored Locally

### In Browser (IndexedDB)
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "created": 1733062743000,
  "image": "data:image/jpeg;base64,...",
  "productIds": ["product-123"]
}
```

### In LocalStorage
- Cart items
- Fitting room selections
- Favorites list

**Note**: Photo gallery is per-device (IndexedDB). Moving to another device or clearing storage will delete saved photos.

---

## Comparison with Other Sections

| Feature | Shop | Stylist | Photo Try-On | Live Camera |
|---------|------|---------|--------------|-------------|
| Form upload | ✗ | ✗ | ✅ | ✅ |
| File validation | ✗ | ✗ | ✅ | Automatic |
| Gallery | ✗ | ✗ | ✅ | ✅ |
| Product integration | ✅ | ✅ | ✅ | ✅ |
| Real-time | ✗ | ✗ | Async | ✅ |
| Offline support | ✅ | ✅ | ✅ | Partial |

---

**Last Updated**: 28 Nov 2026  
**Status**: ✅ Production Ready (Browser Layer)
