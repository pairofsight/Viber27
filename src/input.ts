import { audio } from './audio.ts';
import type { ArchitectureCanvas, DraftWire } from './canvas.ts';
import { findSnapTarget } from './connection.ts';
import { LX, LY, TY } from './constants.ts';
import { BOARD_H, BOARD_W, clamp, type Game } from './sim.ts';
import type { NodeTypeId, SimEdge, SimNode } from './types.ts';

export interface InputCallbacks {
  onSelect: (node: SimNode | null) => void;
  onEdgeSelect?: (edge: SimEdge | null) => void;
  onToast: (html: string) => void;
  onToggleTraffic?: () => void;
  onResetBoard?: () => void;
}

export class InputController {
  selected: SimNode | null = null;
  selectedEdge: SimEdge | null = null;
  draftWire: DraftWire | null = null;
  linkFrom: SimNode | null = null;

  private movingNode: { node: SimNode; dx: number; dy: number } | null = null;
  private panning: { lastX: number; lastY: number } | null = null;
  private draggingType: NodeTypeId | null = null;
  private dragStartPos: { x: number; y: number } | null = null;
  private ghostEl: HTMLDivElement | null = null;

  constructor(
    private readonly game: Game,
    private readonly canvas: ArchitectureCanvas,
    private readonly paletteEl: HTMLElement,
    private readonly cb: InputCallbacks
  ) {
    this.bindCanvas();
    this.bindPalette();
    this.bindGlobal();
  }

  private addInOpenSlot(type: NodeTypeId): void {
    const x = LX[LY[type]];
    for (const y of [270, 155, 385, 95, 445, 210, 330]) {
      if (!this.game.N.some(n => Math.abs(n.x - x) < 90 && Math.abs(n.y - y) < 76)) {
        const created = this.game.tryMk(type, y, x);
        if (created) this.select(created);
        else this.cb.onToast('Budget limit reached — remove or downscale a tier first.');
        return;
      }
    }
    const created = this.game.tryMk(type, 270, x);
    if (created) this.select(created);
    else this.cb.onToast('Budget limit reached — remove or downscale a tier first.');
  }

  select(node: SimNode | null): void {
    if (!node) this.clearLinkMode();
    if (node) this.selectEdge(null);
    this.selected = node;
    this.cb.onSelect(node);
  }

  selectEdge(edge: SimEdge | null): void {
    this.selectedEdge = edge;
    this.cb.onEdgeSelect?.(edge);
  }

  connectNodes(source: SimNode, target: SimNode): boolean {
    const result = this.game.smartConnect(source, target);
    if (!result) return false;
    if (result.duplicate) {
      this.cb.onToast('These two components are already connected.');
      return false;
    }
    if (result.advice) {
      this.cb.onToast(`💡 ${result.advice.problem} <b>Tip:</b> ${result.advice.suggestion}`);
    } else if (result.flipped) {
      this.cb.onToast(
        `Connected: <b>${TY[result.edge.a.t].n}</b> → <b>${TY[result.edge.b.t].n}</b> (auto-oriented).`
      );
    }
    audio.play('link');
    this.select(result.edge.b);
    return true;
  }

  startLinkFrom(node: SimNode): void {
    if (!this.game.N.includes(node)) return;
    this.linkFrom = node;
    this.select(node);
    this.canvas.root.classList.add('connection-mode');
    this.cb.onToast(`Wiring from <b>${TY[node.t].n}</b> — click any target component (Esc to finish).`);
  }

  private clearLinkMode(): void {
    this.linkFrom = null;
    this.canvas.root.classList.remove('connection-mode');
  }

  private moveGhost(clientX: number, clientY: number): void {
    if (!this.ghostEl) return;
    this.ghostEl.style.left = `${clientX}px`;
    this.ghostEl.style.top = `${clientY}px`;
  }

  private findNodeById(id: number): SimNode | undefined {
    return this.game.N.find(n => n.id === id);
  }

  private bindCanvas(): void {
    const root = this.canvas.root;

    root.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.button !== 1) return;
      const target = e.target as HTMLElement | SVGElement;

      // Ignore clicks on floating canvas overlays (KPIs, zoom pill, legend)
      if (target instanceof Element && target.closest('.canvas-overlay-ui')) return;

