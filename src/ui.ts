import { LY, TY } from './constants.ts';
import { audio } from './audio.ts';
import { renderNodeSvg } from './logos.ts';
import { SCENARIO_POOL } from './scenarios.ts';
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
  private readonly godModeBtnEl = el<HTMLButtonElement>('godModeBtn');
  private readonly scenarioSelectEl = el<HTMLSelectElement>('scenarioSelect');
  private readonly briefEl = el<HTMLElement>('brief');
  private readonly critEl = el<HTMLElement>('crit');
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
  private hintIndex = 0;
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
    private readonly onNodeAction: (node: SimNode, action: string) => void,
    private readonly onScenarioChanged: () => void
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

    this.godModeBtnEl.addEventListener('click', () => {
      const enabled = this.game.toggleGodMode();
      // God mode is reversible at any time; never leave a stale crash screen on top of the board.
      this.endEl.classList.remove('on');
      this.godModeBtnEl.classList.toggle('on', enabled);
      this.godModeBtnEl.setAttribute('aria-pressed', String(enabled));
      this.godModeBtnEl.textContent = enabled ? 'GODMODE ON' : 'GODMODE';
      this.syncStage();
      this.syncHud();
      this.toast(
        enabled
          ? 'GODMODE on: budget is off and success is forced to 0%. No lives are lost.'
          : 'GODMODE off: budget enforcement and normal scoring are back.'
      );
    });

    this.goBtn.addEventListener('click', () => {
      const flowError = this.game.checkFlow().find(issue => issue.level === 'error');
      if (flowError) {
        this.toast(`⚠️ <b>${flowError.title}</b> ${flowError.fix}`);
        return;
      }
      if (!this.game.startTraffic()) {
        this.toast('Traffic cannot start because the budget limit was exceeded.');
      }
      this.syncStage();
    });

    this.hbBtn.addEventListener('click', () => {
      const hints = this.game.S.hints ?? [];
      if (!hints.length) {
        this.toast('Compare target RPS, read/write ratio, and bottleneck measurements first.');
        return;
      }
      const hint = hints[Math.min(this.hintIndex, hints.length - 1)];
      const label = hint.level === 'constraint'
        ? 'Constraint'
        : hint.level === 'tradeoff'
          ? 'Trade-off'
          : 'Direction';
      this.hintIndex = Math.min(this.hintIndex + 1, hints.length);
      this.toast(`💡 <b>${label} ${Math.min(this.hintIndex, hints.length)}/${hints.length}</b> ${hint.text}`);
    });

    this.scenarioSelectEl.addEventListener('change', () => {
      const id = this.scenarioSelectEl.value;
      if (id === 'v1') this.game.loadV1();
      else this.game.loadScenario(id);
      this.hintIndex = 0;
      this.selected = null;
      this.syncInspector(null);
      this.onScenarioChanged();
      this.syncStage();
    });

    this.rstBtn.addEventListener('click', () => {
      this.game.stopTraffic();
      this.game.initBoard();
      this.selected = null;
      this.syncInspector(null);
      this.syncStage();
      this.onBoardChanged();
      this.toast('↺ Scene reset to its starting nodes.');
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
      toggle.textContent = expanded ? 'Hide' : 'Show';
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
      '<div class="big">💥</div><h2>System crashed</h2><p>Three outages occurred. Review the architecture and start again.</p>',
      'Restart',
      onRestart
    );
  }

  showWinStage(stage: Stage, last: boolean, onNext: () => void): void {
    this.showEnd(
      `<div class="big">${last ? '🏆' : '✅'}</div><h2>${stage.t}</h2><p>📖 ${stage.l}</p>`,
      last ? 'Play from the beginning' : 'Next stage ▶',
      onNext
    );
  }

  renderPalette(): void {
    const keys = (Object.keys(TY) as NodeTypeId[]).filter(
      (k): k is Exclude<NodeTypeId, 'client'> => k !== 'client'
    );
    const buttons = keys
      .map(k => {
        const locked = !this.game.unlocked(k);
        const fresh = this.game.isFreshUnlock(k);
        const overBudget = !locked && !this.game.canAdd(k);
        const cls = [locked && 'lock', fresh && 'fresh', overBudget && 'budget-limit'].filter(Boolean).join(' ');
        const title = `${TY[k].n} · Cost ${TY[k].cost}${overBudget ? ' · Budget limit' : ''}`;
        return `<button data-t="${k}" class="${cls}" aria-disabled="${locked || overBudget}" title="${title}">${renderNodeSvg(k)}${TY[k].n}${locked ? ' 🔒' : ''}</button>`;
      })
      .join('');
    this.palEl.innerHTML = `<div class="pal-head"><strong>Services</strong><button type="button" data-pal-toggle aria-controls="pal-items">Hide</button></div><div class="pal-items" id="pal-items">${buttons}</div>`;
    this.updatePaletteDisclosure();
  }

  syncStage(): void {
    const stage = this.game.S;
    const keys = (Object.keys(TY) as NodeTypeId[])
      .filter((k): k is Exclude<NodeTypeId, 'client'> => k !== 'client');
    const freshlyUnlocked = keys.filter(k => this.game.isFreshUnlock(k));
    const openLayers = new Set([0, ...keys.filter(k => this.game.unlocked(k)).map(k => LY[k])]).size;

    this.hintIndex = 0;
    this.ccEl.textContent = `Level ${this.game.stageIndex + 1}/${this.game.stageCount} · ${openLayers}/6 layers`;
    this.godModeBtnEl.classList.toggle('on', this.game.godMode);
    this.godModeBtnEl.setAttribute('aria-pressed', String(this.game.godMode));
    this.godModeBtnEl.textContent = this.game.godMode ? 'GODMODE ON' : 'GODMODE';
    this.ttEl.textContent = stage.t;
    this.ppEl.textContent = stage.p;
    const criteria = stage.criteria ?? [];
    this.critEl.innerHTML = criteria.map(item => `<li>${item}</li>`).join('');
    this.critEl.style.display = criteria.length ? '' : 'none';
    this.goBtn.disabled = this.game.run;
    this.goBtn.textContent = this.game.run ? 'Traffic running…' : 'Start traffic ▶';
    this.scenarioSelectEl.innerHTML =
      `<option value="v1">Viber 27 · Campaign</option>${SCENARIO_POOL.map(
        scenario => `<option value="${scenario.id}">${scenario.title} · ${scenario.category}</option>`
      ).join('')}`;
    this.scenarioSelectEl.value = this.game.scenarioId ?? 'v1';
    this.scenarioSelectEl.title = this.game.scenarioTitle;
    this.renderPalette();

    if (freshlyUnlocked.length > 0 && !this.game.run) {
      this.toast(
        `🔓 New component: <b>${freshlyUnlocked.map(k => TY[k].n).join(', ')}</b>`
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
    const capText = Number.isFinite(cap) ? `${Math.round(cap).toLocaleString('en-US')} RPS` : 'Unlimited';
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
      selected.t === 'client' ? '' : '<button data-a="✕" class="no">Delete</button>';
    const connectButton = '<button data-a="link" class="connect">Start connection</button>';
    const fix = this.game.suggestFix(selected);
    const good = def.goodWhen?.length
      ? `<small><b>Use when:</b> ${def.goodWhen.join(' ')}</small>`
      : '';
    const bad = def.badWhen?.length
      ? `<small><b>Costs:</b> ${def.badWhen.join(' ')}</small>`
      : '';
    const knowledge = `<div class="component-knowledge"><small>${def.what}</small><small>${def.why}</small><small>${def.analogy}</small><small>Examples: ${def.examples.join(', ')}</small>${good}${bad}${fix ? `<b>Suggestion:</b> ${fix.title} · ${fix.why}` : ''}</div>`;

    this.inspEl.innerHTML = `<div class="ii">${renderNodeSvg(selected.t, 'insp-ico')} <b>${def.n}</b><small>load ${Math.round(selected.u * 100)}% · capacity ${capText} · cost ${this.game.costOf(selected).toLocaleString('en-US')}</small></div>${connectButton}${scaleButtons}${deleteButton}${knowledge}`;
    this.layout();
  }

  syncHud(): void {
    const active = this.game.RR >= 1;
    const stage = this.game.S;
    const targetSec = stage.sec ?? 8;

    this.rpsEl.textContent = Math.round(this.game.RR).toLocaleString('en-US');
    this.sucEl.textContent = active ? `${Math.round(this.game.succ * 100)}%` : '—';
    this.latEl.textContent = active ? `${Math.round(this.game.lat * 1.8)} ms` : '—';
    if (this.game.godMode) {
      this.cstEl.textContent = 'UNLIMITED';
      this.bbEl.style.width = '100%';
      this.bbEl.style.background = 'var(--bad)';
    } else {
      this.cstEl.textContent = `${this.game.cst.toLocaleString('en-US')} / ${stage.B.toLocaleString('en-US')}`;
      this.bbEl.style.width = `${clamp((this.game.cst / stage.B) * 100, 0, 100)}%`;
      this.bbEl.style.background = this.game.cst > stage.B ? 'var(--bad)' : '';
    }
    this.hpEl.textContent = '❤'.repeat(this.game.lives) + '🖤'.repeat(3 - this.game.lives);
    this.palEl.querySelectorAll<HTMLButtonElement>('button[data-t]').forEach(button => {
      const type = button.dataset.t as Exclude<NodeTypeId, 'client'>;
      const locked = !this.game.unlocked(type);
      const overBudget = !locked && !this.game.canAdd(type);
      button.classList.toggle('budget-limit', overBudget);
      button.setAttribute('aria-disabled', String(locked || overBudget));
      button.title = `${TY[type].n} · Cost ${TY[type].cost}${overBudget ? ' · Budget limit' : ''}`;
    });

    if (this.game.run) {
      this.susWrapEl.style.display = 'block';
      this.susBarEl.style.width = `${clamp((this.game.sus / targetSec) * 100, 0, 100)}%`;
      this.susTxtEl.textContent = `Stability: ${this.game.sus.toFixed(1)} / ${targetSec} sec`;
    } else {
      this.susWrapEl.style.display = 'none';
    }
  }
}
