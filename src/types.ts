export type NodeTypeId =
  | 'client' | 'cdn' | 'rl' | 'lb' | 'api' | 'redis' | 'kafka' | 'ch' | 'cb' | 'db' | 'rep';

export interface NodeTypeDef {
  /** Display name shown in the UI */
  n: string;
  /** Emoji fallback (used before/without a vector logo) */
  e: string;
  /** Accent color, e.g. '#047857' */
  c: string;
  /** Monthly-ish cost unit counted against the stage budget */
  cost: number;
  /** Max throughput this node can sustain, per unit of k. Omitted = unlimited (e.g. clients). */
  cap?: number;
  /** 1 if the node is scalable (supports k horizontal copies and the "big" vertical boost) */
  sc?: 1;
}

export interface SimNode {
  id: number;
  t: NodeTypeId;
  x: number;
  y: number;
  born: number;
  /** horizontal scale factor (number of instances) */
  k: number;
  /** vertical-scale flag: 0 or 1 */
  big: 0 | 1;
  /** load routed into this node on the current tick */
  L: number;
  /** queue depth, used by kafka-like buffering nodes */
  q: number;
  /** reliability ratio this tick: min(1, capacity / load) */
  r: number;
  /** utilization this tick: load / capacity */
  u: number;
}

export interface SimEdge {
  a: SimNode;
  b: SimNode;
  /** flow carried on this edge during the current tick */
  f: number;
  born?: number;
}

export interface Stage {
  /** short category label, e.g. 'Sharding' */
  c: string;
  /** stage title shown in the brief card */
  t: string;
  /** stage description / objective */
  p: string;
  /** target RPS for this stage */
  r: number;
  /** fraction of traffic that is a read (vs. a write) */
  rd: number;
  /** cost budget for this stage */
  B: number;
  /** fraction of traffic that is malicious bot traffic (rate-limiter stages) */
  b?: number;
  /** fraction of traffic that is static content servable from a CDN */
  s?: number;
  /** traffic spike multiplier, active part of every 14s window (write-spike stage) */
  sp?: number;
  /** hot-shard skew: a DB without a Consistent Hash router in front loses capacity by this factor */
  skew?: number;
  /** circuit-breaker degradation: DB capacity multiplier during the bad part of every 14s window */
  deg?: number;
  /** seconds the success/budget condition must be sustained to win the stage (default 8) */
  sec?: number;
  /** hint text shown on demand */
  h: string;
  /** lesson / System Design Primer note shown on winning the stage */
  l: string;
}
