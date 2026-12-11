import { TY, ST, LX, LY, UN } from './constants.ts';
import { adviseConnection, type ConnectionAdvice } from './connection-advice.ts';
import { checkFlow, type FlowIssue } from './flow-check.ts';
import { findScenario } from './scenarios.ts';
import type { FixSuggestion, NodeTypeId, SimNode, SimEdge, Stage } from './types.ts';

export const BOARD_W = 960;
export const BOARD_H = 540;
export const KAFKA_QUEUE_MAX = 100000;

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

const isReadTarget = (x: SimNode): boolean =>
  x.t === 'db' ||
  x.t === 'rep' ||
  x.t === 'ch' ||
  x.t === 'cb' ||
  x.t === 'nosql' ||
  x.t === 'obj' ||
  x.t === 'search';

const isWriteTarget = (x: SimNode): boolean =>
  x.t === 'db' ||
  x.t === 'ch' ||
  x.t === 'cb' ||
  x.t === 'nosql' ||
  x.t === 'obj' ||
  x.t === 'search';

export interface GameCallbacks {
  /** A node or edge was just placed/connected; caller may draw a ripple and/or play a sound. */
  onPlace?: (x: number, y: number) => void;
  /** Lost a life but the game continues. */
  onLose?: (livesLeft: number) => void;
  /** Lost the last life; board will be reset on the next resetAfterGameOver() call. */
  onGameOver?: () => void;
  /** Stage was won. `last` is true on the final (1M RPS) stage. */
  onWinStage?: (stage: Stage, last: boolean) => void;
}

export interface QuickFixResult {
  ok: boolean;
  created?: SimNode;
  message: string;
}

/**
 * Capacity/flow simulation for the architecture-building game.
 * Framework-free by design: a renderer (three.js, canvas2d, or a test) drives it
 * by calling tick(dt) at a fixed step and reading the public fields back out.
 */
export class Game {
  N: SimNode[] = [];
  E: SimEdge[] = [];

  si = 0;
  S: Stage = ST[0];
  scenarioId: string | null = null;

  /** traffic ramp target / current / effective-after-spike-multiplier */
  tgt = 0;
  R = 0;
  RR = 0;

  tm = 0;
  private blk = 0;
  private acc = 0;

  lives = 3;
  sus = 0;
  bad = 0;
  won = false;
  run = false;
  godMode = false;

  succ = 1;
  lat = 0;
  cst = 0;

  private uid = 0;
  private cb: GameCallbacks;

  constructor(cb: GameCallbacks = {}) {
    this.cb = cb;
    this.initBoard();
  }

  get stageCount(): number {
    return this.scenarioId ? 1 : ST.length;
  }

  get stageIndex(): number {
    return this.si;
  }

  get scenarioTitle(): string {
    return this.scenarioId ? findScenario(this.scenarioId)?.title ?? 'Scenario' : 'V1.0 · 0→1M';
  }

  loadScenario(id: string): boolean {
    const scenario = findScenario(id);
    if (!scenario) return false;
    this.scenarioId = id;
    this.si = 0;
    this.S = scenario.stage;
    this.resetRuntime();
    this.lives = 3;
    this.initBoard();
    return true;
  }

  loadV1(): void {
    this.scenarioId = null;
    this.si = 0;
    this.S = ST[0];
    this.resetRuntime();
    this.lives = 3;
    this.initBoard();
  }

  // ---- board setup -------------------------------------------------------

  mk(t: NodeTypeId, y: number): SimNode {
    const node = this.tryMk(t, y);
    if (!node) throw new RangeError('Adding this node would exceed the stage budget.');
    return node;
  }

  tryMk(t: NodeTypeId, y: number): SimNode | null {
    if (!this.canAdd(t)) return null;
    const n: SimNode = {
      id: ++this.uid,
      t,
      x: LX[LY[t]],
      y: clamp(y, 60, BOARD_H - 60),
      born: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      k: 1,
      big: 0,
      L: 0,
      q: 0,
      r: 1,
      u: 0,
    };
    this.N.push(n);
    this.cst = this.totalCost();
    this.cb.onPlace?.(n.x, n.y);
    return n;
  }

