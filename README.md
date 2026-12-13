# SILAT KERIS · HANDCAST VFX

An interactive Vite, TypeScript and Three.js elemental sandbox. The scene opens with Api Taming Sari active. No camera or network model is needed for pointer input.

## Run locally

Use Node.js 24 and npm. Run `npm ci` for a clean installation and `npm run dev` to start Vite. Open the address printed in the terminal in a WebGL 2 browser.

- `npm run build` checks the TypeScript source and outputs the static site to `dist/`.
- `npm run preview` serves the build locally.
- `npm test` exercises gesture classification on synthetic hand landmarks using the Node test runner.

## Casting

Move the pointer or drag on the scene to aim. Click or tap to cast. Hold to charge, then release for a larger burst. Select a spell with its artwork or a number key. Audio starts after interaction.

| Key | Spell | Effect |
| --- | --- | --- |
| 1 | Api Taming Sari | Gold and crimson fire ribbons |
| 2 | Petir Sang Kelembai | Branching emerald and violet lightning |
| 3 | Pusaran Songket | A woven mandala of 9,600 instanced particles |
| 4 | Gerbang Gunung Ledang | A luminous, refracting temple portal |
| 5 | Angin Wau Bulan | Crescent gusts and floating embers |
| 6 | Gerhana Nusantara | An eclipse with gravitational distortion and a golden corona |

## Webcam

Select **Enable Webcam Hands** on localhost or HTTPS and allow video access. The app downloads MediaPipe's WASM from jsDelivr and its Hand Landmarker model from Google Cloud Storage on demand. Video frames stay in the browser. Disabling webcam input stops the video tracks and closes the detector. The same pointer controls remain available if permission or model loading fails.

| Gesture | Action |
| --- | --- |
| Open palm | Aim and charge |
| Fist | Cast the current spell |
| Pinch | Summon the Songket vortex |
| Two hands apart | Open the Ledang portal |
| Peace sign | Trigger the eclipse |

## Scene

`src/stage.ts` coordinates the perspective camera, adaptive rendering and bloom. `src/court.ts` projects layered landscape artwork and renders wet reflections, stone and carved ornament. The keris and pelita are modeled in Three.js. `src/effects.ts` animates ribbons, particle instances and cast trails in GLSL. Textures and UI illustrations live in `public/art/`. The synthesis engine in `src/audio.ts` uses the Web Audio API.
