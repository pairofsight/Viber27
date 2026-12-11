import { LX, LY, TY } from './constants.ts';
import {
  findSnapTarget,
  hitEdgeAt,
  hitPortAt,
  resolveEdgeDirection,
  type PortSide,
} from './connection.ts';
import { audio } from './audio.ts';
import type { DraftLink, StudioScene } from './scene.ts';
import { BOARD_H, clamp, type Game } from './sim.ts';
import type { NodeTypeId, SimEdge, SimNode } from './types.ts';

export interface InputCallbacks {
  onSelect: (node: SimNode | null) => void;
  onSelectEdge: (edge: SimEdge | null) => void;
  onToast: (html: string) => void;
  onEdgeAdvice: (edge: SimEdge, problem: string, suggestion: string, flip: boolean) => void;
}

export class InputController {
  selected: SimNode | null = null;
  selectedEdge: SimEdge | null = null;
  hoveredNode: SimNode | null = null;
  hoveredPort: { node: SimNode; side: PortSide } | null = null;
  hoveredEdge: SimEdge | null = null;
  linkFrom: SimNode | null = null;
  draftLink: DraftLink | null = null;

  private movingNode: { node: SimNode; dy: number } | null = null;
  private draggingType: NodeTypeId | null = null;
  private ghostEl: HTMLDivElement | null = null;
  private portPressStart: { x: number; y: number; node: SimNode; side: PortSide } | null = null;

  constructor(
    private readonly game: Game,
    private readonly studio: StudioScene,
    private readonly paletteEl: HTMLElement,
    private readonly cb: InputCallbacks
  ) {
    this.bindCanvas();
    this.bindPalette();
    this.bindGlobal();
  }

  private hitNode(x: number, y: number): SimNode | undefined {
    return this.game.N.find(n => Math.abs(x - n.x) <= 76 && Math.abs(y - n.y) <= 42);
  }

  private addInOpenSlot(type: NodeTypeId): void {
    const x = LX[LY[type]];
    for (const y of [270, 150, 390, 110, 430, 190, 350]) {
      if (!this.game.N.some(n => n.x === x && Math.abs(n.y - y) < 90)) {
        const created = this.game.tryMk(type, y);
        if (created) this.select(created);
        else this.cb.onToast('This component cannot be added because the budget limit was reached.');
        return;
      }
    }
    const created = this.game.tryMk(type, 270);
    if (created) this.select(created);
    else this.cb.onToast('This component cannot be added because the budget limit was reached.');
  }

  select(node: SimNode | null): void {
    if (!node) this.clearLinkMode();
    this.selected = node;
    if (node) this.selectEdge(null);
    this.cb.onSelect(node);
  }

  selectEdge(edge: SimEdge | null): void {
    this.selectedEdge = edge;
    if (edge) {
      this.selected = null;
      this.clearLinkMode();
      this.cb.onSelect(null);
    }
    this.cb.onSelectEdge(edge);
  }

  startLinkFrom(node: SimNode): void {
    if (!this.game.N.includes(node)) return;
    this.linkFrom = node;
    this.select(node);
    this.studio.renderer.domElement.classList.add('connection-mode');
    this.cb.onToast(`Wiring from <b>${TY[node.t].n}</b> — click any target component.`);
  }

  private clearLinkMode(): void {
    this.linkFrom = null;
    this.studio.renderer.domElement.classList.remove('connection-mode');
  }

  connectPair(source: SimNode, target: SimNode): boolean {
    if (source === target || target.t === 'client') {
      this.cb.onToast(
        target.t === 'client'
          ? 'The Users node cannot be a connection target.'
          : 'Select a different target component.'
      );
      return false;
    }
    if (this.game.E.some(edge => edge.a === source && edge.b === target)) {
      this.cb.onToast('This connection already exists.');
      return false;
    }
    const edge = this.game.connect(source, target);
    audio.play('link');
    const advice = this.game.connectionAdvice(source, target);
    if (advice) {
      this.cb.onEdgeAdvice(edge, advice.problem, advice.suggestion, Boolean(advice.flip));
    } else {
      this.cb.onToast(`Connected: <b>${TY[source.t].n}</b> → <b>${TY[target.t].n}</b>`);
    }
    return true;
  }

  private moveGhost(clientX: number, clientY: number): void {
    if (!this.ghostEl) return;
    this.ghostEl.style.left = `${clientX}px`;
    this.ghostEl.style.top = `${clientY}px`;
  }

  private updateHover(pt: { x: number; y: number }): void {
    const portHit = hitPortAt(this.game.N, pt.x, pt.y);
    const nodeHit = portHit?.node ?? this.hitNode(pt.x, pt.y) ?? null;
    const edgeHit = !portHit && !nodeHit ? hitEdgeAt(this.game.E, pt.x, pt.y) : null;

    this.hoveredPort = portHit;
    this.hoveredNode = nodeHit;
    this.hoveredEdge = edgeHit;

    const canvas = this.studio.renderer.domElement;
    canvas.classList.toggle('port-hover', Boolean(portHit));
    canvas.classList.toggle('node-hover', Boolean(!portHit && nodeHit));
    canvas.classList.toggle('edge-hover', Boolean(edgeHit));
  }