  connect(a: SimNode, b: SimNode): SimEdge {
    const existing = this.E.find(e => e.a === a && e.b === b);
    if (existing) return existing;
    const e: SimEdge = { a, b, f: 0, born: typeof performance !== 'undefined' ? performance.now() : Date.now() };
    this.E.push(e);
    const bx = b.x - 66, by = b.y;
    this.cb.onPlace?.(bx, by);
    return e;
  }

  flipEdge(edge: SimEdge): boolean {
    if (!this.E.includes(edge) || edge.a.t === 'client') return false;
    const nextA = edge.b;
    const nextB = edge.a;
    if (this.E.some(e => e !== edge && e.a === nextA && e.b === nextB)) {
      this.removeEdge(edge);
      return true;
    }
    edge.a = nextA;
    edge.b = nextB;
    edge.f = 0;
    this.cb.onPlace?.((nextA.x + nextB.x) / 2, (nextA.y + nextB.y) / 2);
    return true;
  }

  initBoard(): void {
    this.N = [];
    this.E = [];
    this.mk('client', 270);
    this.mk('db', 270);
    this.cst = this.totalCost();
  }

  // ---- capacity / cost model ---------------------------------------------

  /** A DB without the right support in front of it loses capacity under hot-shard skew and circuit-breaker degradation. */
  private dbMod(n: SimNode): number {
    if (n.t !== 'db') return 1;
    let m = 1;
    if (this.S.skew && !this.E.some(e => e.b === n && e.a.t === 'ch')) m /= this.S.skew;
    if (this.S.deg && this.tm % 14 < 5) m *= this.S.deg;
    return m;
  }

  capOf(n: SimNode): number {
    const d = TY[n.t];
    return d.cap ? d.cap * (d.sc ? n.k : 1) * (n.big ? 4 : 1) * this.dbMod(n) : Infinity;
  }

  costOf(n: SimNode): number {
    const d = TY[n.t];
    return d.sc ? d.cost * n.k * (n.big ? 3.5 : 1) : d.cost;
  }

  canAdd(t: NodeTypeId): boolean {
    return this.godMode || this.totalCost() + TY[t].cost <= this.S.B;
  }

  unlocked(t: NodeTypeId): boolean {
    if (this.S.unlocks) return t === 'client' || this.S.unlocks.includes(t);
    return t === 'client' || this.si >= UN[t];
  }

  isFreshUnlock(t: NodeTypeId): boolean {
    return !this.scenarioId && t !== 'client' && this.si === UN[t] && this.si > 0;
  }

  connectionAdvice(a: SimNode, b: SimNode): ConnectionAdvice | undefined {
    return adviseConnection(a.t, b.t);
  }

  checkFlow(): FlowIssue[] {
    return checkFlow(this);
  }

  suggestFix(n: SimNode): FixSuggestion | undefined {
    return TY[n.t].fixes?.[0];
  }

  private openSlotY(type: NodeTypeId, preferredY: number): number {
    const x = LX[LY[type]];
    const candidates = [preferredY, 270, 150, 390, 100, 440, 200, 340];
    for (const y of candidates) {
      const clamped = clamp(y, 60, BOARD_H - 60);
      if (!this.N.some(n => n.x === x && Math.abs(n.y - clamped) < 76)) return clamped;
    }
    return clamp(preferredY + 76, 60, BOARD_H - 60);
  }

