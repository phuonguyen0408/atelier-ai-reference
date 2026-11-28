# B3 Testing Plan — CPU Mode

**Date**: 28 Nov 2026  
**Tester**: You (manual)  
**Environment**: localhost:3000  
**Mode**: CPU (no GPU required)  
**Duration**: ~30 min per category

---

## 🎯 Test Scenarios

### Pre-Test Checklist
- [ ] Dev server running: `npm run dev`
- [ ] Browser open: http://localhost:3000
- [ ] Internet connection (CDN libraries)
- [ ] Webcam working
- [ ] Good lighting (for MediaPipe)
- [ ] Mirror or second device to see yourself

---

## 🧪 Test 1: Ring (5 min)

**What**: 3D ring on finger  
**Setup**:
1. Click "Phòng thử" (Fitting Room)
2. Add ring to fitting room (any color)
3. Click "Camera realtime" tab
4. Click "Bật lớp 3D" (Enable 3D Layer)
5. Grant camera permission

**Test Cases**:
```
TC1.1: Ring appears on camera
  Action: Show hand to camera (palm down)
  Expected: See 3D ring on finger
  Result: [ ] Pass [ ] Fail [ ] Can't see me
  
TC1.2: Ring follows finger
  Action: Rotate hand/finger
  Expected: Ring rotates with hand
  Result: [ ] Pass [ ] Fail [ ] Lag > 500ms
  
TC1.3: Ring size adapts
  Action: Close fist then open hand
  Expected: Ring size changes
  Result: [ ] Pass [ ] Fail [ ] No change
  
TC1.4: Occlusion works
  Action: Move hand behind body
  Expected: Ring hides behind body
  Result: [ ] Pass [ ] Fail [ ] Still visible
  
TC1.5: Gesture capture
  Action: Show thumbs up (hold 1s)
  Expected: Countdown 3-2-1, photo saves
  Result: [ ] Pass [ ] Fail [ ] Photo missing
```

**Notes**: _______________

---

## 🧪 Test 2: Bracelet (5 min)

**Setup**:
1. Remove ring, add bracelet
2. Take 2-3 seconds for model to load
3. Show wrist + forearm to camera

**Test Cases**:
```
TC2.1: Bracelet appears on wrist
  Action: Show hand with wrist visible
  Expected: See 3D bracelet on wrist
  Result: [ ] Pass [ ] Fail [ ] Can't load
  
TC2.2: Bracelet position tracks wrist
  Action: Move wrist around
  Expected: Bracelet follows wrist
  Result: [ ] Pass [ ] Fail [ ] Offset wrong
  
TC2.3: Bracelet rotates with forearm
  Action: Rotate arm (twist wrist)
  Expected: Bracelet twists
  Result: [ ] Pass [ ] Fail [ ] Stuck angle
  
TC2.4: Size from hand span
  Action: Close/open hand
  Expected: Bracelet size adapts
  Result: [ ] Pass [ ] Fail [ ] No change
```

**Notes**: _______________

---

## 🧪 Test 3: Necklace (5 min)

**Setup**:
1. Remove bracelet, add necklace
2. Show shoulders + neck to camera
3. Good lighting on face

**Test Cases**:
```
TC3.1: Necklace appears on neck
  Action: Face camera, show shoulders
  Expected: See 3D necklace on chest
  Result: [ ] Pass [ ] Fail [ ] No shoulders detected
  
TC3.2: Necklace follows shoulder
  Action: Move shoulders forward/back
  Expected: Necklace moves with shoulders
  Result: [ ] Pass [ ] Fail [ ] Stays in place
  
TC3.3: Necklace rotates
  Action: Turn head/shoulders left/right
  Expected: Necklace rotates
  Result: [ ] Pass [ ] Fail [ ] No rotation
  
TC3.4: Size from shoulder width
  Action: Hunch/straighten posture
  Expected: Necklace size changes
  Result: [ ] Pass [ ] Fail [ ] No change
  
TC3.5: Face fallback
  Action: Turn slightly away (shoulders hidden)
  Expected: Necklace anchors to face instead
  Result: [ ] Pass [ ] Fail [ ] Disappears
```

**Notes**: _______________

---

## 🧪 Test 4: Earrings (5 min)

