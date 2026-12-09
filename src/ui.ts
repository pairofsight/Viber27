import { LY, ST, TY, UN } from './constants.ts';
import { audio } from './audio.ts';
import { renderNodeSvg } from './logos.ts';
import { clamp, type Game } from './sim.ts';
import type { NodeTypeId, SimNode, Stage } from './types.ts';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

export class GameUI {
  private readonly rpsEl = el<HTMLElement>('rps');
  private readonly sucEl = el<HTMLElement>('suc');
  private readonly latEl = el<HTMLElement>('lat');
  private readonly cstEl = el<HTMLElement>('cst');
  private readonly bbEl = el<HTMLElement>('bb');
  private readonly hpEl = el<HTMLElement>('hp');
  private readonly briefEl = el<HTMLElement>('brief');
  private readonly ccEl = el<HTMLButtonElement>('cc');
  private readonly ttEl = el<HTMLElement>('tt');
  private readonly ppEl = el<HTMLElement>('pp');
  private readonly susWrapEl = el<HTMLElement>('susWrap');
  private readonly susBarEl = el<HTMLElement>('susBar');
  private readonly susTxtEl = el<HTMLElement>('susTxt');
  private readonly hbBtn = el<HTMLButtonElement>('hb');
  private readonly goBtn = el<HTMLButtonElement>('go');
  private readonly muBtn = el<HTMLButtonElement>('mu');
  private readonly rstBtn = el<HTMLButtonElement>('rst');
  private readonly palEl = el<HTMLElement>('pal');
  private readonly inspEl = el<HTMLElement>('insp');
  private readonly toastEl = el<HTMLElement>('toast');
  private readonly endEl = el<HTMLElement>('end');
  private readonly endCardEl = el<HTMLElement>('endc');

  private toastTimer: number | undefined;
  private selected: SimNode | null = null;
  private briefCollapsed = false;
  private briefPointerOver = false;
  private briefFocused = false;
  private briefHoverDismissed = false;
  private paletteCollapsed = false;
  private palettePointerOver = false;
  private paletteFocused = false;
  private paletteHoverDismissed = false;

