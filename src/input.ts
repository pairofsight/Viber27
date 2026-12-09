import { LX, LY, TY, UN } from './constants.ts';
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

  private addInOpenSlot(type: NodeTypeId): void {
    const x = LX[LY[type]];
    for (const y of [270, 150, 390, 110, 430, 190, 350]) {
      if (!this.game.N.some(n => n.x === x && Math.abs(n.y - y) < 90)) {
        const created = this.game.tryMk(type, y);
        if (created) this.select(created);
        else this.cb.onToast('Bütçe sınırı nedeniyle bu bileşen eklenemiyor.');
        return;
      }
    }
    const created = this.game.tryMk(type, 270);
    if (created) this.select(created);
    else this.cb.onToast('Bütçe sınırı nedeniyle bu bileşen eklenemiyor.');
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
    this.cb.onToast(`Kaynak: <b>${TY[node.t].n}</b>. Şimdi hedef servise dokun.`);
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
            this.cb.onToast('Bu bağlantı zaten var.');
            this.select(source);
            return;
          }
          this.game.connect(source, hit);
          audio.play('link');
          this.select(hit);
          this.cb.onToast(`Bağlantı kuruldu: <b>${TY[source.t].n}</b> → <b>${TY[hit.t].n}</b>`);
        } else {
          this.select(source);
          this.cb.onToast(
            hit === source
              ? 'Bağlantı modu kapatıldı.'
              : hit
                ? 'Kullanıcı düğümü bağlantı hedefi olamaz.'
                : 'Bağlantı iptal edildi.'
          );
        }
        return;
      }

      if (hit) {
        if (Math.hypot(pt.x - (hit.x + 66), pt.y - hit.y) <= 30) {
          this.draftLink = { from: hit, x: pt.x, y: pt.y };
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
        const target = this.hitNode(pt.x, pt.y);
        if (
          target &&
          target !== this.draftLink.from &&
          target.t !== 'client' &&
          !this.game.E.some(edge => edge.a === this.draftLink!.from && edge.b === target)
        ) {
          this.game.connect(this.draftLink.from, target);
          audio.play('link');
          this.select(target);
        }
        this.draftLink = null;
      }
      this.movingNode = null;
    });

    canvas.addEventListener('pointercancel', () => {
      this.draftLink = null;
      this.movingNode = null;
    });
  }

  private bindPalette(): void {
    this.paletteEl.addEventListener('pointerdown', e => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-t]');
      if (!btn) return;
      this.clearLinkMode();
      const type = btn.dataset.t as Exclude<NodeTypeId, 'client'>;
      if (this.game.si < UN[type]) {
        this.cb.onToast(`🔒 Bu bileşen ${UN[type] + 1}. aşamada açılır`);
        return;
      }
      if (!this.game.canAdd(type)) {
        this.cb.onToast('Bütçe sınırı nedeniyle bu bileşen eklenemiyor.');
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
        else this.cb.onToast('Bütçe sınırı nedeniyle bu bileşen eklenemiyor.');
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
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected && this.selected.t !== 'client') {
        this.game.removeNode(this.selected);
        this.select(null);
      }
    });
  }
}