**Setup**:
1. Remove necklace, add earrings
2. Show full face to camera
3. Best with shoulders also visible

**Test Cases**:
```
TC4.1: Dual earrings appear
  Action: Face camera
  Expected: See left + right earring
  Result: [ ] Pass [ ] Fail [ ] One side missing
  
TC4.2: Earrings track ears
  Action: Move head/face
  Expected: Earrings follow face
  Result: [ ] Pass [ ] Fail [ ] Offset
  
TC4.3: Right earring mirrors
  Action: Look at right earring
  Expected: See flipped (mirrored) version
  Result: [ ] Pass [ ] Fail [ ] Not mirrored
  
TC4.4: Culling (far ear)
  Action: Turn head 45° away
  Expected: Far earring hides or shrinks
  Result: [ ] Pass [ ] Fail [ ] Still visible
  
TC4.5: Head rotation
  Action: Tilt head left/right
  Expected: Earrings stay level (roll)
  Result: [ ] Pass [ ] Fail [ ] Tilted
```

**Notes**: _______________

---

## 🧪 Test 5: Clothing (10 min)

**Setup**:
1. Remove earrings, add top (or bottom)
2. Show full body to camera
3. Good lighting

**Test Cases**:
```
TC5.1: Clothing appears on body
  Action: Show full body (shoulders to hips)
  Expected: See 3D shirt/dress/pants
  Result: [ ] Pass [ ] Fail [ ] No body detected
  
TC5.2: Upper body rigging
  Action: Raise arms up/down
  Expected: Sleeves move with arms
  Result: [ ] Pass [ ] Fail [ ] Sleeves stuck
  
TC5.3: Forearm tracking
  Action: Bend elbows
  Expected: Forearm part rotates
  Result: [ ] Pass [ ] Fail [ ] No elbow bend
  
TC5.4: Lower body (if bottom/one-piece)
  Action: Show legs, walk in place
  Expected: Pants/skirt moves with legs
  Result: [ ] Pass [ ] Fail [ ] Legs don't track
  
TC5.5: Center tracking
  Action: Move torso around
  Expected: Clothing stays on body
  Result: [ ] Pass [ ] Fail [ ] Offset/floating
  
TC5.6: Scale from body
  Action: Step closer/farther
  Expected: Clothing size adapts
  Result: [ ] Pass [ ] Fail [ ] Size locked
```

**Notes**: _______________

---

## 🧪 Test 6: Gestures (5 min)

**Setup**:
1. Add any product to fitting room
2. Enable gestures (checkbox if visible)
3. Show hand to camera

**Test Cases**:
```
TC6.1: Open palm arm (activation)
  Action: Show open palm (all fingers spread)
  Action: Hold for 1 second
  Expected: See "armed" indicator or status change
  Result: [ ] Pass [ ] Fail [ ] No feedback
  
TC6.2: Swipe left gesture
  Action: Swipe hand left across camera
  Expected: Next product in category
  Result: [ ] Pass [ ] Fail [ ] No change
  
TC6.3: Swipe right gesture
  Action: Swipe hand right across camera
  Expected: Previous product in category
  Result: [ ] Pass [ ] Fail [ ] No change
  
TC6.4: Pinch gesture (select)
  Action: Pinch thumb + index (hold 700ms)
  Expected: Select product variant
  Result: [ ] Pass [ ] Fail [ ] No variant change
  
TC6.5: Thumbs up (capture)
  Action: Show thumbs up gesture
  Expected: Capture countdown + photo saves
  Result: [ ] Pass [ ] Fail [ ] No capture
  
TC6.6: Gesture cooldown
  Action: Thumbs up twice quickly
  Expected: 2nd doesn't trigger immediately
  Action: Wait 1.3s, try again
  Expected: Works after cooldown
  Result: [ ] Pass [ ] Fail [ ] Cooldown broken
```

**Notes**: _______________

---

## 🧪 Test 7: Capture & Gallery (5 min)

**Setup**:
1. Add any product
2. Enable 3D layer
3. Take a photo (button or gesture)