  private bindCanvas(): void {
    const canvas = this.studio.renderer.domElement;

    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      const portHit = hitPortAt(this.game.N, pt.x, pt.y);
      const hit = portHit?.node ?? this.hitNode(pt.x, pt.y);

      if (this.linkFrom) {
        const source = this.linkFrom;
        this.clearLinkMode();
        if (hit && hit !== source) {
          const ok = this.connectPair(source, hit);
          this.select(ok ? hit : source);
        } else {
          this.select(source);
          this.cb.onToast(hit === source ? 'Connection mode closed.' : 'Connection cancelled.');
        }
        return;
      }

      // Shift + Click connects immediately from currently selected node
      if (e.shiftKey && hit && this.selected && hit !== this.selected) {
        const dir =
          hit.t === 'client'
            ? { source: hit, target: this.selected }
            : { source: this.selected, target: hit };
        this.connectPair(dir.source, dir.target);
        this.select(hit);
        return;
      }

      if (portHit) {
        this.portPressStart = {
          x: e.clientX,
          y: e.clientY,
          node: portHit.node,
          side: portHit.side,
        };
        this.draftLink = {
          from: portHit.node,
          x: pt.x,
          y: pt.y,
          fromPort: portHit.side,
          snap: null,
        };
        canvas.classList.add('connection-mode');
        return;
      }

      if (hit) {
        this.select(hit);
        this.movingNode = { node: hit, dy: pt.y - hit.y };
        return;
      }

      const edgeHit = hitEdgeAt(this.game.E, pt.x, pt.y);
      if (edgeHit) {
        if (this.selectedEdge === edgeHit) {
          this.game.removeEdge(edgeHit);
          this.selectEdge(null);
          audio.play('unlink');
          this.cb.onToast('Connection disconnected.');
        } else {
          this.selectEdge(edgeHit);
        }
        return;
      }

      this.select(null);
      this.selectEdge(null);
    });

    canvas.addEventListener('pointermove', e => {
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      if (this.draftLink) {
        this.draftLink.x = pt.x;
        this.draftLink.y = pt.y;
        this.draftLink.snap = findSnapTarget(
          this.game.N,
          this.game.E,
          this.draftLink.from,
          this.draftLink.fromPort,
          pt.x,
          pt.y
        );
      }
      if (this.movingNode) {
        this.movingNode.node.y = clamp(pt.y - this.movingNode.dy, 60, BOARD_H - 60);
      }
      this.updateHover(pt);
    });

    canvas.addEventListener('pointerup', e => {
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      if (this.draftLink) {
        const snap =
          this.draftLink.snap ??
          findSnapTarget(
            this.game.N,
            this.game.E,
            this.draftLink.from,
            this.draftLink.fromPort,
            pt.x,
            pt.y
          );
        const dragDist = this.portPressStart
          ? Math.hypot(e.clientX - this.portPressStart.x, e.clientY - this.portPressStart.y)
          : 999;

        if (snap) {
          const dir = resolveEdgeDirection(this.draftLink.from, this.draftLink.fromPort, snap.node);
          if (dir) {
            this.connectPair(dir.source, dir.target);
            this.select(snap.node);
          }
        } else if (dragDist < 8 && this.portPressStart) {
          // Single tap on a port enters fast 2-tap link mode
          const tappedNode = this.portPressStart.node;
          this.draftLink = null;
          this.portPressStart = null;
          this.movingNode = null;
          this.startLinkFrom(tappedNode);
          return;
        }
        this.draftLink = null;
      }
      this.portPressStart = null;
      this.movingNode = null;
      canvas.classList.remove('connection-mode');
      this.updateHover(pt);
    });

    canvas.addEventListener('pointercancel', () => {
      this.draftLink = null;
      this.portPressStart = null;
      this.movingNode = null;
      canvas.classList.remove('connection-mode');
    });

    canvas.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.studio.zoomCamera(e.deltaY);
      },
      { passive: false }
    );

    canvas.addEventListener('dblclick', e => {
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      if (!this.hitNode(pt.x, pt.y) && !hitPortAt(this.game.N, pt.x, pt.y)) {
        this.studio.resetZoom();
      }
    });
  }

  private bindPalette(): void {
    this.paletteEl.addEventListener('pointerdown', e => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-t]');
      if (!btn) return;
      this.clearLinkMode();
      const type = btn.dataset.t as Exclude<NodeTypeId, 'client'>;
      if (!this.game.unlocked(type)) {
        this.cb.onToast('This component is not available in this scenario yet.');
        return;
      }
      if (!this.game.canAdd(type)) {
        this.cb.onToast('This component cannot be added because the budget limit was reached.');
        return;
      }
      this.draggingType = type;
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
      this.studio.setPointerParallax(e.clientX, e.clientY);
      this.moveGhost(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', e => {
      if (!this.draggingType) return;
      const type = this.draggingType;
      this.draggingType = null;
      this.ghostEl?.remove();
      this.ghostEl = null;

      if (e.target === this.studio.renderer.domElement) {
        const pt = this.studio.screenToBoard(e.clientX, e.clientY);
        const created = this.game.tryMk(type, pt.y);
        if (created) this.select(created);
        else this.cb.onToast('This component cannot be added because the budget limit was reached.');
      } else {
        this.addInOpenSlot(type);
      }
    });

    window.addEventListener('pointercancel', () => {
      if (!this.draggingType) return;
      this.draggingType = null;
      this.ghostEl?.remove();
      this.ghostEl = null;
    });

    window.addEventListener('keydown', e => {
      if (e.key === '0' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) {
        this.studio.resetZoom();
        return;
      }
      if (e.key === 'Escape') {
        this.clearLinkMode();
        this.draftLink = null;
        this.selectEdge(null);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
        if (this.selectedEdge) {
          this.game.removeEdge(this.selectedEdge);
          this.selectEdge(null);
          audio.play('unlink');
          return;
        }
        if (this.selected && this.selected.t !== 'client') {
          this.game.removeNode(this.selected);
          this.select(null);
        }
      }
    });
  }
}
