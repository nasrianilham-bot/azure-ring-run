# Azure Ring Run

A complete, original flight game that plays offline in a desktop browser
from its own static files. Thread 12 golden rings over a procedurally
built island before the clock runs out, chain rings to build your combo,
and mind the mountains.

![Chase view with the next ring ahead](screenshots/01-chase-ring-ahead.png)

## Play

Open `game/index.html` in desktop Chrome. No network requests, no build
step, no assets to download — the bundled game is in `game/bundle.js`.

## Controls

| Input | Action |
|---|---|
| Mouse | Steer (bank and pitch) |
| `W` / `S` | Throttle up / down |
| `A` / `D` or arrow keys | Bank and pitch |
| `Space` | Boost |
| `C` | Chase / cockpit camera |
| `R` | Restart |
| `P` | Pause |
| `M` | Mute |

## Features

- Chase and cockpit cameras over a recognisable island: mountains, pine
  forests, coastal villages, a lit runway, ocean and drifting clouds.
- A procedurally built propeller aircraft with spinning propeller,
  navigation lights and banking flight model with stall sink.
- 12-ring course with a pulsing target ring, light beacon, on-screen
  marker with distance, combo scoring and time bonuses.
- Full HUD: score, rings, time, combo, artificial horizon, altitude,
  airspeed, heading and a live island minimap.
- Terrain and water collision, crash / time-up / course-clear states,
  speed streaks at boost, and procedural engine and chime audio
  (WebAudio, no audio files).
- Deterministic screenshot poses for review: `game/index.html?shot=1`
  through `?shot=4`.

## Screenshots

| | |
|---|---|
| ![Threading the ring](screenshots/02-threading-the-ring.png) | ![Boost over the coast](screenshots/03-boost-over-coast.png) |
| ![Island and runway](screenshots/04-island-and-runway.png) | |

Screenshots are real renders of the game's own code, taken in headless
Chrome at 1600×900 with the `?shot=` poses above.

## Source layout

- `game/index.html` — page, HUD and styles.
- `game/bundle.js` — the playable bundle (game + Three.js, minified).
- `src/game.js` — readable game source (also copied to `game/game.js`).
- `main.ts` — Node 22 entry point: verifies the deliverable files and
  writes `dossier.json` with their sizes and SHA-256 hashes.
- `screenshots/` — 4 real gameplay renders.

Rebuild the bundle with `npm install && npm run build`
(Three.js + esbuild as dev dependencies; the shipped game itself needs
neither at runtime).

## Originality and licence

All art, terrain, aircraft, names and sounds are original and generated
in code for this entry; nothing is copied from a commercial game.
Released under the MIT licence (see `LICENSE`). Three.js is MIT-licensed
by its authors and is bundled into `game/bundle.js`.