  applyQuickFix(node: SimNode, action?: FixSuggestion['action']): QuickFixResult {
    if (!this.N.includes(node)) {
      return { ok: false, message: 'Selected component is no longer on the board.' };
    }
    if (action === 'add-copy') {
      if (TY[node.t].sc) {
        const ok = this.trySetScale(node, node.k + 1, node.big);
        return ok
          ? { ok: true, message: `Added a copy of ${TY[node.t].n} (×${node.k}).` }
          : { ok: false, message: 'Budget limit reached while scaling.' };
      }
      if (!this.unlocked(node.t)) {
        return { ok: false, message: `${TY[node.t].n} is locked in this scenario.` };
      }
      const copy = this.tryMk(node.t, this.openSlotY(node.t, node.y + 85));
      if (!copy) return { ok: false, message: 'Budget limit reached.' };
      for (const edge of [...this.E]) {
        if (edge.b === node) this.connect(edge.a, copy);
        if (edge.a === node) this.connect(copy, edge.b);
      }
      return { ok: true, created: copy, message: `Added a wired copy of ${TY[node.t].n}.` };
    }

    if (action === 'scale') {
      if (!TY[node.t].sc) return { ok: false, message: `${TY[node.t].n} cannot be scaled vertically.` };
      const ok = node.big === 0 ? this.trySetScale(node, node.k, 1) : this.trySetScale(node, node.k + 1, 1);
      return ok
        ? { ok: true, message: `Scaled ${TY[node.t].n} up.` }
        : { ok: false, message: 'Budget limit reached while scaling up.' };
    }

    const spawnType: NodeTypeId | null =
      action === 'cache'
        ? 'redis'
        : action === 'replica'
          ? 'rep'
          : action === 'shard'
            ? (this.S.skew && !this.N.some(n => n.t === 'ch') ? 'ch' : null)
            : action === 'queue'
              ? 'kafka'
              : action === 'ratelimit'
                ? 'rl'
                : action === 'lb'
                  ? 'lb'
                  : null;

    if (action === 'shard' && !spawnType && TY[node.t].sc) {
      const ok = this.trySetScale(node, node.k + 1, node.big);
      return ok
        ? { ok: true, message: `Sharded ${TY[node.t].n} to ×${node.k}.` }
        : { ok: false, message: 'Budget limit reached while sharding.' };
    }

    if (!spawnType) return { ok: false, message: 'No automatic fix available for this action.' };
    if (!this.unlocked(spawnType)) {
      return { ok: false, message: `${TY[spawnType].n} is not unlocked in this scenario.` };
    }

    const created = this.tryMk(spawnType, this.openSlotY(spawnType, node.y));
    if (!created) return { ok: false, message: `Cannot add ${TY[spawnType].n}: budget limit reached.` };

    const apis = this.N.filter(n => n.t === 'api');
    const clients = this.N.filter(n => n.t === 'client');
    if (spawnType === 'redis' || spawnType === 'kafka') {
      for (const apiNode of apis) this.connect(apiNode, created);
      this.connect(created, node);
    } else if (spawnType === 'rep') {
      for (const apiNode of apis) this.connect(apiNode, created);
      for (const cache of this.N.filter(n => n.t === 'redis')) this.connect(cache, created);
    } else if (spawnType === 'ch') {
      for (const apiNode of apis) this.connect(apiNode, created);
      this.connect(created, node);
    } else if (spawnType === 'rl' || spawnType === 'lb') {
      for (const c of clients) this.connect(c, created);
      if (node.t === 'api' || node.t === 'lb') this.connect(created, node);
      else for (const apiNode of apis) this.connect(created, apiNode);
    }

    return { ok: true, created, message: `Added and wired ${TY[spawnType].n}.` };
  }

  trySetScale(n: SimNode, k: number, big: 0 | 1): boolean {
    if (!this.N.includes(n) || !TY[n.t].sc) return false;
    const nextK = Math.round(clamp(k, 1, 60));
    const nextCost = TY[n.t].cost * nextK * (big ? 3.5 : 1);
    const projectedCost = this.totalCost() - this.costOf(n) + nextCost;
    if (!this.godMode && projectedCost > this.S.B) return false;

    n.k = nextK;
    n.big = big;
    this.cst = projectedCost;
    return true;
  }

  private totalCost(): number {
    return this.N.reduce((total, node) => total + this.costOf(node), 0);
  }

  // ---- routing -------------------------------------------------------------

  private outs(n: SimNode): SimNode[] {
    return this.E.filter(e => e.a === n).map(e => e.b);
  }

