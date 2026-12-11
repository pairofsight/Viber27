# Viber 27 · System Design Studio TODO & Architecture Roadmap

Extracted from `donnemartin/system-design-primer` and `JoaoGeraldes/system-design-playground`, plus core engine, wiring UX, God Mode stability, and 3D workstation upgrades.

---

## 1. System Design Primer (`donnemartin/system-design-primer`) Integration

### 1.1 Scenario Pool Expansion & Content Depth
- [x] **Classic Primer Architectures (8 Scenarios)**:
  - [x] Pastebin / Bit.ly URL Shortener (`solutions/system_design/pastebin/README.md`) — read-heavy base62 redirects + async analytics.
  - [x] Twitter Timeline & Search (`solutions/system_design/twitter/README.md`) — fan-out on write vs fan-out on read + hybrid outlier handling + search indexing.
  - [x] Query Cache / Search Key-Value Store (`solutions/system_design/query_cache/README.md`) — cache-aside + TTL + stale data invalidation.
  - [x] Scalable Web Crawler (`solutions/system_design/web_crawler/README.md`) — frontier queue, worker pool, URL deduplication, object/search storage.
  - [x] Amazon Sales Rank (`solutions/system_design/sales_rank/README.md`) — event streaming + batch aggregation + ranking cache.
  - [x] Social Graph Search (`solutions/system_design/social_graph/README.md`) — graph traversal reads, caching hot paths, replica offload.
  - [x] Scaling to Millions on AWS (`solutions/system_design/scaling_aws/README.md`) — progressive bottleneck elimination from 1 box to CDN, LB, cache, replicas, sharding, async workers.
  - [x] Mint Financial Ingestion (`solutions/system_design/mint/README.md`) — async ingestion, idempotent extraction, categorization pipeline.
- [x] **Primer Core Principle Scenarios (4 Scenarios)**:
  - [x] Availability & Failover (`README.md#availability-patterns`) — eliminating single points of failure with active-active routing and redundant replicas.
  - [x] Caching Update Strategies (`README.md#when-to-update-the-cache`) — cache-aside vs write-through vs write-behind trade-offs.
  - [x] Asynchronism & Back Pressure (`README.md#back-pressure`) — queue buffering, consumer scaling, and graceful load shedding.
  - [x] Database Sharding, Federation & NoSQL (`README.md#sharding`) — splitting write load, consistent hashing, and non-relational throughput.
- [x] **Primer Study Guide / Knowledge Drawer**:
  - [x] Performance vs Scalability, Latency vs Throughput, CAP Theorem (CP vs AP).
  - [x] Consistency patterns (Weak, Eventual, Strong) and Availability nines (99.9% vs 99.99%).
  - [x] Cache update strategies (Cache-aside, Write-through, Write-behind, Refresh-ahead) and SQL vs NoSQL selection guide.
  - [x] Latency numbers every programmer should know & back-of-the-envelope reference.

### 1.2 Non-Spoiler Progressive Hint Rules
- [x] **Three-step Socratic Hint Ladder** on every stage and scenario (`constraint` -> `tradeoff` -> `direction`):
  - [x] Level 1 (`constraint`): State bottleneck symptom, RPS/read-write math, or failure mode without naming the answer.
  - [x] Level 2 (`tradeoff`): Frame competing engineering trade-offs (latency vs freshness, cost vs uptime, sync vs async).
  - [x] Level 3 (`direction`): Describe the architectural *role* needed on the path without naming exact component labels, UI buttons, or explicit wiring.
- [x] Automated test enforcement verifying neither `solution` terms nor direct component labels appear in hint text.

---

## 2. System Design Playground (`JoaoGeraldes/system-design-playground`) Knowledge & App Criteria

### 2.1 Component Knowledge & Real-World Samples
- [x] Plain-language knowledge cards (`what`, `why`, `analogy`, `examples`) across all architecture components.
- [x] Expand component pool with core Playground/Primer building blocks: `DNS`, `API Gateway`, `Worker Pool`, `NoSQL Store`, `Object Storage`, and `Search Index`.
- [x] Real-world config/metric/HTTP/table `samples` inside component knowledge (HTTP cache headers, Nginx upstream config, Redis hit/miss snippet, Kafka lag, Consistent Hash ring table, Circuit Breaker states).
- [x] Live node status diagnosis (`Idle`, `Fine`, `Busy`, `Too busy`) with plain-language utilization figures and excess load math.
- [x] Actionable one-click `Fix` buttons in the Inspector (`Add a copy`, `Scale up`, `Add Cache`, `Add Replica`, `Add Queue`) instead of passive text only.

