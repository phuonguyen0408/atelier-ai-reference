# Product brief — Atelier AI (working name)

## Demo flow
1. Browse five categories and inspect product, price and sizes. Add a product to cart or fitting room.
2. Stylist: enter a free-form story, need, occasion or mood; optional height, weight, preferred style, budget. Gemini returns a friendly explanation and catalog IDs with reasons. Add individual products or a coordinated look to fitting room; add each to cart. No medical advice or fit guarantees.
3. Photo fitting: one shared person upload, three optional selectors defaulting to Không chọn: top (`tops`), trousers (`bottoms`), dress (`one-pieces`). Allow top only, bottom only, top+bottom, or dress only. Dress clears both separates; choosing either separate clears dress without resetting the other separate. Category filters use catalog metadata, never fixed IDs. Each selected product supports catalog image or replacement upload and preview. Require at least one product; one final before/after result with download and explicit local save. Jewelry is excluded. This latest requirement supersedes the earlier two-selector restriction.
4. Fitting room live: one camera, shared tracking, category-specific 3D models, switch/enable multiple accessories and garment, gestures, capture combined frame, add selected products to cart. Initial scaffold selects one item at a time; multi-product composition is a later milestone.
5. Cart: quantities, total, demo checkout. Future: product detail, variants, sizes, inventory, order confirmation and admin.

## Architecture
Browser (catalog, stylist, cart, fitting-room) -> Node API (trusted catalog + validated Gemini + VTON proxy) -> Gemini API / local Python photo inference service (own implementation).
Camera -> MediaPipe (hands/gesture, face, pose) -> per-category transform, smoothing and occlusion -> Three.js -> composited camera capture. Do not call Gemini for video frames. Target responsive desktop/mobile; establish real FPS on test devices rather than promising a number.

## API contracts
- GET /api/products -> Product[] (`id`, `name`, `category`, `price` in VND, `tags`, `description`, `model`, optional `sizes`, `vtonCategory`). Future fields: SKU/variant, `image`, `garmentImage`, `modelScale`, anchor metadata, inventory.
- POST /api/stylist {need,height?,weight?,budget?,style?,consent?} -> {mode: 'demo'|'gemini', message, picks:[{id,reason}]}. Backend resolves actual product and price, checks budget, and requires explicit boolean consent before sending profile data to Gemini. Request inputs ephemeral.
- POST /api/vton `{person,consent:true,top?:{productId,garment},bottom?:{productId,garment},dress?:{productId,garment}}` -> `{image,inference?:{seconds}}`. At least one non-null slot; dress cannot coexist with top or bottom; validate each ID against server clothing catalog and its exact tops/bottoms/one-pieces category, plus each image. One shared person; max 5 MB/image, max 22 MB JSON. Selected garments come from catalog extraction or separate uploads in the browser. The local Python `/try-on` receives the same optional slots with garment images (no client category/price). Existing legacy `{productId,person,garment,consent}` clients remain supported on the same endpoint; mixing formats is rejected. New tops/bottoms results use PNG to avoid recompressing protected regions. Production replace JSON uploads with constrained private assets and jobs.
- GET /api/health -> {ok,stylist,vton} (configuration state, not GPU readiness).

## Gesture map
| Gesture | Action |
| --- | --- |
| Open_Palm | next product |
| Victory | previous product |
| Thumb_Up | capture local composite |
Hold 700 ms; confidence >= .75; 1300 ms cooldown; release re-arms. No purchases from gestures. Future: swipe, pinch selection, countdown capture and gesture toggle with explicit confirmation.

## 3D adapter design (future)
| Category | Anchor | Key challenge |
| --- | --- | --- |
| Ring | finger MCP/PIP + handedness | depth/occlusion and ring sizing |
| Bracelet | wrist + forearm axis | wrist orientation and sleeve occlusion |
| Necklace | shoulders/neck/face | chest depth and chain drape |
| Earrings | face/head pose + ear anchors | hair occlusion and ear position |
| Clothing | pose + body mesh, rigged GLB | skinning, cloth deformation, existing clothes occlusion |
Implement per category `load(product)`, `update(trackingFrame)`, `setVisible`, `dispose`. Use GLB assets with consistent units and origin, product-specific anchors, environment maps and PBR. Accurate fit, cloth physics and hair occlusion are not solved by MediaPipe alone. Review assets and model licenses before commercial use.

## Milestones for Codex
M0 — Completed local reference review, scaffold verification and browser smoke tests. See [progress](PROGRESS.md) and [test report](TEST_REPORT.md).
M1 — Improve store UX and migrate to React/TypeScript/Vite if desired; real catalog assets, variant selection, persistent cart and fitting list; demo checkout.
M2 — Independently build the Stylist UI/backend and test with local fixtures (no reference repositories). Implement structured output, budget, failure states, prompt injection tests and per-look actions. Defer live Gemini verification until the user provides key/model.
M3 — Implement our own checkpoint-compatible photo pipeline using FASHN source as reference and verify on GPU, use catalog garment photos, show progress/result/save/error; verify categories and privacy.
M4 — Build one polished ring adapter end-to-end with GLB, calibrated tracking, HDR environment, occlusion, smoothing and snapshot. Compare to real product visual reference.
M5 — Add bracelet, necklace, earrings separately with anchor and occlusion tests. Then clothing rigging/mesh and multi-item composition. Keep camera and rendering responsive.
M6 — Independently implement and polish Gesture Engine (no reference repositories; official MediaPipe library allowed), browser/device test matrix, accessibility, performance profiling, UI polish, end-to-end demo script.

## Acceptance checklist
- User can get valid recommendation IDs and add items to cart/fitting; no invented items or prices.
- Demo mode visibly identified; missing Gemini/VTON services never masquerade as success.
- Camera consent, denial and stop tested; webcam frames remain on device.
- Gesture holds trigger one action, manual buttons still work, snapshot combines video and AR.
- Each live category has separate acceptance test using actual GLB and movement; no claim of photo-real quality without visual evidence.
- Responsive design; no real payment; README records what was actually tested.

## Reference boundary
`references/` is read-only and excluded from runtime, deployment, packaging of the web app and git history. Do not import upstream source or embed upstream apps. Review licenses and document provenance in `docs/REFERENCE_REVIEW.md`. The local VTON service defines an integration contract and returns 501 until the independent implementation is ready. Pretrained weights may be used only when permitted and compatible; they are not bundled.

## Independent modules
Gesture Engine and AI Personal Stylist are original modules, not reference-driven modules. Do not require reference analysis for either. Gemini credentials and model configuration remain blank until supplied later by the user; offline fixtures/demo are explicitly labeled and real API calls are deferred.
