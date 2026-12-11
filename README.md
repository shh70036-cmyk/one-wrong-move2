# ONE WRONG MOVE — a Start Coding Club game

A first-person precision obstacle course inside the Start Coding Club **build
pipeline** — a giant industrial machine that compiles code. Six stages of
swinging hammers, drills, hydraulic presses, saw blades, lasers, flame jets,
crusher walls and a rising data flood. One wrong move = *build failed*.
Clear all six to **ship to production**.

## Play

The game is a static website (HTML + JavaScript ES modules, no build step).
Open it through a web server — browsers block ES modules on `file://`.

**Local (Windows, no installs needed):**

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

then open <http://localhost:8080> in Chrome, Edge or Firefox.

**Publish online (free) — any static host works:**

- **Netlify Drop:** drag this whole folder onto <https://app.netlify.com/drop>.
- **GitHub Pages:** push the folder to a repository → *Settings → Pages* →
  deploy from the `main` branch root.
- **itch.io:** zip the folder → new project → *HTML* → upload the zip →
  tick "This file will be played in the browser".

Desktop only — it needs a keyboard and a mouse (phones get a friendly notice).

## Controls

| Key | Action |
| --- | --- |
| WASD | move |
| Mouse | look |
| Space | jump (hold = higher, tap = short hop) |
| Shift | sprint |
| C | crouch · **Shift + C** while running = slide (stages 3–6) |
| R | respawn at last checkpoint |
| Esc | pause |
| F1 | debug panel (H hitboxes, G invincible, 0–9 teleport to checkpoint) |

## Stages

| # | Stage | New mechanics |
| - | ----- | ------------- |
| 1 | Hello World | movement, jumps, swinging hammers, @deprecated (collapsing) floors, floor blades |
| 2 | The Compiler | conveyor belts, drills, hydraulic presses |
| 3 | Stack Overflow | vertical tower climb, falling crates, pistons, crouch-slide |
| 4 | Memory Leak | rising data flood, dissolving floors, saw blades on rails |
| 5 | Firewall | lasers, flame jets, crusher walls |
| 6 | Production Deploy | everything, with timed deploy windows → the giant logo gate |

Each stage follows *introduce → test → twist → combine*, has 3–4 checkpoints,
and gold / silver / bronze medal times. Progress, best times and medals are
saved in the browser (localStorage).

## Challenge rules — how they are met

- **First-person only.** The camera is always the player's eyes; there is no
  body, no hands, no third-person view and no cutscene. (The title menu shows
  a slow fly-through of the level *behind* the menu.)
- **No music.** There are no audio files at all. Every sound is generated
  live with the Web Audio API from **filtered noise** — clanks, hiss, thuds,
  whooshes, grinding, crackle. The code contains **no oscillators**, so no
  tuned notes, melodies, chords or jingles can exist.
- **No characters.** No people, creatures, robots, faces, eyes or voices.
  Every trap is a plain machine; death is a stylised screen *glitch*.
- **Brand identity.** Official logo files in `assets/`, colours sampled from
  the logo (primary blue `#0310FF`, violet `#6D0ACB`, magenta `#D317DB`,
  dark `#0A0A12`, light `#F2F2F7`), Montserrat (headings) + JetBrains Mono
  (code text). Visual language: **magenta glow + hazard stripes = danger**,
  **blue = safe machine / checkpoint**, logo-topped checkpoints, COMMIT gates,
  logo banners in every stage and a giant logo gate at the end.

## Tech

Three.js (r170, via CDN import map) · custom kinematic first-person
controller (fixed 120 Hz physics, coyote time, jump buffering, variable jump,
step-up, moving-platform carrying, slide) · UnrealBloom + ACES tone mapping +
custom glitch shader · procedural canvas textures · Web Audio API.

```
index.html  style.css  serve.ps1
assets/          official Start Coding Club logos
src/main.js      boot, renderer, post-processing, game loop, state machine
src/config.js    brand colours, tuning, death messages
src/player.js    first-person controller + collision
src/physics.js   colliders, hitboxes, triggers
src/audio.js     procedural sound effects (no music)
src/traps/       one file per trap (14 types)
src/levels/      level1.js … level6.js (+ practice room) as data
src/levelLoader.js, decor.js, checkpoint.js, materials.js, ui.js, save.js …
```
