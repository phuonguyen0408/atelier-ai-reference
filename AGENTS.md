# Atelier AI — instructions for Codex

Goal: build a polished Vietnamese fashion commerce demo that sells rings, necklaces, bracelets, earrings and clothes. Product discovery -> Gemini stylist -> cart or fitting room -> photo VTON or realtime camera -> demo checkout.

Read README.md and docs/PROJECT_SPEC.md before coding. Start with one milestone, not the entire roadmap. Run `npm test` after every change. Keep the app runnable locally using `npm run dev`. Document exact versions, commands, test results and limitations. Current scaffold uses dependency-free Node + browser ES modules; migrate to React/TypeScript/Vite in a separate, tested milestone if helpful; do not change the API contracts casually.

Use `docs/PROGRESS.md` and `docs/IMPLEMENTATION_PLAN.md` to resume work. Run `npm run test:browser` for changes to browser behavior. Record browser results separately from webcam, GPU and device verification.

- Product IDs/prices/availability are owned by server catalog, never by AI. Validate all Gemini responses against known IDs and total budget. Never invent products. No API key in frontend, logs or git.
- User measurements and personal text optional except the style request. Do not persist them by default; obtain explicit consent before sending to Gemini. Do not infer medical status or claim perfect fit based on height/weight. Render model output as text, not executable HTML.
- Photo VTON is for clothes only; use FASHN VTON v1.5 as reference. Never label unchanged images as generated results. Provide honest loading, error and unavailable states. Do not mix GPU inference with realtime AR loop.
- Camera local and opt-in, no audio, stop tracks on exit. No automatic upload of frames or snapshots. Explicit save action. Test denied permission, no GPU, model download failure, mobile orientation and mirror alignment.
- Current procedural ring is a proof of concept only. Build real category adapters: ring, bracelet, necklace, earrings, clothing. Use MediaPipe hand/face/pose/holistic and Three.js; GLB product models, realistic PBR/HDR lighting, diamond shaders, smoothing, occlusion, body rigging and fit calibration. Respect third-party asset and code licenses. No fake tracking, no CSS-only 3D claim.
- Gestures must hold for 700ms, trigger once per hold, cooldown 1300ms, release to rearm. Provide click controls and gesture off/on. Capture composited video + renderer, not UI. Avoid gestures that trigger payment or automatic uploads.
- Checkout is simulation only. Do not request card/payment credentials. Before public release add authentication, rate limiting, secure data handling, accessibility and integration tests.
- Never claim a feature is tested if webcam/GPU/API access is unavailable. Include a clear implementation status in the README.

## Reference-first rule (overrides any earlier integration wording)
- User will place source repositories under `references/`; these are read-only research inputs, never runtime dependencies. Do not install an upstream project from its local checkout, run its web app inside ours, import its modules, or copy its UI. Build our own components and service contracts. Official packages (MediaPipe, Three.js, PyTorch, etc.) are allowed. Do not copy code/assets without applicable permission; document provenance and preserve required notices.
- First inspect actual local reference files and licenses; record exact repo commit or ZIP version, file paths, relevant methods, algorithms, limitations, and adoption decisions in `docs/REFERENCE_REVIEW.md`. If missing, list missing inputs; continue work on independent commerce modules.
- Implement our own photo inference pipeline under `services/vton/`, compatible with legally reusable pretrained checkpoints if selected. A checkpoint is not a runtime source dependency. Verify architecture, config and weights compatibility. No automatic training or GPU download without approval; no mock image returned as success. Current service intentionally returns 501 until implementation.
- Implement live fitting modules in the app source, with shared tracking and separate category adapters, using reference techniques, not runtime imports from `references/`. Do not use WebAR.rocks unless the user changes this decision.
- Read `references/README.md` and `docs/REFERENCE_REVIEW.md` before any reference-driven implementation.

## User clarification — original Gesture Engine and Gemini Stylist (highest priority)
- Reference-driven development applies ONLY to photo VTON, live 3D try-on for the five product categories, and jewelry rendering. Do not use or download reference repositories for Gesture Engine or AI Personal Stylist.
- Build our own gesture mapping, state machine, navigation, selection, capture and tests; the official MediaPipe recognition/landmark library and pretrained recognizer are permitted as dependencies, not reference projects.
- Build our own Stylist UI, conversation flow, prompt construction, catalog retrieval/validation, recommendation logic and backend adapter. Keep GEMINI_API_KEY and GEMINI_MODEL empty until the user supplies configuration; never request them during unrelated milestones. Do not call Gemini or claim live integration before configuration and actual tests. Keep a clearly labeled local demo for development. Official API documentation is allowed, not third-party sample repositories. Store the eventual key server-side in local .env, never in source or chat logs.
- Develop these two modules independently of references/; do not wait for source downloads or API credentials to implement/test local functionality.
