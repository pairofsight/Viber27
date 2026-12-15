import { LN, LX, LY, TY, UN } from './constants.ts';
import { renderNodeSvg } from './logos.ts';
import { BOARD_H, BOARD_W, clamp, type Game } from './sim.ts';
import type { NodeTypeId, SimEdge, SimNode } from './types.ts';
import type { VfxSystem } from './vfx.ts';

export const WORLD_SCALE = 1.45;
export const WORLD_W = BOARD_W * WORLD_SCALE;
export const WORLD_H = BOARD_H * WORLD_SCALE;
export const NODE_W = 152;
export const NODE_H = 74;

export type CanvasViewMode = 'iso' | 'flat';

export interface DraftWire {
  from: SimNode;
  boardX: number;
  boardY: number;
  snapNode: SimNode | null;
}

interface Pt {
  x: number;
  y: number;
}

interface WireCurve {
  p0: Pt;
  c1: Pt;
  c2: Pt;
  p3: Pt;
  mid: Pt;
  angleDeg: number;
  d: string;
}

type HealthTone = 'idle' | 'fine' | 'busy' | 'over';

function healthToneOf(u: number, active: boolean): HealthTone {
  if (!active) return 'idle';
  if (u > 0.95) return 'over';
  if (u >= 0.75) return 'busy';
  return 'fine';
}

function fmtRpsShort(rps: number): string {
  if (rps >= 1_000_000) return `${(rps / 1_000_000).toFixed(1)}M/s`;
  if (rps >= 1000) return `${(rps / 1000).toFixed(rps >= 10000 ? 0 : 1)}k/s`;
  return `${Math.round(rps)}/s`;
}

function cubicAt(p0: Pt, c1: Pt, c2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y,
  };
}