  private go(a: SimNode, b: SimNode, r: number, d: number): void {
    const e = this.E.find(e => e.a === a && e.b === b);
    if (e) e.f += r;
    this.route(b, r, d + 1);
  }

  private spl(a: SimNode, l: SimNode[], r: number, d: number): void {
    if (l.length) l.forEach(b => this.go(a, b, r / l.length, d));
  }

  private route(n: SimNode, r: number, d: number): void {
    if (r < 1e-3 || d > 12) return;
    n.L += r;
    const o = this.outs(n);
    const t = n.t;
    const S = this.S;
    if (t === 'client') {
      this.spl(n, o.length > 1 && !o.some(x => x.t === 'lb' || x.t === 'dns') ? [o[0]] : o, r, d);
    } else if (t === 'dns') {
      this.spl(n, o, r, d);
    } else if (t === 'cdn') {
      const a = Math.min(r, this.RR * (S.s || 0)) * .9;
      this.acc += a;
      const objTargets = o.filter(x => x.t === 'obj');
      const otherTargets = o.filter(x => x.t !== 'obj');
      if (objTargets.length && otherTargets.length && S.s) {
        const staticMiss = Math.max(0, Math.min(r - a, this.RR * S.s * .1));
        this.spl(n, objTargets, staticMiss, d);
        this.spl(n, otherTargets, r - a - staticMiss, d);
      } else {
        this.spl(n, o, r - a, d);
      }
    } else if (t === 'rl') {
      const b = Math.min(r, this.RR * (S.b || 0));
      this.blk += b;
      this.spl(n, o, r - b, d);
    } else if (t === 'apigw' || t === 'lb') {
      this.spl(n, o, r, d);
    } else if (t === 'api') {
      const rd = r * S.rd, wr = r - rd;
      const rs = o.filter(x => x.t === 'redis');
      const kf = o.filter(x => x.t === 'kafka');
      const db = o.filter(isReadTarget);
      this.spl(n, rs.length ? rs : db, rd, d);
      this.spl(n, kf.length ? kf : db.filter(isWriteTarget), wr, d);
    } else if (t === 'worker') {
      const targets = o.filter(isWriteTarget);
      if (targets.length) this.spl(n, targets, r, d);
      else this.acc += r;
    } else if (t === 'redis') {
      const h = r * .8;
      this.acc += h;
      this.spl(n, o.filter(isReadTarget), r - h, d);
    } else if (t === 'kafka') {
      const f = Math.min(r, this.capOf(n));
      this.acc += r - f;
      const workers = o.filter(x => x.t === 'worker');
      this.spl(n, workers.length ? workers : o.filter(isWriteTarget), f, d);
    } else if (t === 'ch') {
      this.spl(n, o.filter(x => x.t === 'db' || x.t === 'nosql'), r, d);
    } else if (t === 'cb') {
      const f = S.deg && this.tm % 14 < 5 ? .25 : 1;
      this.acc += r * (1 - f);
      this.spl(n, o.filter(x => x.t === 'db' || x.t === 'rep' || x.t === 'ch' || x.t === 'nosql'), r * f, d);
    } else {
      this.acc += r;
    }
  }

  // ---- main loop -----------------------------------------------------------

