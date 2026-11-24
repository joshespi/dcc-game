# Art pass follow-up refactors

Found during review of the sprite-atlas / teal-gold UI art pass (uncommitted at time of writing, 2026-11-24).

## 1. Shared UI palette

**Why:** The art pass swapped the purple UI theme for teal/gold by editing ~30 hex literals in place. The same values now repeat across scenes, so the next retheme will need the same scattered edits, and colors will drift.

**Where:**
- `src/scenes/UIScene.js` (most uses), `PauseScene.js`, `ClassSelectScene.js`, `DeathScene.js`, `IntroScene.js`, `CutsceneScene.js`, `GameScene.js` (speech bubble, boss card)
- Repeated values: panel bg `0x111d25`, row bg `0x192a32`, row hover/selected `0x253a43` / `0x34484f`, border `0x547780`, title gold `'#ffd592'`, body text `'#e0eae5'`, muted `'#a8c0bf'` / `'#94adae'` / `'#9cb4b5'`, stat label `'#c0d4d3'`

**Proposed approach:** Add `src/systems/Palette.js` (load it early in `src/loader.js`) exporting a global `UI_PALETTE = { panelBg, rowBg, rowHover, rowSelected, border, title, text, muted, ... }`. Keep numeric (Phaser fill) and string (text color) forms side by side, e.g. `panelBg: 0x111d25` and `title: '#ffd592'`. Replace literals scene by scene.

**Risks / open questions:**
- Near-duplicate mutes (`#94adae` / `#9cb4b5` / `#a8c0bf`): merge them, or keep them distinct on purpose?
- Leftover purple values still exist (e.g. inventory tab text `#776699`, hotlist slot strokes `0x8866cc`). Retheme them now or leave them?

**Suggested scope:** In: UI chrome colors (panels, rows, borders, titles, body text). Out: semantic gameplay colors (HP red, MP blue, rarity colors, damage float text).

## 2. Stop copying atlas frames into per-frame canvases

**Why:** `BootScene.create` draws every frame of the `art` atlas into its own `<canvas>` and registers each one as a texture so the old `SpriteGen` texture keys keep working. This holds a second copy of every sprite in memory, adds startup work, and makes each sprite its own texture (more texture swaps, worse batching).

**Where:** `src/scenes/BootScene.js` `create()`, plus every `add.image/sprite(x, y, '<key>')` and `setTexture('<key>')` call (Carl's `'carl_' + dir` sheets with frame numbers, Donut's frames, enemy/loot/decor keys).

**Proposed approach:** Reference atlas frames directly, `add.image(x, y, 'art', key)`, through a small helper (e.g. `Art.image(scene, x, y, key)`) to keep call sites short. The 48×48 multi-frame sheets (`carl_*`, `donut`) need either per-pose frames in `sprites.json` (e.g. `carl_down_0..4`) or Phaser animations built from those frames. Then remove the canvas loop and the `textures.remove('art')` call.

**Risks / open questions:**
- Code that reads `sprite.texture.key` (the boss portrait in `GameScene._checkBossRoomEntry`, playtest frame checks) would then read `'art'`. It needs to use `frame.name` instead.
- `sprites.json` frame layout may need regenerating from whatever tool produced it.
- Check whether `image-rendering` / filtering behaves the same for atlas frames as for standalone canvases.

**Suggested scope:** In: BootScene loading, texture key usage, Carl/Donut frame selection. Out: art changes, new animations.
