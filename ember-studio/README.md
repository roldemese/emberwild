# Emberwild Procedural Generative Art & Emblem Studio

A zero-dependency, fully local art studio in one isolated folder. Nothing here edits or depends on the rest of the repository, and nothing in the rest of the repository depends on it.

Leaf supply stays pinned at 0: `🍂 0`. This is a paper-and-pixels art tool. It issues nothing.

## Run it

Serve the repository root (or this folder) with any static file server, then open `ember-studio/` in a browser. For example, from the repository root:

```bash
python3 -m http.server 8000
```

Then visit `localhost:8000/ember-studio/` in your browser. Opening the file directly may block local modules in some browsers, so a static server is the reliable path. Once loaded, the studio works offline. There are no accounts, no uploads, and nothing leaves the device.

## What it makes

Four seeded generators, each drawn on a high-resolution canvas and exportable as the identical drawing in SVG form:

1. **Autumn Oak & Ember Tapestry** — procedural fractal oak branches, fallen leaves, and drifting embers over a warm dusk, in a woven frame.
2. **Lantern Light & Lagoon Ripples** — a beacon and a shore lantern doubled in interference-wave reflections under a reflected starfield.
3. **Estate Heraldry Banner** — a geometric shield with a seeded field division, keep and maritime emblems (keep, waves, lantern, oak, star, ship), and a custom motto line on the ribbon.
4. **Decorative Wax-Seal Study** — a wax-blob study that is decorative art only. See the seal note below.

Controls:

- **Seed string** — shareable and deterministic. The same seed, generator, palette, and format always reproduce the same artwork. Copy share link encodes the full state in the page hash.
- **Palette presets** — Hearth Amber, Dusk Lagoon, Sarth Parchment, Solstice Midnight. Switching palette recolors the same seeded composition.
- **Aspect ratios** — 16:9 wallpaper (1920×1080), 1:1 emblem (1600×1600), 2:3 poster (1440×2160).
- **Downloads** — instant local PNG (from the canvas) and SVG (vector form, with generator, seed, palette, size, and the pinned `🍂 0` recorded in its metadata).

## The decorative seal note

The fourth generator is labeled, watermarked, and exported as:

DECORATIVE ART ONLY — NOT AN OFFICIAL BILL 1 §5 SEAL

That label appears in the interface whenever the study is selected (and in the footer at all times), as visible text printed on the artwork itself (so it survives into the PNG), and in the SVG title, description, and metadata. The export boundary re-checks and restores the disclaimer if it is ever missing, and seal filenames carry a `decorative-art-only` prefix. The study has no authority, no issuance, and no official standing, and it must never be presented as an official Emberwild seal.

## Files

- `index.html` — the single page and its local styles.
- `main.mjs` — browser wiring: controls, canvas rendering, share hash, downloads.
- `studio.mjs` — DOM-free facade: aspect table, motto sanitizing, `generateArtwork`.
- `generators.mjs` — the four pure element-list generators.
- `prng.mjs` — deterministic seeded PRNG (string hash plus a Mulberry32 stream).
- `palettes.mjs` — the four palette presets as pure data.
- `render.mjs` — canvas interpreter for element lists.
- `export.mjs` — SVG serializer, export filenames, and the seal-disclaimer guard.
- `constants.mjs` — shared constants, including the pinned Leaf supply of 0 and the seal disclaimer.
- `studio.test.mjs` — Node unit and smoke tests.

## Tests

```bash
node --test ember-studio/studio.test.mjs
```

The suite verifies deterministic seed reproducibility (identical SVG across runs, divergence across seeds), the palette and aspect tables, motto handling, a canvas smoke render through the real renderer, zero external network or tracker references in the shipped files, and that the decorative-seal disclaimer is always enforced — including after it has been stripped from an export.