      const portBtn = target instanceof Element ? target.closest<HTMLElement>('[data-port]') : null;
      const nodeEl = target instanceof Element ? target.closest<HTMLElement>('[data-node-id]') : null;
      const edgeGroup = target instanceof Element ? target.closest<SVGGElement>('[data-edge-index]') : null;

      // Pan with middle mouse button anywhere
      if (e.button === 1) {
        e.preventDefault();
        root.setPointerCapture(e.pointerId);
        this.panning = { lastX: e.clientX, lastY: e.clientY };
        return;
      }

      const pt = this.canvas.screenToBoard(e.clientX, e.clientY);

      // Port drag -> start wire (works from ANY port on ANY node, regardless of direction!)
      if (portBtn) {
        e.stopPropagation();
        const nodeId = Number(portBtn.dataset.nodeId);
        const hit = this.findNodeById(nodeId);
        if (!hit) return;

        if (this.linkFrom && this.linkFrom !== hit) {
          const src = this.linkFrom;
          this.clearLinkMode();
          this.connectNodes(src, hit);
          return;
        }

        root.setPointerCapture(e.pointerId);
        this.selectEdge(null);
        this.draftWire = { from: hit, boardX: pt.x, boardY: pt.y, snapNode: null };
        root.classList.add('connection-mode');
        return;
      }

      // Node interaction
      if (nodeEl) {
        const hit = this.findNodeById(Number(nodeEl.dataset.nodeId));
        if (!hit) return;

        if (this.linkFrom) {
          const src = this.linkFrom;
          this.clearLinkMode();
          if (hit !== src) {
            if (this.connectNodes(src, hit)) {
              this.linkFrom = hit;
              root.classList.add('connection-mode');
            }
          } else {
            this.select(hit);
          }
          return;
        }

        if (e.shiftKey && this.selected && this.selected !== hit) {
          this.connectNodes(this.selected, hit);
          return;
        }

        root.setPointerCapture(e.pointerId);
        this.select(hit);
        this.movingNode = { node: hit, dx: pt.x - hit.x, dy: pt.y - hit.y };
        return;
      }

      // Edge click
      if (edgeGroup) {
        const edge = this.game.E[Number(edgeGroup.dataset.edgeIndex)];
        if (edge) {
          if (e.shiftKey) {
            this.game.removeEdge(edge);
            this.selectEdge(null);
            audio.play('unlink');
          } else {
            this.select(null);
            this.selectEdge(edge);
            audio.play('pop');
          }
          return;
        }
      }

      // Empty background -> clear selection & start pan
      if (this.linkFrom) {
        this.clearLinkMode();
        this.cb.onToast('Connection mode closed.');
        return;
      }

