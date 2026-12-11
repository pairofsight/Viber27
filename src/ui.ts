import { LY, TY } from './constants.ts';
import { audio } from './audio.ts';
import { flowHealthTone } from './flow-check.ts';
import { KNOWLEDGE_GUIDE } from './knowledge.ts';
import { renderNodeSvg } from './logos.ts';
import { SCENARIO_POOL } from './scenarios.ts';
import type { DraftLink, StudioScene } from './scene.ts';
import { clamp, type Game } from './sim.ts';
import { describeNodeStatus } from './status.ts';
import type { FixSuggestion, NodeTypeId, SimEdge, SimNode, Stage } from './types.ts';
import { curvePoint, portIn, portOut } from './vfx.ts';

function el<T extends Element>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as unknown as T;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export class GameUI {
  private readonly rpsEl = el<HTMLElement>('rps');
  private readonly sucEl = el<HTMLElement>('suc');
  private readonly latEl = el<HTMLElement>('lat');
  private readonly cstEl = el<HTMLElement>('cst');
  private readonly bbEl = el<HTMLElement>('bb');
  private readonly hpEl = el<HTMLElement>('hp');
  private readonly godModeBtnEl = el<HTMLButtonElement>('godModeBtn');
  private readonly flowPillEl = el<HTMLButtonElement>('flowPill');
  private readonly flowTextEl = el<HTMLElement>('flowText');
  private readonly flowPanelEl = el<HTMLElement>('flowPanel');
  private readonly flowPanelTitleEl = el<HTMLElement>('flowPanelTitle');
  private readonly flowPanelBodyEl = el<HTMLElement>('flowPanelBody');
  private readonly flowCloseBtnEl = el<HTMLButtonElement>('flowCloseBtn');
  private readonly studyBtnEl = el<HTMLButtonElement>('studyBtn');
  private readonly studyModalEl = el<HTMLElement>('studyModal');
  private readonly studyCloseBtnEl = el<HTMLButtonElement>('studyCloseBtn');
  private readonly tabNutshellEl = el<HTMLButtonElement>('tabNutshell');
  private readonly tabPrimerEl = el<HTMLButtonElement>('tabPrimer');
  private readonly studyBodyEl = el<HTMLElement>('studyBody');
  private readonly wireDraftPathEl = el<SVGPathElement>('wireDraftPath');
  private readonly wireSnapCircleEl = el<SVGCircleElement>('wireSnapCircle');
  private readonly cablePillEl = el<HTMLElement>('cablePill');
  private readonly cableFlipBtnEl = el<HTMLButtonElement>('cableFlipBtn');
  private readonly cableDelBtnEl = el<HTMLButtonElement>('cableDelBtn');
  private readonly scenarioSelectEl = el<HTMLSelectElement>('scenarioSelect');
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
  private lastInspHtml = '';
  private selectedEdge: SimEdge | null = null;
  private hintIndex = 0;
  private studyTab: 'nutshell' | 'primer' = 'nutshell';
  private flowSignature = '';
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
    private readonly onQuickConnect: (source: SimNode, target: SimNode) => void,
    private readonly onApplyFix: (node: SimNode, action: FixSuggestion['action']) => void,
    private readonly onFocusNode: (node: SimNode) => void,
    private readonly onEdgeAction: (edge: SimEdge, action: 'flip' | 'remove') => void,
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
      this.godModeBtnEl.classList.toggle('on', enabled);
      this.godModeBtnEl.setAttribute('aria-pressed', String(enabled));
      this.godModeBtnEl.textContent = enabled ? 'GODMODE ON' : 'GODMODE';
      this.goBtn.disabled = this.game.run;
      this.renderPalette();
      this.syncHud();
      this.syncFlow(true);
      if (this.selected) this.syncInspector(this.selected);
      this.toast(
        enabled
          ? 'GODMODE ON: budget disabled and system failures prevented.'
          : 'GODMODE OFF: normal budget and outage enforcement restored.'
      );
    });

    this.flowPillEl.addEventListener('click', () => {
      const open = !this.flowPanelEl.classList.contains('on');
      this.flowPanelEl.classList.toggle('on', open);
      this.flowPillEl.setAttribute('aria-expanded', String(open));
      if (open) this.syncFlow(true);
    });
    this.flowCloseBtnEl.addEventListener('click', () => {
      this.flowPanelEl.classList.remove('on');
      this.flowPillEl.setAttribute('aria-expanded', 'false');
    });

    this.studyBtnEl.addEventListener('click', () => this.openStudyModal(true));
    this.studyCloseBtnEl.addEventListener('click', () => this.openStudyModal(false));
    this.studyModalEl.addEventListener('click', e => {
      if (e.target === this.studyModalEl) this.openStudyModal(false);
    });
    this.tabNutshellEl.addEventListener('click', () => {
      this.studyTab = 'nutshell';
      this.renderStudyContent();
    });
    this.tabPrimerEl.addEventListener('click', () => {
      this.studyTab = 'primer';
      this.renderStudyContent();
    });

    this.cableFlipBtnEl.addEventListener('click', () => {
      if (this.selectedEdge) this.onEdgeAction(this.selectedEdge, 'flip');
    });
    this.cableDelBtnEl.addEventListener('click', () => {
      if (this.selectedEdge) this.onEdgeAction(this.selectedEdge, 'remove');
    });

    this.goBtn.addEventListener('click', () => {
      const flowError = this.game.checkFlow().find(issue => issue.level === 'error');
      if (flowError) {
        this.toast(`⚠️ <b>${escapeHtml(flowError.title)}</b> ${escapeHtml(flowError.fix)}`);
        this.flowPanelEl.classList.add('on');
        this.flowPillEl.setAttribute('aria-expanded', 'true');
        this.syncFlow(true);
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
      const label =
        hint.level === 'constraint'
          ? 'Constraint'
          : hint.level === 'tradeoff'
            ? 'Trade-off'
            : 'Direction';
      this.hintIndex = Math.min(this.hintIndex + 1, hints.length);
      this.toast(`💡 <b>${label} ${Math.min(this.hintIndex, hints.length)}/${hints.length}</b> ${escapeHtml(hint.text)}`);
    });

    this.scenarioSelectEl.addEventListener('change', () => {
      const id = this.scenarioSelectEl.value;
      this.selectScenarioById(id);
    });

    this.rstBtn.addEventListener('click', () => {
      this.game.stopTraffic();
      this.game.initBoard();
      this.selected = null;
      this.selectedEdge = null;
      this.syncInspector(null);
      this.syncStage();
      this.onBoardChanged();
      this.toast('↺ Scene reset to its starting nodes.');
    });

    this.inspEl.addEventListener('click', e => {
      const target = e.target as HTMLElement;
      const fixBtn = target.closest<HTMLElement>('[data-fix]');
      if (fixBtn && this.selected) {
        const action = fixBtn.dataset.fix as FixSuggestion['action'];
        this.onApplyFix(this.selected, action);
        this.syncHud();
        this.syncFlow(true);
        return;
      }

      const wireBtn = target.closest<HTMLElement>('[data-wire-id]');
      if (wireBtn && this.selected) {
        const targetId = Number(wireBtn.dataset.wireId);
        const dest = this.game.N.find(n => n.id === targetId);
        if (dest) {
          this.onQuickConnect(this.selected, dest);
          this.syncInspector(this.selected);
          this.syncFlow(true);
        }
        return;
      }

      const btn = target.closest<HTMLElement>('[data-a]');
      if (!btn || !this.selected) return;
      const action = btn.dataset.a!;
      this.onNodeAction(this.selected, action);
      if (!this.game.N.includes(this.selected)) {
        this.selected = null;
      }
      this.syncInspector(this.selected);
      this.syncFlow(true);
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

    this.renderScenarioPicker();
    this.renderStudyContent();
    this.layout();
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.layout(), 250));
  }

  private selectScenarioById(id: string): void {
    if (id === 'v1') this.game.loadV1();
    else this.game.loadScenario(id);
    this.hintIndex = 0;
    this.selected = null;
    this.selectedEdge = null;
    this.syncInspector(null);
    this.onScenarioChanged();
    this.syncStage();
  }

  private openStudyModal(open: boolean): void {
    this.studyModalEl.classList.toggle('on', open);
    this.studyBtnEl.setAttribute('aria-expanded', String(open));
    if (open) this.renderStudyContent();
  }

  private renderStudyContent(): void {
    this.tabNutshellEl.classList.toggle('on', this.studyTab === 'nutshell');
    this.tabPrimerEl.classList.toggle('on', this.studyTab === 'primer');
    this.tabNutshellEl.setAttribute('aria-selected', String(this.studyTab === 'nutshell'));
    this.tabPrimerEl.setAttribute('aria-selected', String(this.studyTab === 'primer'));

    if (this.studyTab === 'nutshell') {
      const n = KNOWLEDGE_GUIDE.nutshell;
      this.studyBodyEl.innerHTML = `
        <div class="study-section">
          <h3>${escapeHtml(n.title)}</h3>
          <p>${escapeHtml(n.lede)}</p>
        </div>
        <div class="study-section">
          <h3>Before adding a component, ask in order</h3>
          <ul>${n.checklist.map(item => `<li><b>${escapeHtml(item.title)}</b> ${escapeHtml(item.text)}</li>`).join('')}</ul>
        </div>
        <div class="study-section">
          <h3>Common signals &amp; matching Foundation scenarios</h3>
          ${n.signals
            .map(
              s =>
                `<button type="button" class="study-signal-btn" data-study-scenario="${escapeHtml(s.scenarioId)}"><span><b>${escapeHtml(s.signal)}</b> — ${escapeHtml(s.answer)}</span><span>Open scenario ▶</span></button>`
            )
            .join('')}
        </div>
        <div class="study-section">
          <h3>Trade-offs that never go away</h3>
          <ul>${n.tradeoffs.map(t => `<li><b>${escapeHtml(t.title)}:</b> ${escapeHtml(t.text)}</li>`).join('')}</ul>
        </div>
      `;
      this.studyBodyEl.querySelectorAll<HTMLButtonElement>('[data-study-scenario]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.studyScenario!;
          this.openStudyModal(false);
          this.selectScenarioById(id);
        });
      });
      return;
    }

    const p = KNOWLEDGE_GUIDE.primer;
    this.studyBodyEl.innerHTML = `
      <div class="study-section">
        <h3>${escapeHtml(p.title)}</h3>
        <p>Key distributed systems trade-offs, caching rules, and latency benchmarks from System Design Primer.</p>
      </div>
      ${p.pillars
        .map(
          pillar => `
          <div class="study-section">
            <h3>${escapeHtml(pillar.heading)}</h3>
            <p>${escapeHtml(pillar.summary)}</p>
            <ul>${pillar.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
          </div>`
        )
        .join('')}
      <div class="study-section">
        <h3>Latency Numbers Every Programmer Should Know</h3>
        <table class="study-table">
          <thead><tr><th>Operation</th><th>Latency</th><th>Context</th></tr></thead>
          <tbody>
            ${p.latencyNumbers.map(row => `<tr><td>${escapeHtml(row.op)}</td><td>${escapeHtml(row.time)}</td><td>${escapeHtml(row.note)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="study-section">
        <h3>Availability in Numbers</h3>
        <table class="study-table">
          <thead><tr><th>Tier</th><th>Year / Formula</th><th>Day</th></tr></thead>
          <tbody>
            ${p.availabilityNines.map(row => `<tr><td>${escapeHtml(row.tier)}</td><td>${escapeHtml(row.year)}</td><td>${escapeHtml(row.day)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  private renderScenarioPicker(): void {
    const groups: Array<{ label: string; filter: (s: (typeof SCENARIO_POOL)[number]) => boolean }> = [
      { label: 'System Design Primer · Systems', filter: s => s.section === 'primer-system' },
      { label: 'System Design Primer · Core Principles', filter: s => s.section === 'primer-concept' },
      { label: 'System Design Playground · Foundations', filter: s => s.section === 'foundation' },
      { label: 'System Design Playground · Templates', filter: s => s.section === 'template' || s.section === 'experiment' || !s.section },
    ];

    const groupedHtml = groups
      .map(group => {
        const items = SCENARIO_POOL.filter(group.filter);
        if (!items.length) return '';
        return `<optgroup label="${escapeHtml(group.label)}">${items
          .map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`)
          .join('')}</optgroup>`;
      })
      .join('');

    this.scenarioSelectEl.innerHTML = `<optgroup label="Campaign"><option value="v1">V1.0 · 0→1M RPS</option></optgroup>${groupedHtml}`;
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
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), 4200);
  }

  showEdgeAdvice(edge: SimEdge, problem: string, suggestion: string, flip: boolean): void {
    const flipButton =
      flip && edge.a.t !== 'client'
        ? '<button type="button" data-adv="flip">⇄ Flip direction</button>'
        : '';
    this.toastEl.innerHTML = `<div>⚠️ <b>Connection notice:</b> ${escapeHtml(problem)} ${escapeHtml(suggestion)}</div><div class="toast-actions">${flipButton}<button type="button" class="no" data-adv="remove">✕ Unplug</button></div>`;
    this.toastEl.classList.add('on');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), 7000);

    this.toastEl.querySelector<HTMLButtonElement>('[data-adv="flip"]')?.addEventListener('click', () => {
      this.toastEl.classList.remove('on');
      this.onEdgeAction(edge, 'flip');
    });
    this.toastEl.querySelector<HTMLButtonElement>('[data-adv="remove"]')?.addEventListener('click', () => {
      this.toastEl.classList.remove('on');
      this.onEdgeAction(edge, 'remove');
    });
  }

  showEnd(html: string, btnLabel: string, onDismiss: () => void): void {
    this.endCardEl.innerHTML = `${html}<br><br><button class="go" id="eb">${escapeHtml(btnLabel)}</button>`;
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
    const sol = stage.solution?.length
      ? `<p><small>Key patterns: ${escapeHtml(stage.solution.join(' · '))}</small></p>`
      : '';
    this.showEnd(
      `<div class="big">${last ? '🏆' : '✅'}</div><h2>${escapeHtml(stage.t)}</h2><p>📖 ${escapeHtml(stage.l)}</p>${sol}`,
      last ? 'Play from the beginning' : 'Next stage ▶',
      onNext
    );
  }

  renderPalette(): void {
    const keys = (Object.keys(TY) as NodeTypeId[]).filter(
      (k): k is Exclude<NodeTypeId, 'client'> => k !== 'client'
    );
    const visibleKeys = this.game.scenarioId
      ? keys.filter(k => this.game.unlocked(k))
      : keys;
    const buttons = visibleKeys
      .map(k => {
        const locked = !this.game.unlocked(k);
        const fresh = this.game.isFreshUnlock(k);
        const overBudget = !locked && !this.game.canAdd(k);
        const cls = [locked && 'lock', fresh && 'fresh', overBudget && 'budget-limit']
          .filter(Boolean)
          .join(' ');
        const title = `${TY[k].n} · Cost ${TY[k].cost}${overBudget ? ' · Budget limit' : ''}`;
        return `<button data-t="${k}" class="${cls}" aria-disabled="${locked || overBudget}" title="${escapeHtml(title)}">${renderNodeSvg(k)}${escapeHtml(TY[k].n)}${locked ? ' 🔒' : ''}</button>`;
      })
      .join('');
    this.palEl.innerHTML = `<div class="pal-head"><strong>Services</strong><button type="button" data-pal-toggle aria-controls="pal-items">Hide</button></div><div class="pal-items" id="pal-items">${buttons}</div>`;
    this.updatePaletteDisclosure();
  }

  syncStage(): void {
    const stage = this.game.S;
    const keys = (Object.keys(TY) as NodeTypeId[]).filter(
      (k): k is Exclude<NodeTypeId, 'client'> => k !== 'client'
    );
    const freshlyUnlocked = keys.filter(k => this.game.isFreshUnlock(k));
    const openLayers = new Set([0, ...keys.filter(k => this.game.unlocked(k)).map(k => LY[k])]).size;

    this.hintIndex = 0;
    this.ccEl.textContent = `Level ${this.game.stageIndex + 1}/${this.game.stageCount} · ${openLayers}/6 layers`;
    this.godModeBtnEl.classList.toggle('on', this.game.godMode);
    this.godModeBtnEl.setAttribute('aria-pressed', String(this.game.godMode));
    this.godModeBtnEl.textContent = this.game.godMode ? 'GODMODE ON' : 'GODMODE';
    this.ttEl.textContent = stage.t;
    this.ppEl.textContent = stage.p;
    this.goBtn.disabled = this.game.run;
    this.goBtn.textContent = this.game.run ? 'Traffic running…' : 'Start traffic ▶';
    this.scenarioSelectEl.value = this.game.scenarioId ?? 'v1';
    this.scenarioSelectEl.title = this.game.scenarioTitle;
    this.renderPalette();
    this.syncFlow(true);

    if (freshlyUnlocked.length > 0 && !this.game.run) {
      this.toast(
        `🔓 New component: <b>${escapeHtml(freshlyUnlocked.map(k => TY[k].n).join(', '))}</b>`
      );
      audio.play('unlock');
    }
    this.layout();
  }

  syncInspector(selected: SimNode | null): void {
    const prevSelected = this.selected;
    this.selected = selected;
    if (!selected || !this.game.N.includes(selected)) {
      this.selected = null;
      this.lastInspHtml = '';
      this.inspEl.classList.remove('on');
      this.layout();
      return;
    }

    const detailsOpen =
      prevSelected === selected
        ? (this.inspEl.querySelector<HTMLDetailsElement>('.insp-details')?.open ?? false)
        : false;
    const def = TY[selected.t];
    const cap = this.game.capOf(selected);
    const capText = Number.isFinite(cap) ? `${Math.round(cap).toLocaleString('en-US')} RPS` : 'Unlimited';
    const status = describeNodeStatus(this.game, selected);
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
    const connectButton = '<button data-a="link" class="connect">Connect…</button>';

    // Fast 1-click connection chips for existing nodes on the board
    const candidates = this.game.N.filter(n => n !== selected && n.t !== 'client');
    const quickLinksHtml = candidates.length
      ? `<div class="quick-links"><span>Quick wire:</span>${candidates
          .map(dest => {
            const linked = this.game.E.some(e => e.a === selected && e.b === dest);
            return `<button type="button" class="${linked ? 'linked' : ''}" data-wire-id="${dest.id}" title="${linked ? 'Click to unplug' : 'Click to connect immediately'}">${linked ? '✓' : '→'} ${escapeHtml(TY[dest.t].n)}</button>`;
          })
          .join('')}</div>`
      : '';

    // Actionable 1-click fixes from Playground
    const fixButtons = (def.fixes ?? [])
      .filter(f => f.action)
      .map(
        f =>
          `<button type="button" data-fix="${f.action}" title="${escapeHtml(f.why)}">⚡ ${escapeHtml(f.title)}</button>`
      )
      .join('');
    const fixesHtml = fixButtons ? `<div class="quick-fixes"><span>Quick fix:</span>${fixButtons}</div>` : '';

    const sample = def.samples?.[0];
    const sampleHtml = sample
      ? sample.type === 'code'
        ? `<div class="sample-box">${escapeHtml(sample.code)}</div>`
        : `<div class="sample-box">${escapeHtml(sample.columns.join(' | '))}\n${sample.rows.map(r => escapeHtml(r.join(' | '))).join('\n')}</div>`
      : '';

    const statusLine = status.detail ? `<small>${escapeHtml(status.figures)} ${escapeHtml(status.detail)}</small>` : `<small>${escapeHtml(status.figures)}</small>`;
    const knowledge = `<details class="insp-details"${detailsOpen ? ' open' : ''}><summary>📖 Learn: ${escapeHtml(def.n)} &amp; config sample</summary><div class="component-knowledge">${statusLine}<small><b>What:</b> ${escapeHtml(def.what)}</small><small><b>Why:</b> ${escapeHtml(def.why)}</small><small><b>Analogy:</b> ${escapeHtml(def.analogy)}</small><small><b>Examples:</b> ${escapeHtml(def.examples.join(', '))}</small>${sampleHtml}</div></details>`;

    const nextHtml = `<div class="ii">${renderNodeSvg(selected.t, 'insp-ico')} <b>${escapeHtml(def.n)}</b><span class="status-badge ${status.tone}">${escapeHtml(status.label)}</span><small>${escapeHtml(status.measure)} · capacity ${capText} · cost ${this.game.costOf(selected).toLocaleString('en-US')}</small></div>${connectButton}${scaleButtons}${deleteButton}${quickLinksHtml}${fixesHtml}${knowledge}`;
    if (nextHtml !== this.lastInspHtml) {
      this.lastInspHtml = nextHtml;
      this.inspEl.innerHTML = nextHtml;
      this.layout();
    }
  }

  syncFlow(force = false): void {
    const sig = `${this.game.N.length}:${this.game.E.length}:${this.game.run ? Math.round(this.game.succ * 100) : 'idle'}:${this.game.N.map(n => `${n.id}:${n.k}:${n.big}:${Math.round(n.u * 20)}`).join(',')}:${this.game.E.map(e => `${e.a.id}-${e.b.id}`).join(',')}`;
    if (!force && sig === this.flowSignature) return;
    this.flowSignature = sig;

    const issues = this.game.checkFlow();
    const tone = flowHealthTone(issues);
    this.flowPillEl.dataset.tone = tone;
    const count = issues.length;
    this.flowTextEl.textContent =
      tone === 'ok'
        ? 'Flow OK'
        : tone === 'error'
          ? `${issues.filter(i => i.level === 'error').length} broken`
          : tone === 'warning'
            ? `${count} warning${count === 1 ? '' : 's'}`
            : `${count} tip`;

    this.flowPanelTitleEl.textContent =
      tone === 'ok'
        ? 'Flow check · Everything looks solid'
        : tone === 'error'
          ? 'Flow check · Needs attention'
          : 'Flow check · Suggestions';

    if (!issues.length) {
      this.flowPanelBodyEl.innerHTML =
        '<div class="flow-item"><b>All connected paths look healthy.</b><small>Every reachable service has headroom and valid flow direction.</small></div>';
      return;
    }

    this.flowPanelBodyEl.innerHTML = issues
      .map((issue, idx) => {
        const showBtn = issue.nodeId ? `<button type="button" data-flow-show="${issue.nodeId}">Show me</button>` : '';
        const flipBtn = issue.edge && issue.flip ? `<button type="button" data-flow-flip="${idx}">⇄ Flip</button>` : '';
        return `<div class="flow-item ${issue.level}"><b>${escapeHtml(issue.title)}</b><small>${escapeHtml(issue.why)}</small><small><b>Try:</b> ${escapeHtml(issue.fix)}</small><div class="flow-item-actions">${showBtn}${flipBtn}</div></div>`;
      })
      .join('');

    this.flowPanelBodyEl.querySelectorAll<HTMLButtonElement>('[data-flow-show]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.flowShow);
        const node = this.game.N.find(n => n.id === id);
        if (node) this.onFocusNode(node);
      });
    });

    this.flowPanelBodyEl.querySelectorAll<HTMLButtonElement>('[data-flow-flip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.flowFlip);
        const edge = issues[idx]?.edge;
        if (edge) this.onEdgeAction(edge, 'flip');
      });
    });
  }

  syncWireHud(studio: StudioScene, selectedEdge: SimEdge | null, draft: DraftLink | null): void {
    this.selectedEdge = selectedEdge;
    if (draft) {
      const startBoard = draft.fromPort === 'in' ? portIn(draft.from) : portOut(draft.from);
      const endBoardX = draft.snap ? draft.snap.x : draft.x;
      const endBoardY = draft.snap ? draft.snap.y : draft.y;
      const startScr = studio.boardToScreen(startBoard.x, startBoard.y, 0.16);
      const endScr = studio.boardToScreen(endBoardX, endBoardY, 0.16);
      const dx = Math.max(48, Math.abs(endScr.x - startScr.x) * 0.45) * (draft.fromPort === 'in' ? -1 : 1);
      const d = `M ${startScr.x} ${startScr.y} C ${startScr.x + dx} ${startScr.y}, ${endScr.x - dx} ${endScr.y}, ${endScr.x} ${endScr.y}`;
      this.wireDraftPathEl.setAttribute('d', d);
      this.wireDraftPathEl.classList.add('on');
      this.wireDraftPathEl.classList.toggle('snapped', Boolean(draft.snap));

      if (draft.snap) {
        this.wireSnapCircleEl.setAttribute('cx', String(endScr.x));
        this.wireSnapCircleEl.setAttribute('cy', String(endScr.y));
        this.wireSnapCircleEl.classList.add('on');
      } else {
        this.wireSnapCircleEl.classList.remove('on');
      }
    } else {
      this.wireDraftPathEl.classList.remove('on', 'snapped');
      this.wireSnapCircleEl.classList.remove('on');
    }

    if (selectedEdge && this.game.E.includes(selectedEdge)) {
      const mid = curvePoint(selectedEdge.a, selectedEdge.b, 0.5);
      const scr = studio.boardToScreen(mid.x, mid.y, mid.z);
      this.cablePillEl.style.left = `${scr.x}px`;
      this.cablePillEl.style.top = `${scr.y}px`;
      this.cablePillEl.classList.add('on');
      this.cableFlipBtnEl.style.display = selectedEdge.a.t === 'client' ? 'none' : '';
    } else {
      this.cablePillEl.classList.remove('on');
    }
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
      this.bbEl.style.background = 'linear-gradient(90deg, var(--ok), var(--ac))';
    } else {
      this.cstEl.textContent = `${this.game.cst.toLocaleString('en-US')} / ${stage.B.toLocaleString('en-US')}`;
      this.bbEl.style.width = `${clamp((this.game.cst / stage.B) * 100, 0, 100)}%`;
      this.bbEl.style.background = this.game.cst > stage.B ? 'var(--bad)' : '';
    }
    this.hpEl.textContent = this.game.godMode
      ? '∞'
      : '❤'.repeat(this.game.lives) + '🖤'.repeat(3 - this.game.lives);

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
    this.syncFlow();
  }
}
