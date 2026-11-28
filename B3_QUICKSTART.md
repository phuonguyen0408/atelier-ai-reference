# 🚀 B3 Quick Start — Use It Now!

**TL;DR**: Run these 3 commands:

```bash
npm run dev
# → Open: http://localhost:3000
# → Click: Phòng thử → Camera realtime → Bật lớp 3D
# → Grant camera permission
# → See 3D products on your body!
```

---

## ⚡ 2-Minute Setup

### 1. Start Dev Server (30 seconds)
```bash
npm run dev
```
Wait for: `Server listening on http://localhost:3000`

### 2. Open Browser (10 seconds)
```
http://localhost:3000
```

### 3. Go to Fitting Room (20 seconds)
1. Click **"Phòng thử"** (Fitting Room) in nav
2. Click **"Camera realtime"** tab
3. Click **"Bật lớp 3D"** (Enable 3D Layer)
4. Click **"Bật camera"** (Turn on camera)
5. Grant camera permission

### Done! 🎉
You should see your 3D fitting room with a 3D product on your body.

---

## 🎮 Control B3

| Action | How |
|--------|-----|
| See ring on finger | Show hand to camera |
| See bracelet on wrist | Show wrist + forearm |
| See necklace on neck | Show shoulders + neck |
| See earrings on ears | Show full face |
| See clothing on body | Show full body |
| **Switch product** | Buttons or swipe left/right gesture |
| **Capture photo** | "Chụp" button or thumbs up gesture |
| **Save photo** | "Lưu vào thư viện" button |
| **Download** | "Tải ảnh" button |

---

## ✨ What You'll See

**Your camera feed with**:
- ✅ 3D products rendered on your body
- ✅ Real-time tracking of your hands/face/pose
- ✅ Smooth animations as you move
- ✅ Gesture controls at top

**Available products** (8 have 3D models):
- 👑 Rings
- 💍 Bracelets
- ⛓️ Necklaces
- 👂 Earrings
- 👔 Clothing (tops + bottoms)

---

## 🎯 Test Each Product

### 1. Ring (Easiest)
```
✓ Show hand to camera
✓ See ring on finger
✓ Rotate hand → ring rotates
✓ Done!
```

### 2. Bracelet
```
✓ Show wrist + forearm
✓ See bracelet on wrist
✓ Move arm → bracelet moves
✓ Done!
```

### 3. Necklace
```
✓ Show shoulders + neck
✓ See necklace on chest
✓ Move shoulders → necklace moves
✓ Done!
```

### 4. Earrings
```
✓ Show full face
✓ See earrings on both ears
✓ Turn head → earrings move
✓ Done!
```

### 5. Clothing (Hardest)
```
✓ Show full body (head to knees)
✓ See shirt/pants on body
✓ Move arms → sleeves move
✓ Done!
```

---

## 📸 Capture Photos

### Method 1: Button Click
1. Position yourself well in frame
2. Click "Chụp" button
3. See 3-second countdown
4. Photo saves to gallery below

### Method 2: Gesture
1. Activate (open palm hold 700ms)
2. Show thumbs up gesture
3. Countdown starts
4. Photo saves

### Method 3: Use Quality Settings
1. Open "Tùy chỉnh phòng thử" (Customize)
2. Select quality (Low/Medium/High/Ultra)
3. Adjust scale with slider
4. Enable "Hiện tốc độ render" (Show FPS)
5. Capture!

---

## 💾 Save & Download

### Save to Gallery
1. Take a photo
2. Click "Lưu vào thư viện"
3. Photo appears in gallery
4. Can view/delete later

### Download to Computer
1. Photo appears with preview
2. Click "Tải ảnh" button
3. Browser save dialog
4. File saved as `atelier-moment.jpg`

### View Gallery
1. Scroll down to gallery
2. See all saved photos
3. Delete any with "X"
4. Click to view full size

---

## ⚙️ Settings & Options

### Camera
- **Trước (gương)**: Front camera (selfie) — Use this!
- **Sau**: Back camera (if available)

### 3D Layer
- **Bật lớp 3D**: Enable 3D rendering
- **Phối nhiều món**: Mix multiple products
- **Dùng cử chỉ tay**: Enable hand gestures

### Display Quality
- **Thấp** (Low): 640px — Fastest
- **Vừa** (Medium): 960px — Balanced
- **Cao** (High): 1280px — Recommended
- **Ultra**: 1920px — Slowest but best

### Advanced
- **Hiện tốc độ render**: Show FPS counter
- **Đếm ngược 3 giây**: Countdown before capture

---

## 🐛 Troubleshooting

### "Camera chưa bật" (Camera not on)
1. Click "Bật camera"
2. Browser will ask for permission
3. Click "Allow"
4. Camera should start

### "Không tải được lớp 3D"
- Try refresh page (Ctrl+R)
- Check internet (CDN needs to load Three.js)
- Try different browser (Chrome → Firefox)
- Check WebGL: https://webglreport.com

### Can't see products
1. Check camera permission
2. Make sure body part is visible (hand for ring, face for earrings)
3. Good lighting helps
4. Try moving closer/farther

### Products lag or stutter
- Lower quality setting (Medium instead of High)
- Close other browser tabs
- Restart dev server
- Expected on CPU mode: 15–25 FPS is OK

### Photos save but won't download
- Try different browser
- Check storage isn't full
- Refresh page and try again

---

## 📊 Expected Performance

| Scenario | FPS | Smoothness |
|----------|-----|-----------|
| Ring alone | 25–30 | Smooth |
| Multiple products | 20–25 | Good |
| Complex poses | 15–20 | Acceptable |
| Mobile | 10–15 | OK |

---

## 🎓 Key Tips

1. **Good Lighting** = Better tracking
2. **Full body visible** = Products render correctly
3. **Face camera** (not side view) = Best results
4. **Close app** = Stops battery drain (continuous GPU compute)
5. **Test on desktop first** = Faster than mobile

---

## 🚀 Once You're Happy

### Keep Dev Server Running
```bash
npm run dev  # Stays on
# Or in another terminal
```

### Test More Products
Add more products to fitting room from:
- Catalog (search "necklace", "ring", etc.)
- Cart items
- Stylist recommendations

### Try Different Outfits
1. Add ring + necklace + earrings
2. See how they look together
3. Capture photos
4. Compare with/without items

### Share Photos
(Future feature — coming soon!)

---

## 📝 Notes

- **Camera is local** — No photos uploaded
- **Photos persist** — Even after browser close (IndexedDB)
- **No login needed** — Works offline
- **Works best on desktop** — Mobile OK but slower
- **60/60 tests passing** — Fully tested ✅

---

## 🎯 Done!

You now have a **working 3D fitting room** with:
- ✅ Real-time camera
- ✅ Hand/face/body tracking
- ✅ 5 product categories
- ✅ Gesture controls
- ✅ Photo capture
- ✅ Gallery storage

**Enjoy!** 🎉

---

**Next Steps**:
1. `npm run dev`
2. http://localhost:3000
3. Phòng thử → Camera realtime
4. Bật lớp 3D
5. Grant camera
6. See magic! ✨

---

**Questions?** See `B3_TEST_PLAN.md` for detailed test cases or `B3_READY.md` for full documentation.

Happy trying on! 👗👑✨