  constructor(
    private readonly game: Game,
    private readonly onBoardChanged: () => void,
    private readonly onNodeAction: (node: SimNode, action: string) => void
  ) {
    this.ccEl.addEventListener('click', () => {
      this.briefCollapsed = !this.briefCollapsed;
      this.briefHoverDismissed = this.briefCollapsed;
      this.updateBriefDisclosure();
    });
    this.briefEl.addEventListener('pointerenter', () => {
      this.briefPointerOver = true;
      this.briefHoverDismissed = false;
      this.updateBriefDisclosure();
    });
    this.briefEl.addEventListener('pointerleave', () => {
      this.briefPointerOver = false;
      if (!this.briefFocused) this.briefHoverDismissed = false;
      this.updateBriefDisclosure();
    });
    this.briefEl.addEventListener('focusin', () => {
      this.briefFocused = true;
      this.briefHoverDismissed = false;
      this.updateBriefDisclosure();
    });
    this.briefEl.addEventListener('focusout', () => {
      window.setTimeout(() => {
        this.briefFocused = this.briefEl.contains(document.activeElement);
        if (!this.briefFocused && !this.briefPointerOver) this.briefHoverDismissed = false;
        this.updateBriefDisclosure();
      }, 0);
    });

    this.muBtn.addEventListener('click', () => {
      const muted = audio.toggleMute();
      this.muBtn.textContent = muted ? '🔇' : '🔊';
    });

    this.goBtn.addEventListener('click', () => {
      if (!this.game.startTraffic()) {
        this.toast('Bütçe sınırı aşıldığı için trafik başlatılamıyor.');
      }
      this.syncStage();
    });

    this.hbBtn.addEventListener('click', () => {
      this.toast(`💡 ${this.game.S.h}`);
    });

    this.rstBtn.addEventListener('click', () => {
      this.game.stopTraffic();
      this.game.initBoard();
      this.selected = null;
      this.syncInspector(null);
      this.syncStage();
      this.onBoardChanged();
      this.toast('↺ Sahne başlangıç düğümlerine sıfırlandı.');
    });

    this.inspEl.addEventListener('click', e => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!btn || !this.selected) return;
      const action = btn.dataset.a!;
      this.onNodeAction(this.selected, action);
      if (!this.game.N.includes(this.selected)) {
        this.selected = null;
      }
      this.syncInspector(this.selected);
    });

    this.palEl.addEventListener('click', e => {
      const toggle = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pal-toggle]');
      if (!toggle) return;
      this.paletteCollapsed = !this.paletteCollapsed;
      this.paletteHoverDismissed = this.paletteCollapsed;
      this.updatePaletteDisclosure();
    });
    this.palEl.addEventListener('pointerenter', () => {
      this.palettePointerOver = true;
      this.paletteHoverDismissed = false;
      this.updatePaletteDisclosure();
    });
    this.palEl.addEventListener('pointerleave', () => {
      this.palettePointerOver = false;
      if (!this.paletteFocused) this.paletteHoverDismissed = false;
      this.updatePaletteDisclosure();
    });
    this.palEl.addEventListener('focusin', () => {
      this.paletteFocused = true;
      this.paletteHoverDismissed = false;
      this.updatePaletteDisclosure();
    });
    this.palEl.addEventListener('focusout', () => {
      window.setTimeout(() => {
        this.paletteFocused = this.palEl.contains(document.activeElement);
        if (!this.paletteFocused && !this.palettePointerOver) this.paletteHoverDismissed = false;
        this.updatePaletteDisclosure();
      }, 0);
    });

    this.layout();
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.layout(), 250));
  }

  private updateBriefDisclosure(): void {
    const expanded =
      !this.briefCollapsed ||
      (!this.briefHoverDismissed && (this.briefPointerOver || this.briefFocused));
    this.briefEl.classList.toggle('min', !expanded);
    this.ccEl.setAttribute('aria-expanded', String(expanded));
  }

  private updatePaletteDisclosure(): void {
    const expanded =
      !this.paletteCollapsed ||
      (!this.paletteHoverDismissed && (this.palettePointerOver || this.paletteFocused));
    this.palEl.classList.toggle('collapsed', !expanded);
    const toggle = this.palEl.querySelector<HTMLButtonElement>('[data-pal-toggle]');
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.textContent = expanded ? 'Gizle' : 'Göster';
    }
    this.layout();
  }

  layout(): void {
    const top = document.querySelector<HTMLElement>('.top');
    if (top) {
      this.briefEl.style.top = `${top.getBoundingClientRect().bottom + 10}px`;
    }
    const paletteHeight = this.palEl.getBoundingClientRect().height;
    this.inspEl.style.bottom = `calc(${paletteHeight + 20}px + env(safe-area-inset-bottom, 0px))`;
  }

  toast(html: string): void {
    this.toastEl.innerHTML = html;
    this.toastEl.classList.add('on');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), 4000);
  }

  showEnd(html: string, btnLabel: string, onDismiss: () => void): void {
    this.endCardEl.innerHTML = `${html}<br><br><button class="go" id="eb">${btnLabel}</button>`;
    this.endEl.classList.add('on');
    el<HTMLButtonElement>('eb').addEventListener('click', () => {
      this.endEl.classList.remove('on');
      onDismiss();
    });
  }

  showGameOver(onRestart: () => void): void {
    this.showEnd(
      '<div class="big">💥</div><h2>Sistem çöktü</h2><p>3 kesinti oldu. Mimariyi gözden geçirip baştan başla.</p>',
      'Yeniden başla',
      onRestart
    );
  }

  showWinStage(stage: Stage, last: boolean, onNext: () => void): void {
    this.showEnd(
      `<div class="big">${last ? '🏆' : '✅'}</div><h2>${stage.t}</h2><p>📖 ${stage.l}</p>`,
      last ? 'Baştan oyna' : 'Sonraki aşama ▶',
      onNext
    );
  }

  renderPalette(): void {
    const keys = (Object.keys(TY) as NodeTypeId[]).filter(
      (k): k is Exclude<NodeTypeId, 'client'> => k !== 'client'
    );
    const buttons = keys
      .map(k => {
        const locked = this.game.si < UN[k];
        const fresh = this.game.si === UN[k] && this.game.si > 0;
        const overBudget = !locked && !this.game.canAdd(k);
        const cls = [locked && 'lock', fresh && 'fresh', overBudget && 'budget-limit'].filter(Boolean).join(' ');
        const title = `${TY[k].n} · Maliyet ${TY[k].cost}${overBudget ? ' · Bütçe sınırı' : ''}`;
        return `<button data-t="${k}" class="${cls}" aria-disabled="${locked || overBudget}" title="${title}">${renderNodeSvg(k)}${TY[k].n}${locked ? ' 🔒' : ''}</button>`;
      })
      .join('');
    this.palEl.innerHTML = `<div class="pal-head"><strong>Servisler</strong><button type="button" data-pal-toggle aria-controls="pal-items">Gizle</button></div><div class="pal-items" id="pal-items">${buttons}</div>`;
    this.updatePaletteDisclosure();
  }

  syncStage(): void {
    const stage = this.game.S;
    const keys = Object.keys(UN) as Array<Exclude<NodeTypeId, 'client'>>;
    const freshlyUnlocked = keys.filter(k => UN[k] === this.game.si && this.game.si > 0);
    const openLayers = new Set([0, ...keys.filter(k => this.game.si >= UN[k]).map(k => LY[k])]).size;

    this.ccEl.textContent = `Seviye ${this.game.si + 1}/${ST.length} · ${openLayers}/6 katman`;
    this.ttEl.textContent = stage.t;
    this.ppEl.textContent = stage.p;
    this.goBtn.disabled = this.game.run;
    this.goBtn.textContent = this.game.run ? 'Trafik akıyor…' : 'Trafiği başlat ▶';
    this.renderPalette();

    if (freshlyUnlocked.length > 0 && !this.game.run) {
      this.toast(
        `🔓 Yeni bileşen: <b>${freshlyUnlocked.map(k => TY[k].n).join(', ')}</b>`
      );
      audio.play('unlock');
    }
    this.layout();
  }

  syncInspector(selected: SimNode | null): void {
    this.selected = selected;
    if (!selected || !this.game.N.includes(selected)) {
      this.selected = null;
      this.inspEl.classList.remove('on');
      this.layout();
      return;
    }

    const def = TY[selected.t];
    const cap = this.game.capOf(selected);
    const capText = Number.isFinite(cap) ? `${Math.round(cap).toLocaleString('tr-TR')} RPS` : 'Sınırsız';
    this.inspEl.classList.add('on');

    const scaleButtons = def.sc
      ? ['−', '+', '+10', '⬆']
          .map(
            label =>
              `<button data-a="${label}" class="${label === '⬆' && selected.big ? 'on' : ''}">${label}</button>`
          )
          .join('')
      : '';

    const deleteButton =
      selected.t === 'client' ? '' : '<button data-a="✕" class="no">Sil</button>';
    const connectButton = '<button data-a="link" class="connect">Bağlantı başlat</button>';

    this.inspEl.innerHTML = `<div class="ii">${renderNodeSvg(selected.t, 'insp-ico')} <b>${def.n}</b><small>yük ${Math.round(selected.u * 100)}% · kapasite ${capText} · maliyet ${this.game.costOf(selected).toLocaleString('tr-TR')}</small></div>${connectButton}${scaleButtons}${deleteButton}`;
    this.layout();
  }

  syncHud(): void {
    const active = this.game.RR >= 1;
    const stage = this.game.S;
    const targetSec = stage.sec ?? 8;

    this.rpsEl.textContent = Math.round(this.game.RR).toLocaleString('tr-TR');
    this.sucEl.textContent = active ? `${Math.round(this.game.succ * 100)}%` : '—';
    this.latEl.textContent = active ? `${Math.round(this.game.lat * 1.8)} ms` : '—';
    this.cstEl.textContent = `${this.game.cst.toLocaleString('tr-TR')} / ${stage.B.toLocaleString('tr-TR')}`;
    this.bbEl.style.width = `${clamp((this.game.cst / stage.B) * 100, 0, 100)}%`;
    this.bbEl.style.background = this.game.cst > stage.B ? 'var(--bad)' : '';
    this.hpEl.textContent = '❤'.repeat(this.game.lives) + '🖤'.repeat(3 - this.game.lives);
    this.palEl.querySelectorAll<HTMLButtonElement>('button[data-t]').forEach(button => {
      const type = button.dataset.t as Exclude<NodeTypeId, 'client'>;
      const locked = this.game.si < UN[type];
      const overBudget = !locked && !this.game.canAdd(type);
      button.classList.toggle('budget-limit', overBudget);
      button.setAttribute('aria-disabled', String(locked || overBudget));
      button.title = `${TY[type].n} · Maliyet ${TY[type].cost}${overBudget ? ' · Bütçe sınırı' : ''}`;
    });

    if (this.game.run) {
      this.susWrapEl.style.display = 'block';
      this.susBarEl.style.width = `${clamp((this.game.sus / targetSec) * 100, 0, 100)}%`;
      this.susTxtEl.textContent = `Kararlılık: ${this.game.sus.toFixed(1)} / ${targetSec} sn`;
    } else {
      this.susWrapEl.style.display = 'none';
    }
  }
}
