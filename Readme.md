# Viber27 · System Design Architecture Studio

An interactive 3D system design game built with Vite, TypeScript, and Three.js. It teaches architecture trade-offs through a 0 to 1M RPS progression and a broader scenario pool.

## Features

- Third-person 3D studio with a procedural engineer, animated workload, and responsive camera.
- Reference-style developer character and workstation with cap, t-shirt, desk, monitor, lamp, keyboard, mug, and typing animation.
- Right-middle character customizer for outfit, hair style, hair color, and skin tone.
- Six architecture layers and eleven core components.
- Eight-stage 0 to 1M RPS progression.
- Thirteen playable scenarios from System Design Primer and System Design Playground.
- Progressive hints with constraint, trade-off, and direction levels.
- Component knowledge, fix suggestions, connection advice, and flow health checks.
- Top-right GODMODE control that disables budget enforcement and forces an immediate system failure for testing.
- Budget enforcement, traffic simulation, p95 latency, success ratio, and Kafka queue state.
- Touch and mouse controls, Web Audio effects, and responsive HUD.
- Direct cable drawing from either node port with crosshair feedback.

## Scenario Pool

The scenario pool adapts content from:

- `donnemartin/system-design-primer`
- `JoaoGeraldes/system-design-playground`

Current scenarios:

- URL Shortener
- Too Many Users
- The DB Is Melting
- Reads vs Writes
- Slow Tasks
- Global Scale
- Twitter Timeline
- Query Cache
- Web Crawler
- Sales Rank
- Social Graph
- Scaling to Millions
- Mint Financial Ingestion

Scenario definitions live in `src/scenarios.ts`. Each scenario includes a traffic target, budget, available components, three progressive hints, solution notes, and source mapping.

## Architecture

```text
index.html             # App entry and HUD
src/
  constants.ts         # Layers, components, v1 stages
  scenarios.ts         # Primer and Playground scenario pool
  types.ts             # Shared domain types
  sim.ts               # Traffic, capacity, budget, stage and scenario state
  connection-advice.ts # Known bad connection rules
  flow-check.ts        # App-style topology health checks
  input.ts             # Pointer, drag, connection and palette input
  ui.ts                # HUD, hints, scenario picker, inspector and modals
  scene.ts             # Three.js scene and architecture board
  player.ts            # Procedural engineer
  logos.ts             # Component card rendering
  vfx.ts               # Traffic particles and effects
  style.css            # Responsive interface and animation styles
tests/
  sim.test.ts          # V1 simulation, budget and progression
  scenarios.test.ts    # Scenario pool and hint validation
  playground.test.ts   # Component knowledge, connection and flow checks
```

## Run

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

The development server defaults to `http://localhost:5173`.

## Hint Rules

Hints are intentionally progressive:

1. Constraint: identify the target, ratio, or bottleneck.
2. Trade-off: compare competing architecture decisions.
3. Direction: point toward the right kind of layer or path.

The full solution is kept in scenario solution notes and is not shown in hint text.

## Source Mapping

- Primer URL Shortener → `solutions/system_design/pastebin/README.md`
- Primer Twitter Timeline → `solutions/system_design/twitter/README.md`
- Primer Query Cache → `solutions/system_design/query_cache/README.md`
- Primer Web Crawler → `solutions/system_design/web_crawler/README.md`
- Primer Sales Rank → `solutions/system_design/sales_rank/README.md`
- Primer Social Graph → `solutions/system_design/social_graph/README.md`
- Primer Scaling AWS → `solutions/system_design/scaling_aws/README.md`
- Primer Mint → `solutions/system_design/mint/README.md`
- Playground Too Many Users → `src/content/templates/foundations/02-more-users.json`
- Playground DB Melting → `src/content/templates/foundations/04-database-bottleneck.json`
- Playground Reads vs Writes → `src/content/templates/04-reads-vs-writes.json`
- Playground Slow Tasks → `src/content/templates/05-slow-tasks.json`
- Playground Global Scale → `src/content/templates/11-global-scale.json`