      this.select(null);
      this.selectEdge(null);
      root.setPointerCapture(e.pointerId);
      this.panning = { lastX: e.clientX, lastY: e.clientY };
      root.classList.add('panning');
    });

    root.addEventListener('pointermove', e => {
      if (this.panning) {
        this.canvas.panBy(e.clientX - this.panning.lastX, e.clientY - this.panning.lastY);
        this.panning.lastX = e.clientX;
        this.panning.lastY = e.clientY;
        return;
      }

      const pt = this.canvas.screenToBoard(e.clientX, e.clientY);

      if (this.draftWire) {
        this.draftWire.boardX = pt.x;
        this.draftWire.boardY = pt.y;
        const snap = findSnapTarget(this.game.N, this.game.E, this.draftWire.from, pt.x, pt.y, 128);
        this.draftWire.snapNode = snap?.node ?? null;
      }

      if (this.movingNode) {
        this.movingNode.node.x = clamp(pt.x - this.movingNode.dx, 55, BOARD_W - 55);
        this.movingNode.node.y = clamp(pt.y - this.movingNode.dy, 55, BOARD_H - 55);
      }
    });

    root.addEventListener('pointerup', e => {
      if (this.panning) {
        this.panning = null;
        root.classList.remove('panning');
      }

      if (this.draftWire) {
        const pt = this.canvas.screenToBoard(e.clientX, e.clientY);
        const from = this.draftWire.from;

        // Check direct DOM hit or magnetic snap target
        const elUnder = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-node-id]');
        const directHit = elUnder ? this.findNodeById(Number(elUnder.dataset.nodeId)) : undefined;
        const snap = findSnapTarget(this.game.N, this.game.E, from, pt.x, pt.y, 128);
        const target = directHit && directHit !== from ? directHit : snap?.node;

        if (target && target !== from) {
          this.connectNodes(from, target);
        }
        this.draftWire = null;
        if (!this.linkFrom) root.classList.remove('connection-mode');
      }

      this.movingNode = null;
    });

    root.addEventListener('pointercancel', () => {
      this.draftWire = null;
      this.movingNode = null;
      this.panning = null;
      root.classList.remove('panning');
      if (!this.linkFrom) root.classList.remove('connection-mode');
    });

    root.addEventListener(
      'wheel',
      e => {
        if ((e.target as Element)?.closest('.canvas-overlay-ui')) return;
        e.preventDefault();
        const factor = Math.exp(-clamp(e.deltaY, -240, 240) * 0.0014);
        this.canvas.zoomAt(e.clientX, e.clientY, factor);
      },
      { passive: false }
    );

    root.addEventListener('dblclick', e => {
      const target = e.target as Element;
      if (target.closest('[data-node-id]') || target.closest('.canvas-overlay-ui')) return;
      this.canvas.fitToViewport(this.game);
    });
  }

  private bindPalette(): void {
    this.paletteEl.addEventListener('pointerdown', e => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-t]');
      if (!btn) return;
      this.clearLinkMode();
      const type = btn.dataset.t as Exclude<NodeTypeId, 'client'>;
      if (!this.game.unlocked(type)) {
        this.cb.onToast('This component unlocks in a later stage or case.');
        return;
      }
      if (!this.game.canAdd(type)) {
        this.cb.onToast('Budget limit reached — remove or downscale a component first.');
        return;
      }
      this.draggingType = type;
      this.dragStartPos = { x: e.clientX, y: e.clientY };
      this.ghostEl = document.createElement('div');
      this.ghostEl.className = 'gh';
      this.ghostEl.textContent = TY[type].n;
      document.body.appendChild(this.ghostEl);
      this.moveGhost(e.clientX, e.clientY);
    });
  }

  private bindGlobal(): void {
    window.addEventListener('pointerdown', () => audio.arm(), { once: true });

    window.addEventListener('pointermove', e => {
      this.moveGhost(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', e => {
      if (!this.draggingType) return;
      const type = this.draggingType;
      const start = this.dragStartPos;
      this.draggingType = null;
      this.dragStartPos = null;
      this.ghostEl?.remove();
      this.ghostEl = null;

      const movedDist = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) : 0;
      const canvasRect = this.canvas.root.getBoundingClientRect();
      const insideCanvas =
        e.clientX >= canvasRect.left &&
        e.clientX <= canvasRect.right &&
        e.clientY >= canvasRect.top &&
        e.clientY <= canvasRect.bottom;

      if (movedDist > 12 && insideCanvas) {
        const pt = this.canvas.screenToBoard(e.clientX, e.clientY);
        const created = this.game.tryMk(type, pt.y, pt.x);
        if (created) this.select(created);
        else this.cb.onToast('Budget limit reached — remove or downscale a component first.');
      } else {
        this.addInOpenSlot(type);
      }
    });

    window.addEventListener('pointercancel', () => {
      if (!this.draggingType) return;
      this.draggingType = null;
      this.dragStartPos = null;
      this.ghostEl?.remove();
      this.ghostEl = null;
    });

    window.addEventListener('keydown', e => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === '0' || e.key === 'f' || e.key === 'F') {
        this.canvas.fitToViewport(this.game);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        this.cb.onToggleTraffic?.();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        this.cb.onResetBoard?.();
        return;
      }
      if (e.key === 'Escape') {
        if (this.linkFrom) {
          this.clearLinkMode();
          this.cb.onToast('Connection mode closed.');
          return;
        }
        if (this.selectedEdge) {
          this.selectEdge(null);
          return;
        }
      }
      if ((e.key === 'c' || e.key === 'C') && this.selected && !this.linkFrom) {
        this.startLinkFrom(this.selected);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected && this.selected.t !== 'client') {
        this.game.removeNode(this.selected);
        this.select(null);
        audio.play('unlink');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedEdge) {
        this.game.removeEdge(this.selectedEdge);
        this.selectEdge(null);
        audio.play('unlink');
      }
    });
  }
}
