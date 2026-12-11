# Viber 27 · System Design Architecture Studio

An interactive 3D system design game built with Vite, TypeScript, and Three.js. It teaches distributed architecture trade-offs through an 8-stage `0 → 1M RPS` campaign and a 24-scenario pool adapted from `donnemartin/system-design-primer` and `JoaoGeraldes/system-design-playground`.

## Features

- **3D Developer Workstation Studio**: Stylized procedural engineer character and standing-desk workstation powered by Three.js Studio IBL (`RoomEnvironment`), `ACESFilmicToneMapping`, HDR `UnrealBloomPass`, `MeshPhysicalMaterial` (cloth sheen, cornea clearcoat, brushed aluminum), sculpted `RoundedBoxGeometry` / `LatheGeometry` / `TubeGeometry` props, eyelid blink, cursor gaze tracking, and rising coffee steam.
- **Dynamic Live Screens & Mood States**: Monitor and laptop displays render live telemetry (`RPS`, `OK %`, `p95`, status) and character animations transition smoothly between coding, coffee breaks, alerts, and deploy celebrations.
- **Right-Middle Character Customizer**: Customize outfit color, hair style (`Cap`, `Short`, `Curly`, `Long`), hair color, skin tone, beard, glasses, headset, camera angle (`45° Right`, `Front`, `45° Left`), and character pose/state.
- **17 Architecture Components Across 6 Layers**: `Users`, `Geo-DNS`, `CDN`, `Rate Limiter`, `API Gateway`, `Load Balancer`, `API Service`, `Worker Pool`, `Redis Cache`, `Message Queue`, `Consistent Hash`, `Circuit Breaker`, `Postgres SQL`, `Read Replica`, `NoSQL Store`, `Object Storage`, and `Search Index`.
- **24 Scenarios + V1.0 Campaign**: Classic interview architectures and core principles from System Design Primer plus Foundations and Templates from System Design Playground.
- **Non-Spoiler Progressive Hints**: Every stage and scenario provides a 3-step `Constraint → Trade-off → Direction` ladder without leaking direct component answers.
- **App-Grade Knowledge, Flow Check & One-Click Fixes**:
  - Top-right **Flow Check** pill & panel flagging broken paths, backward wires, SPOFs, and saturated tiers with one-click **Show me** and **Flip ⇄** actions.
  - **Study Guide (`📖 Guide`)** combining System Design in a Nutshell (checklist + clickable Signal-to-Scenario map) and Primer Core Reference (CAP theorem, caching strategies, Jeff Dean latency numbers, availability nines).
  - Inspector **Node Status Diagnosis**, **Quick Wire** 1-click board connection chips, **1-click Fix** buttons, and real-world config/metric samples.
- **Fast Magnetic Connections (JS + CSS + 3D)**: Drag from any port with magnetic snapping onto valid targets, 2-tap port-to-target wiring, `Shift + Click` instant wiring, full Bezier cable hit-testing, and a floating CSS cable pill (`⇄ Flip` · `✕ Unplug`).
- **Non-Crashing Top-Right `GODMODE`**: Disables budget enforcement (`UNLIMITED`) and prevents system failures/life loss (`∞`) safely at any time so you can experiment freely without crashes.

## Architecture

```text
index.html              # App entry, HUD, wire overlay, customizer, study guide modal
docs/TODO.md            # Roadmap extracted from Primer and Playground
src/
  types.ts              # Shared domain types
  constants.ts          # 6 layers, 17 components with samples/fixes, V1.0 stages
  scenarios.ts          # 24 Primer & Playground scenarios with non-spoiler hints
  knowledge.ts          # Nutshell & Primer Study Guide data
  sim.ts                # Capacity, routing, latency, budget, quick fixes, God Mode
  connection.ts         # Port hit-testing, magnetic snap, curve hit-testing
  connection-advice.ts  # Architectural wiring rules & flip advice
  flow-check.ts         # Live topology & saturation diagnostics
  status.ts             # Plain-language node status diagnosis
  input.ts              # Drag-drop, magnetic wire drawing, Shift+Click, hotkeys
  ui.ts                 # HUD, Flow Check, Study Guide, Inspector, Wire HUD, modals
  scene.ts              # Three.js holographic studio & board-to-screen projection
  player-options.ts     # Character customization options & station angles
  player.ts             # Procedural 3D developer, workstation, live dynamic screens
  logos.ts              # Vector SVG icons & 3D component card renderer
  vfx.ts                # Traffic packet trails, sparks, ripples
  audio.ts              # Web Audio sound effects
  main.ts               # App bootstrap and fixed-timestep simulation loop
tests/
  sim.test.ts           # V1.0 progression, budget & capacity tests
  scenarios.test.ts     # 24-scenario pool, non-spoiler hints & solvability tests
  playground.test.ts    # Knowledge, status, quick fixes, snap, flow check & God Mode tests
  player-options.test.ts# Character customization defaults & options tests
```

## Run

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```
