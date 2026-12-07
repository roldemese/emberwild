# Emberwild Harbor & Dusk Sky

A standalone Three.js harbor study built entirely inside this folder. All scenery is
procedural: there are no remote models, textures, fonts, analytics, or runtime requests.

## Run

```bash
cd harbor-showcase
npm install
npm start
```

Open `http://127.0.0.1:4173`. The local server is required because browser modules do
not run reliably from a `file://` page.

## Explore

- Drag to orbit, use the wheel to dolly, and right-drag to pan.
- Choose Skipper’s Helm, Lantern Tower, Lagoon Heron, or Wide Harbor for a smooth
  camera passage.
- Move the sky scrubber through dawn, daylight, golden hour, dusk, and starlight.
  **Live light** returns the sky to the current EWT time of day.
- **Save PNG** writes the current canvas directly to a local download.

The live clock follows the Bill 1 §6 boundary: negative Pacific calendar days before
the Dec 21, 2026 20:50 UTC solstice, no D0, then Y1 S1 D1 at the exact instant.

## Verify

```bash
npm test
```

The Node smoke suite sweeps the EWT boundary and daylight-saving transition, checks
the required world pins, verifies each requested scene system, rejects trackers and
outbound browser APIs, and boots the local server to fetch the HTML, app module, and
local Three.js module.

## Modules

- `main.mjs` — renderer, live lighting, controls, labels, and PNG capture
- `clock.mjs` — EWT calendar and display math
- `shaders.mjs` — dusk sky, lagoon water, lantern halo, and ember GLSL
- `environment.mjs` — shoreline, Keep, beacon, dock, oaks, reeds, and heron
- `ships.mjs` — the three procedural vessels and motion
- `camera.mjs` — damped orbit and camera passages

The display-only pins remain `🍂 0`, `E-0000 · 0🎫`, and `ROLL · 142`. This showcase
does not read or mutate any world ledger.