  /** Advance the simulation by dt seconds. Call at a fixed step (e.g. 0.1s) for deterministic results. */
  tick(dt: number): void {
    this.tm += dt;
    this.R += (this.tgt - this.R) * Math.min(1, dt * 1.3);
    this.RR = this.R * (this.S.sp && this.tm % 14 < 6 ? this.S.sp : 1);

    this.N.forEach(n => (n.L = 0));
    this.E.forEach(e => (e.f = 0));
    this.blk = 0;
    this.acc = 0;

    const entry = this.N.find(n => n.t === 'client');
    if (entry && this.RR > 0) this.route(entry, this.RR, 0);

    let worstReliability = 1, peakUtil = 0, active = 0;
    for (const n of this.N) {
      const c = this.capOf(n);
      if (n.t === 'kafka') {
        n.q = clamp(n.q + (n.L - c) * dt, 0, KAFKA_QUEUE_MAX);
        n.r = n.q >= KAFKA_QUEUE_MAX ? Math.min(1, c / Math.max(n.L, 1)) : 1;
      } else {
        n.r = c === Infinity || n.L <= 0 ? 1 : Math.min(1, c / n.L);
      }
      n.u = c === Infinity ? 0 : n.L / c;
      if (n.L > 0) active++;
      worstReliability = Math.min(worstReliability, n.r);
      peakUtil = Math.max(peakUtil, n.u);
    }

    this.succ = Math.min(worstReliability, Math.min(1, this.acc / Math.max(1, this.RR - this.blk)));

    const hasEdgeGeo = this.N.some(n => (n.t === 'dns' || n.t === 'cdn') && n.L > 0);
    const geoMult = this.S.geo && !hasEdgeGeo ? this.S.geo : 1;
    this.lat = (18 + 4 * active + 70 * Math.min(peakUtil, 1) / (1 - Math.min(peakUtil, .96))) * geoMult;
    this.cst = this.N.reduce((a, n) => a + this.costOf(n), 0);

    if (this.run && this.R >= this.S.r * .98) {
      const budgetOk = this.godMode || this.cst <= this.S.B;
      if (this.succ >= .97 && budgetOk) this.sus += dt;
      else this.sus = Math.max(0, this.sus - dt);
      if (!this.godMode && this.succ < .5) {
        this.bad += dt;
        if (this.bad >= 3) {
          this.bad = 0;
          this.loseLife();
        }
      } else {
        this.bad = Math.max(0, this.bad - dt);
      }
    }
    if (this.run && !this.won && this.sus >= (this.S.sec || 8)) this.winStage();
  }

  // ---- state transitions -----------------------------------------------------

  private loseLife(): void {
    if (this.godMode) return;
    this.lives--;
    if (this.lives <= 0) {
      this.run = false;
      this.tgt = 0;
      this.cb.onGameOver?.();
    } else {
      this.cb.onLose?.(this.lives);
    }
  }

  private winStage(): void {
    this.won = true;
    this.run = false;
    const last = this.scenarioId !== null || this.si === ST.length - 1;
    this.cb.onWinStage?.(this.S, last);
  }

  /** Call after the player dismisses the "stage cleared" screen. */
  advanceStage(): void {
    if (!this.won) return;
    if (this.scenarioId) {
      this.loadScenario(this.scenarioId);
      return;
    }
    const last = this.si === ST.length - 1;
    this.si = last ? 0 : this.si + 1;
    this.S = ST[this.si];
    this.resetRuntime();
    this.initBoard();
  }

  /** Call after the player dismisses the "system crashed" screen. */
  resetAfterGameOver(): void {
    if (this.scenarioId) this.loadScenario(this.scenarioId);
    else this.loadV1();
  }

  startTraffic(): boolean {
    if (!this.godMode && this.totalCost() > this.S.B) return false;
    this.run = true;
    this.won = false;
    this.sus = 0;
    this.bad = 0;
    this.tgt = this.S.r;
    return true;
  }

  stopTraffic(): void {
    this.run = false;
    this.tgt = 0;
    this.sus = 0;
    this.bad = 0;
  }

  toggleGodMode(): boolean {
    this.godMode = !this.godMode;
    this.bad = 0;
    this.cst = this.totalCost();
    return this.godMode;
  }

  private resetRuntime(): void {
    this.tgt = 0;
    this.R = 0;
    this.RR = 0;
    this.tm = 0;
    this.blk = 0;
    this.acc = 0;
    this.run = false;
    this.won = false;
    this.sus = 0;
    this.bad = 0;
    this.succ = 1;
    this.lat = 0;
  }

  removeNode(n: SimNode): void {
    this.N = this.N.filter(x => x !== n);
    this.E = this.E.filter(e => e.a !== n && e.b !== n);
    this.cst = this.totalCost();
  }

  removeEdge(e: SimEdge): void {
    this.E = this.E.filter(x => x !== e);
  }
}
