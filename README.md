# THUNDERBALL! (1979) — Magnavox Odyssey² Tribute
https://jpleschar.github.io/thunderball-recreation/

An unofficial browser-based pinball recreation inspired by **Thunderball!** (1979) for the Magnavox Odyssey², built with vanilla HTML5 Canvas, CSS3, JavaScript, and the Web Audio API.

## Features

- **Classic Pinball Mechanics:** Plunger launch, left/right flippers, pop bumpers, slingshots, top rollover lanes with all-lit bonus scoring, and 3-ball gameplay.
- **Odyssey²-Inspired Retro Aesthetic:** Blocky grid backdrop, scanline styling, high-contrast colors, and synthesized square/sawtooth sound effects via the Web Audio API.
- **Local High Score Persistence:** Saves your high score automatically in `localStorage`.
- **Keyboard & Touch Controls:** Playable with keyboard shortcuts or on-screen buttons.
- **Progressive Web App (PWA):** Installable on supported desktop and mobile devices with offline caching via `service-worker.js` and `manifest.json`.

## Controls

| Action | Keyboard | On-Screen / Touch |
| :--- | :--- | :--- |
| **Start / Restart** | `Space` (or click overlay) | Tap overlay or **PLUNGER** |
| **Charge & Launch Plunger** | Hold `Space` or `Down Arrow`, then release | Hold & release **PLUNGER** |
| **Left Flipper** | `Z` or `Left Arrow` | **LEFT FLIPPER** |
| **Right Flipper** | `M` or `Right Arrow` | **RIGHT FLIPPER** |

## Project Structure

```text
├── index.html          # Game layout, scoreboard, canvas, and PWA tags
├── style.css           # CRT-styled container, scanlines, and button styles
├── script.js           # Physics loop, collision detection, scoring, and Web Audio synth
├── manifest.json       # PWA metadata and app icons
├── service-worker.js   # Offline asset caching for GitHub Pages
├── icon-192.png        # 192x192 PWA icon (add to repo root)
└── icon-512.png        # 512x512 PWA icon (add to repo root)
```
### Disclaimer
This is an unofficial fan tribute and is not affiliated with or endorsed by Magnavox or Philips.
