# GEM FORGE — TD Roguelite

A browser-based tower-defence + roguelite game inspired by GemCraft, built with **Phaser 3** and deployed on **Vercel** as a pure static site.

## Play online
Hosted at your Vercel domain — no install needed.

## Features
- **Procedural maps** — every run generates a unique random-walk path
- **6 gem types** — Fire · Lightning · Ice · Poison · Earth · Arcane, each with unique special effects (burn, chain, slow, poison stacks, armor-break, pure damage)
- **Gem grades 1–9** — create grade-1 gems with mana, combine same-type same-grade gems to upgrade
- **12 waves per run** — AI budget scales difficulty; boss every 3rd wave
- **God progression system** — earn XP each run, level up, allocate stat points permanently:
  - Power · Wisdom · Fortune · Swiftness · Endurance · Luck
- **Roguelite elements** — random map, free gem offer between waves, God bonuses carry over

## Tech stack
| Layer | Solution |
|-------|----------|
| Game engine | [Phaser 3.88](https://phaser.io) via jsDelivr CDN |
| Graphics | Procedural textures (Phaser `Graphics.generateTexture`) |
| Fonts | Google Fonts — Cinzel Decorative + Exo 2 |
| Persistence | `localStorage` for God stat save/load |
| Hosting | [Vercel](https://vercel.com) static site (zero build step) |

## Local development
Just open `index.html` in a browser (or serve with any static server):
```bash
npx serve .
# or
python -m http.server 8080
```

## Controls
| Action | Input |
|--------|-------|
| Create gem | Click gem button in sidebar |
| Place gem | Click empty tile on map |
| Select gem | Click placed gem |
| Remove gem | Right-click placed gem |
| Cancel | Escape |
| Combine gems | Place gem on same-type same-grade gem |