**Test Cases**:
```
TC7.1: Capture countdown
  Action: Click "Chụp" button
  Expected: See 3-2-1 countdown
  Result: [ ] Pass [ ] Fail [ ] No countdown
  
TC7.2: Photo includes body + product
  Action: Take photo with product visible
  Expected: Photo shows you + 3D product
  Result: [ ] Pass [ ] Fail [ ] Product missing
  
TC7.3: Photo quality
  Action: Look at captured photo
  Expected: Clear, not pixelated/blurry
  Result: [ ] Pass [ ] Fail [ ] Bad quality
  
TC7.4: Gallery appears
  Action: Take photo
  Expected: Photo shows in gallery below
  Result: [ ] Pass [ ] Fail [ ] Gallery empty
  
TC7.5: Save photo
  Action: Click "Lưu" button on photo
  Expected: Browser save dialog appears
  Result: [ ] Pass [ ] Fail [ ] No dialog
  
TC7.6: Delete photo
  Action: Click "X" on photo
  Expected: Photo removed from gallery
  Result: [ ] Pass [ ] Fail [ ] Still there
  
TC7.7: Multiple products
  Action: Add 2 products, take photo
  Expected: Both products in one photo
  Result: [ ] Pass [ ] Fail [ ] One missing
```

**Notes**: _______________

---

## 🧪 Test 8: Error Handling (5 min)

**Test Cases**:
```
TC8.1: Camera denied
  Action: Reload → Deny camera permission
  Expected: Error message in Vietnamese
  Result: [ ] Pass [ ] Fail [ ] Crashes
  
TC8.2: WebGL unavailable
  Action: Open DevTools → Disable WebGL
  Expected: Graceful message
  Result: [ ] Pass [ ] Fail [ ] Crashes
  
TC8.3: Model load failure
  Action: Offline mode → Try to enable 3D
  Expected: Error message, not crash
  Result: [ ] Pass [ ] Fail [ ] Crashes
  
TC8.4: Permission revoke
  Action: Enable camera → System permission change
  Expected: Status updates gracefully
  Result: [ ] Pass [ ] Fail [ ] Crashes
```

**Notes**: _______________

---

## 📊 Performance Metrics

**During Testing**:
- Use DevTools Performance tab
- Watch FPS counter if visible

```
TC-PERF.1: Desktop FPS
  Expected: 20–30 FPS (CPU mode)
  Actual: ____ FPS
  Result: [ ] Pass [ ] Below target

TC-PERF.2: Mobile FPS (if tested)
  Expected: 10–20 FPS (CPU mode)
  Actual: ____ FPS
  Result: [ ] Pass [ ] Below target

TC-PERF.3: Gesture latency
  Expected: < 500ms from gesture to action
  Actual: ____ ms
  Result: [ ] Pass [ ] Lag noticeable

TC-PERF.4: Model load time
  Expected: < 2 seconds per model
  Actual: ____ sec
  Result: [ ] Pass [ ] Timeout
```

---

## 🎯 Summary

**Total Test Cases**: 50+  
**Estimated Time**: 45–60 min  
**Pass Criteria**: 90%+ pass rate

**Failed Tests**:
- Ring: ___
- Bracelet: ___
- Necklace: ___
- Earrings: ___
- Clothing: ___
- Gestures: ___
- Capture: ___
- Errors: ___

**Overall Result**:
- [ ] All pass
- [ ] > 90% pass
- [ ] > 80% pass
- [ ] < 80% pass (needs fixes)

**Notes & Issues Found**:
_________________________________

---

## 🚀 If Tests Fail

1. **Check browser console** (F12 → Console)
2. **Look for error messages** (red text)
3. **Check camera permissions** (browser address bar)
4. **Try refreshing page** (Ctrl+R)
5. **Check WebGL support** (visit https://webglreport.com)
6. **Try different browser** (Chrome → Firefox)
7. **Check MediaPipe CDN** (is internet working?)

---

## 📞 Support

**Can't see products?**
→ Check camera permissions, good lighting, show full body part

**Products disappear?**
→ Check if pose/face is still visible to camera, lighting OK

**Lag/stutter?**
→ Normal on CPU mode (target 15–25 FPS), close other apps

**Gesture not working?**
→ Hold gesture longer (700ms), try different hand, check arm visible

**Can't capture?**
→ Click button or use thumbs up gesture, check camera ready

---

**Ready to test?** 🎬

```bash
npm run dev
# Open: http://localhost:3000
# → Phòng thử → Camera realtime
# → Start testing!
```

Good luck! 🍀