function cubicTangentAngle(p0: Pt, c1: Pt, c2: Pt, p3: Pt, t: number): number {
  const u = 1 - t;
  const dx =
    3 * u * u * (c1.x - p0.x) +
    6 * u * t * (c2.x - c1.x) +
    3 * t * t * (p3.x - c2.x);
  const dy =
    3 * u * u * (c1.y - p0.y) +
    6 * u * t * (c2.y - c1.y) +
    3 * t * t * (p3.y - c2.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

function computeWireCurve(ax: number, ay: number, bx: number, by: number, toCard = true): WireCurve {
  const dx = bx - ax;
  const dy = by - ay;
  const halfW = NODE_W / 2;
  const halfH = NODE_H / 2;
  const padOut = 4;
  const padIn = toCard ? 10 : 2;

  let p0: Pt;
  let p3: Pt;
  let c1: Pt;
  let c2: Pt;

  if (Math.abs(dx) >= Math.abs(dy) * 0.72) {
    const dir = dx >= 0 ? 1 : -1;
    p0 = { x: ax + dir * (halfW + padOut), y: ay };
    p3 = { x: bx - dir * (toCard ? halfW + padIn : 0), y: by };
    const span = Math.max(54, Math.abs(p3.x - p0.x) * 0.46);
    c1 = { x: p0.x + dir * span, y: p0.y };
    c2 = { x: p3.x - dir * span, y: p3.y };
  } else {
    const dirY = dy >= 0 ? 1 : -1;
    p0 = { x: ax, y: ay + dirY * (halfH + padOut) };
    p3 = { x: bx, y: by - dirY * (toCard ? halfH + padIn : 0) };
    const span = Math.max(46, Math.abs(p3.y - p0.y) * 0.48);
    c1 = { x: p0.x, y: p0.y + dirY * span };
    c2 = { x: p3.x, y: p3.y - dirY * span };
  }

  const mid = cubicAt(p0, c1, c2, p3, 0.5);
  const angleDeg = cubicTangentAngle(p0, c1, c2, p3, 0.5);
  const d = `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`;
  return { p0, c1, c2, p3, mid, angleDeg, d };
}

interface NodeDom {
  el: HTMLDivElement;
  badgeEl: HTMLSpanElement;
  rpsEl: HTMLSpanElement;
  utilEl: HTMLSpanElement;
  dotEl: HTMLSpanElement;
  barEl: HTMLDivElement;
  queueEl: HTMLSpanElement;
  sig: string;
}

interface EdgeSvg {
  group: SVGGElement;
  hitPath: SVGPathElement;
  casingPath: SVGPathElement;
  basePath: SVGPathElement;
  flowPath: SVGPathElement;
  badgeG: SVGGElement;
  badgeBg: SVGRectElement;
  badgeText: SVGTextElement;
  dirPoly: SVGPolygonElement;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, tag);
}

export class ArchitectureCanvas {
  readonly root: HTMLElement;
  private readonly viewport: HTMLDivElement;
  private readonly gridSvg: SVGSVGElement;
  private readonly gridRect: SVGRectElement;
  private readonly lanesLayer: HTMLDivElement;
  private readonly wiresSvg: SVGSVGElement;
  private readonly edgesLayer: SVGGElement;
  private readonly packetsLayer: SVGGElement;
  private readonly vfxLayer: SVGGElement;
  private readonly draftGroup: SVGGElement;
  private readonly draftPath: SVGPathElement;
  private readonly snapRing: SVGCircleElement;
  private readonly nodesLayer: HTMLDivElement;

  private readonly nodeMap = new Map<SimNode, NodeDom>();
  private readonly edgeMap = new Map<SimEdge, EdgeSvg>();
  private readonly packetPool: SVGCircleElement[] = [];
  private readonly sparkPool: SVGCircleElement[] = [];
  private readonly ringPool: SVGCircleElement[] = [];
  private readonly laneEls: HTMLDivElement[] = [];

  viewMode: CanvasViewMode = 'iso';
  panX = 0;
  panY = 0;
  zoom = 1;
  private fitDone = false;

  constructor(container: HTMLElement) {
    this.root = container;
    this.root.innerHTML = '';

    // Background drafting grid (edge-to-edge, synced with pan/zoom pattern transform)
    this.gridSvg = svgEl('svg');
    this.gridSvg.setAttribute('class', 'canvas-grid-svg');
    this.gridSvg.innerHTML = `
      <defs>
        <pattern id="grid-flat-minor" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" class="grid-minor-line"/>
        </pattern>
        <pattern id="grid-flat-major" width="120" height="120" patternUnits="userSpaceOnUse">
          <rect width="120" height="120" fill="url(#grid-flat-minor)"/>
          <path d="M 120 0 L 0 0 0 120" fill="none" class="grid-major-line"/>
        </pattern>
        <pattern id="grid-iso-minor" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="matrix(0.866 0.5 -0.866 0.5 0 0)">
          <path d="M 28 0 L 0 0 0 28" fill="none" class="grid-minor-line"/>
        </pattern>
        <pattern id="grid-iso-major" width="140" height="140" patternUnits="userSpaceOnUse" patternTransform="matrix(0.866 0.5 -0.866 0.5 0 0)">
          <rect width="140" height="140" fill="url(#grid-iso-minor)"/>
          <path d="M 140 0 L 0 0 0 140" fill="none" class="grid-major-line"/>
        </pattern>
        <radialGradient id="grid-fade" cx="50%" cy="50%" r="65%">
          <stop offset="55%" stop-color="white" stop-opacity="1"/>
          <stop offset="100%" stop-color="white" stop-opacity="0.1"/>
        </radialGradient>
        <mask id="grid-fade-mask">
          <rect width="100%" height="100%" fill="url(#grid-fade)"/>
        </mask>
      </defs>
    `;
    this.gridRect = svgEl('rect');
    this.gridRect.setAttribute('width', '100%');
    this.gridRect.setAttribute('height', '100%');
    this.gridRect.setAttribute('fill', 'url(#grid-iso-major)');
    this.gridRect.setAttribute('mask', 'url(#grid-fade-mask)');
    this.gridSvg.appendChild(this.gridRect);
    this.root.appendChild(this.gridSvg);

    // Transformable world stage
    this.viewport = document.createElement('div');
    this.viewport.className = 'canvas-viewport';
    this.root.appendChild(this.viewport);

    // Subtle tier lane headers
    this.lanesLayer = document.createElement('div');
    this.lanesLayer.className = 'canvas-lanes';
    for (let i = 0; i < 6; i++) {
      const lane = document.createElement('div');
      lane.className = 'canvas-lane';
      lane.style.left = `${LX[i] * WORLD_SCALE}px`;
      lane.innerHTML = `<span class="lane-idx">${i + 1}</span><span class="lane-name">${LN[i]}</span>`;
      this.lanesLayer.appendChild(lane);
      this.laneEls.push(lane);
    }
    this.viewport.appendChild(this.lanesLayer);

    // SVG layer for wires, arrows, animated dashes, packets & VFX
    this.wiresSvg = svgEl('svg');
    this.wiresSvg.setAttribute('class', 'canvas-wires-svg');
    this.wiresSvg.setAttribute('width', String(WORLD_W));
    this.wiresSvg.setAttribute('height', String(WORLD_H));
    this.wiresSvg.setAttribute('viewBox', `0 0 ${WORLD_W} ${WORLD_H}`);
    this.wiresSvg.innerHTML = `
      <defs>
        ${(['idle', 'fine', 'busy', 'over', 'selected', 'draft'] as const)
          .map(
            tone => `
          <marker id="arrow-${tone}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M 1.5 2 L 10 6 L 1.5 10 L 3.8 6 Z" class="wire-arrow-head ${tone}"/>
          </marker>`
          )
          .join('')}
      </defs>
    `;

    this.edgesLayer = svgEl('g');
    this.edgesLayer.setAttribute('class', 'edges-layer');
    this.packetsLayer = svgEl('g');
    this.packetsLayer.setAttribute('class', 'packets-layer');
    this.vfxLayer = svgEl('g');
    this.vfxLayer.setAttribute('class', 'vfx-layer');

    this.draftGroup = svgEl('g');
    this.draftGroup.setAttribute('class', 'draft-wire-group');
    this.draftGroup.style.display = 'none';
    this.draftPath = svgEl('path');
    this.draftPath.setAttribute('class', 'wire-draft');
    this.draftPath.setAttribute('marker-end', 'url(#arrow-draft)');
    this.snapRing = svgEl('circle');
    this.snapRing.setAttribute('class', 'wire-snap-target');
    this.snapRing.setAttribute('r', '15');
    this.snapRing.style.display = 'none';
    this.draftGroup.append(this.draftPath, this.snapRing);

    this.wiresSvg.append(this.edgesLayer, this.packetsLayer, this.vfxLayer, this.draftGroup);
    this.viewport.appendChild(this.wiresSvg);

    // Interactive HTML nodes layer
    this.nodesLayer = document.createElement('div');
    this.nodesLayer.className = 'canvas-nodes';
    this.viewport.appendChild(this.nodesLayer);

    // Pre-allocate packet, spark & ring pools for zero-GC 60fps updates
    for (let i = 0; i < 240; i++) {
      const c = svgEl('circle');
      c.setAttribute('class', 'wire-packet');
      c.style.display = 'none';
      this.packetsLayer.appendChild(c);
      this.packetPool.push(c);
    }
    for (let i = 0; i < 160; i++) {
      const s = svgEl('circle');
      s.setAttribute('class', 'vfx-spark');
      s.style.display = 'none';
      this.vfxLayer.appendChild(s);
      this.sparkPool.push(s);
    }
    for (let i = 0; i < 24; i++) {
      const r = svgEl('circle');
      r.setAttribute('class', 'vfx-ring');
      r.style.display = 'none';
      this.vfxLayer.appendChild(r);
      this.ringPool.push(r);
    }

    this.setViewMode('iso');
    this.fitToViewport();
  }

  setViewMode(mode: CanvasViewMode): void {
    this.viewMode = mode;
    this.root.dataset.view = mode;
    this.gridRect.setAttribute('fill', mode === 'iso' ? 'url(#grid-iso-major)' : 'url(#grid-flat-major)');
  }

  fitToViewport(game?: Game): void {
    const rect = this.root.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;

    let minX = 60;
    let maxX = WORLD_W - 60;
    let minY = 40;
    let maxY = WORLD_H - 40;

    if (game && game.N.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      for (const n of game.N) {
        const wx = n.x * WORLD_SCALE;
        const wy = n.y * WORLD_SCALE;
        minX = Math.min(minX, wx - NODE_W * 0.75);
        maxX = Math.max(maxX, wx + NODE_W * 0.75);
        minY = Math.min(minY, wy - NODE_H * 0.9);
        maxY = Math.max(maxY, wy + NODE_H * 0.9);
      }
      // Include gentle margin around the active topology
      minX = Math.min(minX, 60);
      maxX = Math.max(maxX, Math.min(WORLD_W - 60, maxX + 120));
      minY = Math.min(minY, 80);
      maxY = Math.max(maxY, WORLD_H - 80);
    }

    const spanW = Math.max(420, maxX - minX);
    const spanH = Math.max(320, maxY - minY);
    const padX = w < 720 ? 28 : 72;
    const padY = w < 720 ? 110 : 120;
    const nextZoom = clamp(Math.min((w - padX) / spanW, (h - padY) / spanH), 0.38, 1.15);

    this.zoom = nextZoom;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.panX = w / 2 - cx * this.zoom;
    this.panY = h / 2 - cy * this.zoom + (w < 720 ? 10 : 4);
    this.fitDone = true;
    this.applyTransform();
  }

  zoomAt(clientX: number, clientY: number, factor: number): void {
    const rect = this.root.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = (sx - this.panX) / this.zoom;
    const wy = (sy - this.panY) / this.zoom;
    const nextZoom = clamp(this.zoom * factor, 0.34, 1.85);
    this.zoom = nextZoom;
    this.panX = sx - wx * nextZoom;
    this.panY = sy - wy * nextZoom;
    this.applyTransform();
  }

  zoomByCenter(factor: number): void {
    const rect = this.root.getBoundingClientRect();
    this.zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  panBy(dx: number, dy: number): void {
    this.panX += dx;
    this.panY += dy;
    this.applyTransform();
  }

  screenToBoard(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.root.getBoundingClientRect();
    const wx = (clientX - rect.left - this.panX) / this.zoom;
    const wy = (clientY - rect.top - this.panY) / this.zoom;
    return { x: wx / WORLD_SCALE, y: wy / WORLD_SCALE };
  }

  boardToClient(boardX: number, boardY: number): { x: number; y: number } {
    const rect = this.root.getBoundingClientRect();
    return {
      x: rect.left + this.panX + boardX * WORLD_SCALE * this.zoom,
      y: rect.top + this.panY + boardY * WORLD_SCALE * this.zoom,
    };
  }

  getWireMidpointClient(edge: SimEdge): { x: number; y: number } {
    const curve = computeWireCurve(
      edge.a.x * WORLD_SCALE,
      edge.a.y * WORLD_SCALE,
      edge.b.x * WORLD_SCALE,
      edge.b.y * WORLD_SCALE,
      true
    );
    const rect = this.root.getBoundingClientRect();
    return {
      x: rect.left + this.panX + curve.mid.x * this.zoom,
      y: rect.top + this.panY + curve.mid.y * this.zoom,
    };
  }

  private applyTransform(): void {
    this.viewport.style.transform = `translate3d(${this.panX.toFixed(1)}px, ${this.panY.toFixed(1)}px, 0) scale(${this.zoom.toFixed(4)})`;
    // Sync grid pattern subtle parallax with pan
    const gx = (this.panX % (140 * this.zoom)).toFixed(1);
    const gy = (this.panY % (140 * this.zoom)).toFixed(1);
    this.gridSvg.style.backgroundPosition = `${gx}px ${gy}px`;
  }

  private createNodeDom(node: SimNode): NodeDom {
    const def = TY[node.t];
    const el = document.createElement('div');
    el.className = `arch-node cat-${def.category}`;
    el.dataset.nodeId = String(node.id);
    el.dataset.nodeType = node.t;
    el.style.setProperty('--node-accent', def.c);

    el.innerHTML = `
      <div class="arch-node-slab"></div>
      <div class="arch-node-body">
        <div class="arch-node-top">
          <span class="arch-node-ico">${renderNodeSvg(node.t)}</span>
          <div class="arch-node-titles">
            <strong class="arch-node-name">${def.n}</strong>
            <span class="arch-node-badge"></span>
          </div>
          <span class="arch-node-dot" title="Node status"></span>
        </div>
        <div class="arch-node-metrics">
          <span class="arch-node-rps">0/s</span>
          <span class="arch-node-util">0%</span>
        </div>
        <div class="arch-node-bar-track"><div class="arch-node-bar-fill"></div></div>
        <span class="arch-node-queue"></span>
      </div>
      <button type="button" class="arch-port port-in" data-port="in" data-node-id="${node.id}" title="Drag or tap to connect" aria-label="Input port for ${def.n}"></button>
      <button type="button" class="arch-port port-out" data-port="out" data-node-id="${node.id}" title="Drag or tap to connect" aria-label="Output port for ${def.n}"></button>
      <button type="button" class="arch-port port-top" data-port="top" data-node-id="${node.id}" title="Drag or tap to connect" aria-label="Top port for ${def.n}"></button>
      <button type="button" class="arch-port port-bottom" data-port="bottom" data-node-id="${node.id}" title="Drag or tap to connect" aria-label="Bottom port for ${def.n}"></button>
    `;

    this.nodesLayer.appendChild(el);
    const dom: NodeDom = {
      el,
      badgeEl: el.querySelector('.arch-node-badge')!,
      rpsEl: el.querySelector('.arch-node-rps')!,
      utilEl: el.querySelector('.arch-node-util')!,
      dotEl: el.querySelector('.arch-node-dot')!,
      barEl: el.querySelector('.arch-node-bar-fill')!,
      queueEl: el.querySelector('.arch-node-queue')!,
      sig: '',
    };
    this.nodeMap.set(node, dom);
    return dom;
  }

  private createEdgeSvg(): EdgeSvg {
    const group = svgEl('g');
    group.setAttribute('class', 'arch-wire-group');

    const hitPath = svgEl('path');
    hitPath.setAttribute('class', 'wire-hit');
    const casingPath = svgEl('path');
    casingPath.setAttribute('class', 'wire-casing');
    const basePath = svgEl('path');
    basePath.setAttribute('class', 'wire-base');
    const flowPath = svgEl('path');
    flowPath.setAttribute('class', 'wire-flow');

    const badgeG = svgEl('g');
    badgeG.setAttribute('class', 'wire-mid-badge');
    const badgeBg = svgEl('rect');
    badgeBg.setAttribute('rx', '9');
    badgeBg.setAttribute('ry', '9');
    badgeBg.setAttribute('height', '18');
    badgeBg.setAttribute('y', '-9');
    const dirPoly = svgEl('polygon');
    dirPoly.setAttribute('points', '-4,-3.5 4,0 -4,3.5');
    dirPoly.setAttribute('class', 'wire-mid-arrow');
    const badgeText = svgEl('text');
    badgeText.setAttribute('class', 'wire-mid-text');
    badgeText.setAttribute('y', '3.5');
    badgeG.append(badgeBg, dirPoly, badgeText);

    group.append(hitPath, casingPath, basePath, flowPath, badgeG);
    this.edgesLayer.appendChild(group);

    return { group, hitPath, casingPath, basePath, flowPath, badgeG, badgeBg, badgeText, dirPoly };
  }

  render(
    game: Game,
    vfx: VfxSystem,
    selectedNode: SimNode | null,
    selectedEdge: SimEdge | null,
    draft: DraftWire | null,
    linkFrom: SimNode | null
  ): void {
    if (!this.fitDone && this.root.clientWidth > 0) {
      this.fitToViewport(game);
    }

    // 1. Update lane unlocked state
    const unlockKeys = Object.keys(UN) as Array<Exclude<NodeTypeId, 'client'>>;
    for (let i = 0; i < 6; i++) {
      const open = i === 0 || unlockKeys.some(k => LY[k] === i && game.unlocked(k));
      this.laneEls[i].classList.toggle('locked', !open);
    }

    // 2. Sync Nodes
    const aliveNodes = new Set(game.N);
    for (const [node, dom] of this.nodeMap) {
      if (!aliveNodes.has(node)) {
        dom.el.remove();
        this.nodeMap.delete(node);
      }
    }

    const active = game.run && game.RR >= 1;
    for (const node of game.N) {
      const dom = this.nodeMap.get(node) ?? this.createNodeDom(node);
      const isSelected = node === selectedNode;
      const isLinking = node === linkFrom;
      const isSnap = draft?.snapNode === node;
      const tone = healthToneOf(node.u, active && (node.t === 'client' || node.L > 0));

      const wx = node.x * WORLD_SCALE;
      const wy = node.y * WORLD_SCALE;
      dom.el.style.transform = `translate3d(${(wx - NODE_W / 2).toFixed(1)}px, ${(wy - NODE_H / 2).toFixed(1)}px, 0)`;

      dom.el.classList.toggle('selected', isSelected);
      dom.el.classList.toggle('linking', isLinking);
      dom.el.classList.toggle('snap-target', isSnap);
      dom.el.dataset.tone = tone;

      const cap = game.capOf(node);
      const capLabel = Number.isFinite(cap) ? fmtRpsShort(cap) : 'entry';
      const badgeLabel = TY[node.t].sc
        ? `×${node.k}${node.big ? ' 4×⬆' : ''} · ${capLabel}`
        : node.t === 'client'
          ? `target ${fmtRpsShort(game.S.r)}`
          : capLabel;

      const loadVal = node.t === 'client' ? game.RR : node.L;
      const utilPct = node.t === 'client' ? (active ? Math.round(game.succ * 100) : 100) : Math.round(node.u * 100);
      const rpsText = active ? fmtRpsShort(loadVal) : '0/s';
      const utilText = node.t === 'client'
        ? (active ? `${utilPct}% ok` : 'ready')
        : (active && node.L > 0 ? `${utilPct}%` : 'idle');

      const sig = `${badgeLabel}|${rpsText}|${utilText}|${tone}|${node.q > 0 ? Math.round(node.q / 1000) : ''}`;
      if (dom.sig !== sig) {
        dom.sig = sig;
        dom.badgeEl.textContent = badgeLabel;
        dom.rpsEl.textContent = rpsText;
        dom.utilEl.textContent = utilText;
        dom.dotEl.dataset.tone = tone;
        const fillPct = node.t === 'client' ? (active ? 100 : 0) : clamp(node.u * 100, 0, 100);
        dom.barEl.style.width = `${fillPct.toFixed(0)}%`;
        dom.barEl.dataset.tone = tone;

        if (node.t === 'kafka' && node.q > 50) {
          dom.queueEl.textContent = `Q ${Math.round(node.q / 1000)}k`;
          dom.queueEl.style.display = 'inline-flex';
        } else {
          dom.queueEl.style.display = 'none';
        }
      }
    }

    // 3. Sync Wires & Arrows
    const aliveEdges = new Set(game.E);
    for (const [edge, vis] of this.edgeMap) {
      if (!aliveEdges.has(edge)) {
        vis.group.remove();
        this.edgeMap.delete(edge);
      }
    }

    const curves = new Map<SimEdge, WireCurve>();
    game.E.forEach((edge, idx) => {
      let vis = this.edgeMap.get(edge);
      if (!vis) {
        vis = this.createEdgeSvg();
        this.edgeMap.set(edge, vis);
      }
      vis.group.dataset.edgeIndex = String(idx);

      const curve = computeWireCurve(
        edge.a.x * WORLD_SCALE,
        edge.a.y * WORLD_SCALE,
        edge.b.x * WORLD_SCALE,
        edge.b.y * WORLD_SCALE,
        true
      );
      curves.set(edge, curve);

      const isSelected = edge === selectedEdge;
      const edgeActive = active && edge.f > 0;
      const tone: HealthTone | 'selected' = isSelected
        ? 'selected'
        : healthToneOf(edge.b.u, edgeActive);

      vis.hitPath.setAttribute('d', curve.d);
      vis.casingPath.setAttribute('d', curve.d);
      vis.basePath.setAttribute('d', curve.d);
      vis.flowPath.setAttribute('d', curve.d);

      vis.group.dataset.tone = tone;
      vis.group.classList.toggle('active', edgeActive);
      vis.group.classList.toggle('selected', isSelected);
      vis.basePath.setAttribute('marker-end', `url(#arrow-${tone})`);

      if (edgeActive) {
        const speedSec = clamp(2.1 - Math.log10(Math.max(10, edge.f)) * 0.34, 0.35, 1.9);
        vis.flowPath.style.animationDuration = `${speedSec.toFixed(2)}s`;
        vis.flowPath.style.display = '';
        const label = fmtRpsShort(edge.f);
        const pillW = Math.max(46, label.length * 7.2 + 22);
        vis.badgeG.style.display = '';
        vis.badgeG.setAttribute('transform', `translate(${curve.mid.x.toFixed(1)}, ${curve.mid.y.toFixed(1)})`);
        vis.badgeBg.setAttribute('x', String((-pillW / 2).toFixed(1)));
        vis.badgeBg.setAttribute('width', String(pillW.toFixed(1)));
        vis.dirPoly.setAttribute('transform', `translate(${(-pillW / 2 + 10).toFixed(1)}, 0) rotate(${curve.angleDeg.toFixed(1)})`);
        vis.badgeText.setAttribute('x', '5');
        vis.badgeText.textContent = label;
      } else {
        vis.flowPath.style.display = 'none';
        vis.badgeG.style.display = '';
        vis.badgeG.setAttribute('transform', `translate(${curve.mid.x.toFixed(1)}, ${curve.mid.y.toFixed(1)})`);
        vis.badgeBg.setAttribute('x', '-11');
        vis.badgeBg.setAttribute('width', '22');
        vis.dirPoly.setAttribute('transform', `translate(0, 0) rotate(${curve.angleDeg.toFixed(1)})`);
        vis.badgeText.textContent = '';
      }
    });

    // 4. Draft wire preview
    if (draft) {
      const targetX = draft.snapNode ? draft.snapNode.x * WORLD_SCALE : draft.boardX * WORLD_SCALE;
      const targetY = draft.snapNode ? draft.snapNode.y * WORLD_SCALE : draft.boardY * WORLD_SCALE;
      const draftCurve = computeWireCurve(
        draft.from.x * WORLD_SCALE,
        draft.from.y * WORLD_SCALE,
        targetX,
        targetY,
        Boolean(draft.snapNode)
      );
      this.draftGroup.style.display = '';
      this.draftPath.setAttribute('d', draftCurve.d);
      this.draftPath.classList.toggle('snapping', Boolean(draft.snapNode));
      if (draft.snapNode) {
        this.snapRing.style.display = '';
        this.snapRing.setAttribute('cx', draftCurve.p3.x.toFixed(1));
        this.snapRing.setAttribute('cy', draftCurve.p3.y.toFixed(1));
      } else {
        this.snapRing.style.display = 'none';
      }
    } else {
      this.draftGroup.style.display = 'none';
    }

    // 5. Animated traffic packets along active Bezier wires
    let pktIdx = 0;
    for (const p of vfx.packets) {
      if (pktIdx >= this.packetPool.length) break;
      const curve = curves.get(p.e);
      if (!curve) continue;
      const pt = cubicAt(curve.p0, curve.c1, curve.c2, curve.p3, clamp(p.t, 0, 1));
      const c = this.packetPool[pktIdx++];
      c.style.display = '';
      c.setAttribute('cx', pt.x.toFixed(1));
      c.setAttribute('cy', pt.y.toFixed(1));
      c.setAttribute('r', p.e.b.u > 0.95 ? '5.2' : '4.4');
      c.dataset.tone = healthToneOf(p.e.b.u, true);
    }
    for (let i = pktIdx; i < this.packetPool.length; i++) {
      if (this.packetPool[i].style.display !== 'none') {
        this.packetPool[i].style.display = 'none';
      }
    }

    // 6. Placement rings & failure/celebration sparks
    const ringCount = Math.min(vfx.rings.length, this.ringPool.length);
    for (let i = 0; i < ringCount; i++) {
      const r = vfx.rings[i];
      const el = this.ringPool[i];
      el.style.display = '';
      el.setAttribute('cx', (r.x * WORLD_SCALE).toFixed(1));
      el.setAttribute('cy', (r.y * WORLD_SCALE).toFixed(1));
      el.setAttribute('r', (r.r * WORLD_SCALE).toFixed(1));
      el.style.opacity = String(clamp(r.l, 0, 1));
    }
    for (let i = ringCount; i < this.ringPool.length; i++) {
      if (this.ringPool[i].style.display !== 'none') this.ringPool[i].style.display = 'none';
    }

    const sparkCount = Math.min(vfx.sparks.length, this.sparkPool.length);
    for (let i = 0; i < sparkCount; i++) {
      const s = vfx.sparks[i];
      const el = this.sparkPool[i];
      el.style.display = '';
      el.setAttribute('cx', (s.x * WORLD_SCALE).toFixed(1));
      el.setAttribute('cy', (s.y * WORLD_SCALE).toFixed(1));
      el.setAttribute('r', '4');
      el.setAttribute('fill', s.c);
      el.style.opacity = String(clamp(s.l, 0, 1));
    }
    for (let i = sparkCount; i < this.sparkPool.length; i++) {
      if (this.sparkPool[i].style.display !== 'none') this.sparkPool[i].style.display = 'none';
    }
  }
}