### 2.2 App-Based Architecture Criteria & Scenarios
- [x] **System Design in a Nutshell** reference inside the Study Guide (constraints table, 5-question checklist before adding a component, clickable signal-to-scenario map, enduring trade-offs).
- [x] **Live Flow Check Panel** in the HUD:
  - [x] Real-time status pill (`Flow OK`, `tip`, `warning`, `broken`) updating as topology/load changes.
  - [x] Expandable diagnostic list covering missing entry points, unreachable data paths, orphaned nodes, overloaded bottlenecks, SPOFs, and bad wiring.
  - [x] One-click **"Show me"** focus button per issue and **"Flip ⇄"** button on backward connections.
- [x] **Connection Advice with One-Click Remediation**:
  - [x] Expanded rules (`any -> client`, `client -> data`, `client -> async/worker`, `data/async -> compute/routing`, `routing -> data`, `cache -> compute/routing`).
  - [x] Interactive advice banner offering one-click **Flip ⇄** (when reversible) and **Unplug ✕** actions.
- [x] **Playground Foundations & Templates (12 Scenarios)**:
  - [x] Foundations: Start Simple, Too Many Users, Stay Up, The DB Is Melting, Cost Control.
  - [x] Templates: Reads vs Writes, Slow Tasks, API Gateway & Rate Limits, Video Upload & CDN, Global Scale, Ride-Hailing Geo Sharding, Payments & Idempotent Retries.

---

## 3. Fast & Easy Connections (JS + CSS + 3D)
- [x] **Playground-style Port Dragging & Magnetic Snap**:
  - [x] Generous port hit-testing checked before node body drag so socket rims are easy to grab.
  - [x] Hovering a node reveals/highlights both ports; dragging a wire highlights all valid target ports and magnetically snaps onto any port or card body within `SNAP_RADIUS` with a pulsing target snap ring.
  - [x] Smart direction handling when dragging from input vs output ports.
- [x] **JS + CSS Fast Connection Layer**:
  - [x] Screen-projected HTML/CSS/SVG wire HUD overlay (`#wireHud`) for animated draft paths, pulsing snap ring, and floating cable quick-actions (`⇄ Flip`, `✕ Unplug`).
  - [x] Full Bezier curve hit-testing (`hitEdgeAt`) along the entire cable length.
  - [x] **Ultra-fast shortcuts**: click-port to click-target (2-tap), `Shift + Click` node to wire immediately from selection, and **1-click Quick Wire chips** inside the Inspector for nodes already on the board.

---

## 4. God Mode & Crash Prevention
- [x] **Top-right `GODMODE` toggle**:
  - [x] Disables budget enforcement (`canAdd`, `trySetScale`, `startTraffic`, `tick` stability budget check, HUD `UNLIMITED` display).
  - [x] Disables system failure (`loseLife` blocked, outage counter `bad` suppressed, `lives` protected at `∞`, `onGameOver` never triggered).
- [x] **Crash Fix**:
  - [x] Removed destructive `prepareSystemFailure()` / `restoreFromGodMode()` state mutations that caused `"System crashed"` on toggle.
  - [x] Verified toggling God Mode ON/OFF at any time (idle, running, over-budget, repeated rapid clicks) never crashes, resets the board, or wipes hint/scenario state.

---

## 5. 3D Developer Character, Workstation & Customizer
- [x] **Reference Character & Workstation Match**:
  - [x] Fixed backward 180-degree head rotation bug; oriented developer + desk in a clear 3/4 workstation pose against the 6 holographic architecture layers.
  - [x] Developer details: curved-brim cap with hair tufts underneath, over-ear studio headphones with boom mic, expressive eyes/brows/smile, customizable stubble beard, optional round glasses, `</>` chest-logo t-shirt, left-wrist smartwatch, cuffed jeans, grey/white sneakers with laces.
  - [x] Workstation details: ergonomic high-back chair with headrest and 5-star caster base, T-leg standing desk with cyan LED underglow, mechanical keyboard + mouse/pad + smartphone, open silver laptop, angled widescreen monitor, warm glowing articulated desk lamp, ceramic coffee mug.
  - [x] Dynamic live canvas screens on both widescreen monitor and laptop reflecting real-time RPS, success %, p95 latency, and deployment/alert status.
  - [x] Expressive animation states: coding (`busy`), coffee break (`coffee` holding mug), outage alert (`down`), and deploy cheer (`win`).
- [x] **Right-Middle Character Customizer**:
  - [x] Toggle button (`CHARACTER`) on right-middle edge opening customization controls for outfit, hair style, hair color, skin tone, beard, glasses, headset, view angle (`45° Right`, `Front`, `45° Left`), and pose/state.
