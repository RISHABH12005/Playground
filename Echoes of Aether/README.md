# Echoes of Aether

**Shift time. Restore light.**

A cinematic single-player action-adventure puzzle-platformer, built with Google Playground. Traverse five fractured realms, switch between the present and ancient past, restore the Aether fragments, and face the Sovereign of Fractures.

[**Play online on Google Playground**](https://playground.google/game/6529125470691766868)

## Features

- **Echo Shift:** swap timelines to reveal alternate platforms, routes, gates and puzzle solutions.
- **Combat and exploration:** run, jump, dash, strike and cast Aether Pulse against fantasy enemies and guardians.
- **Environmental puzzles:** move monoliths, activate pressure plates, redirect prism beams, use timed pylons and ride moving lifts.
- **Progression:** recover five fragments, discover 15 optional relics, collect lore, earn medals and revisit completed realms.
- **Presentation:** layered 2.5D artwork, sprite animation, camera tracking, graphics quality options, audio controls, accessibility settings and landscape touch controls.
- **Save and retry:** checkpoint respawning, local progress, score deduplication and optional Assist Mode.

## Campaign

| Realm | Focus |
| --- | --- |
| Whispering Forest | Movement, exploration, monoliths and plates |
| Temple of Echoes | Timeline platforms and prism mechanisms |
| Crystal Depths | Wall kicks, vertical lifts and light puzzles |
| Broken Sky | Aerial navigation, moving platforms and Sky Colossus |
| Citadel of Eternity | Combined puzzles and the Sovereign of Fractures |

## Desktop controls

| Action | Keys |
| --- | --- |
| Move | A / D or Left / Right |
| Jump / double jump | Space, W or Up |
| Strike | J |
| Echo Shift | E |
| Dash | K |
| Aether Pulse | L (C / U alternatives) |
| Interact | F |
| Pause | P / menu |

Use the in-game Powers and Settings screens for supported alternate bindings, controller options and accessibility preferences.

## Technology

- React and TypeScript (TSX)
- HTML5 Canvas rendering and browser APIs
- Sprite sheets, layered environmental art and existing audio assets
- Vite / modern web tooling in the Playground build environment
- Browser local storage and Playground runtime helpers
- A dev-only deterministic regression suite

## Source layout

| File or directory | Purpose |
| --- | --- |
| index.tsx / App.tsx | React entry point, gameplay state, UI and loop |
| types.ts / constants.ts | Shared types, controls and configuration |
| levels.ts | Realm layouts, enemies, puzzles and guardians |
| puzzleLogic.ts | Puzzle, progression, reward and checkpoint helpers |
| renderWorld.ts | Canvas environments and effects |
| sprites.ts / SpriteRenderer.ts | Sprite configuration, rendering and animation |
| TouchControls.tsx | Touch interactions |
| PowerDemoPreview.tsx / RelicArt.tsx | Power demonstrations and relic art |
| assets/ | Exported graphics and original project audio |
| utils/ / utils.ts | Playground and runtime utilities |
| tests/regression.test.ts | Deterministic regression checks |
| playground_config.json / tsconfig.json | Exported platform and TypeScript configuration |

## Run and test

The published game is the easiest way to play: [open Echoes of Aether](https://playground.google/game/6529125470691766868).

This folder preserves the Google Playground export. It contains TypeScript source and assets, but the export does not include a standalone npm package manifest or HTML host entry. Its runtime and build configuration is supplied by Playground; a standalone local Vite host would require separate setup.

### Verification

- 29 deterministic regression cases executed against the corresponding export on Windows using a Node-based harness; all passed.
- Desktop campaign completed with all five Gold medals; the final Sovereign was defeated on Normal without a relic buff.
- Public listing launched successfully and loaded the first realm.
- Sustained gameplay FPS, physical controller input, audible output and mobile-device testing are not independently verified. The public deployment's exact revision identity has not been independently established.

## Credits

Game concept and project: Rishabh Jain. Created using Google Playground and AI-assisted development. Existing exported assets are included unchanged. See the repository's existing license and applicable platform or third-party asset terms.
