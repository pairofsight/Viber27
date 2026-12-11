import { LX, LY, TY } from './constants.ts';
import { portSideAt } from './connection.ts';
import { audio } from './audio.ts';
import type { DraftLink, StudioScene } from './scene.ts';
import { BOARD_H, clamp, type Game } from './sim.ts';
import type { NodeTypeId, SimNode } from './types.ts';
import { portIn, portOut } from './vfx.ts';

export interface InputCallbacks {
  onSelect: (node: SimNode | null) => void;
  onToast: (html: string) => void;
}

export class InputController {
  selected: SimNode | null = null;
  draftLink: DraftLink | null = null;

  private movingNode: { node: SimNode; dy: number } | null = null;
  private draggingType: NodeTypeId | null = null;
  private linkFrom: SimNode | null = null;
  private ghostEl: HTMLDivElement | null = null;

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

  /** Nearest valid target for a released cable, so a drop near a card still connects. */
  private snapTarget(x: number, y: number, from: SimNode, reach = 130): SimNode | undefined {
    let best: SimNode | undefined;
    let bestDistance = reach;
    for (const node of this.game.N) {
      if (node === from || node.t === 'client') continue;
      if (this.game.E.some(edge => edge.a === from && edge.b === node)) continue;
      const distance = Math.hypot(x - node.x, y - node.y);
      if (distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    return best;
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
    this.cb.onSelect(node);
  }

  startLinkFrom(node: SimNode): void {
    if (!this.game.N.includes(node)) return;
    this.linkFrom = node;
    this.select(node);
    this.studio.renderer.domElement.classList.add('connection-mode');
    this.cb.onToast(`Source: <b>${TY[node.t].n}</b>. Tap the target service now.`);
  }

  private clearLinkMode(): void {
    this.linkFrom = null;
    this.studio.renderer.domElement.classList.remove('connection-mode');
  }

  private moveGhost(clientX: number, clientY: number): void {
    if (!this.ghostEl) return;
    this.ghostEl.style.left = `${clientX}px`;
    this.ghostEl.style.top = `${clientY}px`;
  }

  private bindCanvas(): void {
    const canvas = this.studio.renderer.domElement;

    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      const hit = this.hitNode(pt.x, pt.y);

      if (this.linkFrom) {
        const source = this.linkFrom;
        this.clearLinkMode();
        if (hit && hit !== source && hit.t !== 'client') {
          if (this.game.E.some(edge => edge.a === source && edge.b === hit)) {
            this.cb.onToast('This connection already exists.');
            this.select(source);
            return;
          }
          const advice = this.game.connectionAdvice(source, hit);
          if (advice) {
            this.cb.onToast(`⚠️ ${advice.problem} <b>Suggestion:</b> ${advice.suggestion}`);
          }
          this.game.connect(source, hit);
          audio.play('link');
          this.select(hit);
          // Keep the cable source on the new node so a chain of links needs no extra clicks.
          this.linkFrom = hit;
          this.studio.renderer.domElement.classList.add('connection-mode');
          this.cb.onToast(
            `Link added: <b>${TY[source.t].n}</b> → <b>${TY[hit.t].n}</b>. Tap the next target, or press Esc.`
          );
        } else {
          this.select(source);
          this.cb.onToast(
            hit === source
              ? 'Connection mode closed.'
              : hit
                ? 'The user node cannot be a connection target.'
                : 'Connection cancelled.'
          );
        }
        return;
      }

      if (hit) {
        const fromPort = portSideAt(hit, pt.x, pt.y);
        if (fromPort) {
          this.draftLink = { from: hit, x: pt.x, y: pt.y, fromPort };
          this.studio.renderer.domElement.classList.add('connection-mode');
          return;
        }
        this.select(hit);
        this.movingNode = { node: hit, dy: pt.y - hit.y };
        return;
      }

      const edgeHit = this.game.E.find(edge => {
        const A = portOut(edge.a);
        const B = portIn(edge.b);
        return Math.hypot(pt.x - (A.x + B.x) / 2, pt.y - (A.y + B.y) / 2) <= 16;
      });
      if (edgeHit) {
        this.game.removeEdge(edgeHit);
        audio.play('unlink');
        return;
      }

      this.select(null);
    });

    canvas.addEventListener('pointermove', e => {
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      if (this.draftLink) {
        this.draftLink.x = pt.x;
        this.draftLink.y = pt.y;
      }
      if (this.movingNode) {
        this.movingNode.node.y = clamp(pt.y - this.movingNode.dy, 60, BOARD_H - 60);
      }
    });

    canvas.addEventListener('pointerup', e => {
      const pt = this.studio.screenToBoard(e.clientX, e.clientY);
      if (this.draftLink) {
        const from = this.draftLink.from;
        const direct = this.hitNode(pt.x, pt.y);
        const target =
          direct && direct !== from && direct.t !== 'client'
            ? direct
            : this.snapTarget(pt.x, pt.y, from);
        if (
          target &&
          target.t !== 'client' &&
          !this.game.E.some(edge => edge.a === from && edge.b === target)
        ) {
          const advice = this.game.connectionAdvice(from, target);
          if (advice) {
            this.cb.onToast(`⚠️ ${advice.problem} <b>Suggestion:</b> ${advice.suggestion}`);
          }
          this.game.connect(from, target);
          audio.play('link');
          this.select(target);
          this.linkFrom = target;
          this.studio.renderer.domElement.classList.add('connection-mode');
          this.cb.onToast(
            `Link added: <b>${TY[from.t].n}</b> → <b>${TY[target.t].n}</b>. Tap the next target, or press Esc.`
          );
        }
        this.draftLink = null;
      }
      this.movingNode = null;
      if (!this.linkFrom) this.studio.renderer.domElement.classList.remove('connection-mode');
    });

    canvas.addEventListener('pointercancel', () => {
      this.draftLink = null;
      this.movingNode = null;
      this.studio.renderer.domElement.classList.remove('connection-mode');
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
      if (e.key === 'Escape' && this.linkFrom) {
        this.clearLinkMode();
        this.cb.onToast('Connection mode closed.');
        return;
      }
      if ((e.key === 'c' || e.key === 'C') && this.selected && !this.linkFrom) {
        this.startLinkFrom(this.selected);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected && this.selected.t !== 'client') {
        this.game.removeNode(this.selected);
        this.select(null);
      }
    });
  }
}
