import './style.css';
import { audio } from './audio.ts';
import { InputController } from './input.ts';
import type { PlayerCustomization, PlayerMood } from './player.ts';
import { StudioScene } from './scene.ts';
import { Game } from './sim.ts';
import type { FixSuggestion, SimEdge, SimNode } from './types.ts';
import { GameUI } from './ui.ts';
import { VfxSystem } from './vfx.ts';

function showBootError(): void {
  const spinner = document.querySelector<HTMLElement>('#boot i');
  const errEl = document.getElementById('bootErr');
  if (spinner) spinner.style.display = 'none';
  if (errEl) errEl.style.display = 'block';
}

function setupCustomization(studio: StudioScene): () => 'auto' | 'busy' | 'coffee' {
  const button = document.getElementById('customizeBtn') as HTMLButtonElement | null;
  const panel = document.getElementById('customizePanel');
  const close = document.getElementById('customizeClose') as HTMLButtonElement | null;
  const outfit = document.getElementById('outfitSelect') as HTMLSelectElement | null;
  const hairStyle = document.getElementById('hairStyleSelect') as HTMLSelectElement | null;
  const hairColor = document.getElementById('hairColorSelect') as HTMLSelectElement | null;
  const skinTone = document.getElementById('skinToneSelect') as HTMLSelectElement | null;
  const beard = document.getElementById('beardSelect') as HTMLSelectElement | null;
  const glasses = document.getElementById('glassesSelect') as HTMLSelectElement | null;
  const headset = document.getElementById('headsetSelect') as HTMLSelectElement | null;
  const angle = document.getElementById('angleSelect') as HTMLSelectElement | null;
  const pose = document.getElementById('poseSelect') as HTMLSelectElement | null;
  if (
    !button ||
    !panel ||
    !close ||
    !outfit ||
    !hairStyle ||
    !hairColor ||
    !skinTone ||
    !beard ||
    !glasses ||
    !headset ||
    !angle ||
    !pose
  ) {
    return () => 'auto';
  }

  const syncAnglePills = (): void => {
    document.querySelectorAll<HTMLButtonElement>('[data-quick-angle]').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.quickAngle === angle.value);
    });
  };

  const apply = (): void => {
    const options: Partial<PlayerCustomization> = {
      outfit: outfit.value as PlayerCustomization['outfit'],
      hairStyle: hairStyle.value as PlayerCustomization['hairStyle'],
      hairColor: hairColor.value as PlayerCustomization['hairColor'],
      skinTone: skinTone.value as PlayerCustomization['skinTone'],
      beard: beard.value as PlayerCustomization['beard'],
      glasses: glasses.value as PlayerCustomization['glasses'],
      headset: headset.value as PlayerCustomization['headset'],
      angle: angle.value as PlayerCustomization['angle'],
    };
    studio.setPlayerCustomization(options);
    syncAnglePills();
  };

  const setOpen = (open: boolean): void => {
    panel.classList.toggle('on', open);
    button.setAttribute('aria-expanded', String(open));
  };

  button.addEventListener('click', () => setOpen(!panel.classList.contains('on')));
  close.addEventListener('click', () => setOpen(false));
  for (const select of [outfit, hairStyle, hairColor, skinTone, beard, glasses, headset, angle]) {
    select.addEventListener('change', apply);
  }
  document.querySelectorAll<HTMLButtonElement>('[data-quick-angle]').forEach(btn => {
    btn.addEventListener('click', () => {
      angle.value = btn.dataset.quickAngle!;
      apply();
    });
  });
  apply();
  return () => (pose.value as 'auto' | 'busy' | 'coffee');
}

function bootstrap(): void {
  const glContainer = document.getElementById('gl');
  const palEl = document.getElementById('pal');
  const bootEl = document.getElementById('boot');
  if (!glContainer || !palEl || !bootEl) {
    showBootError();
    return;
  }

  let studio: StudioScene;
  try {
    studio = new StudioScene(glContainer);
  } catch (err) {
    console.error('WebGL initialization failed:', err);
    showBootError();
    return;
  }

  const getPoseOverride = setupCustomization(studio);

  const vfx = new VfxSystem();
  let ui: GameUI;
  let input: InputController;

  const game = new Game({
    onPlace: (x, y) => {
      vfx.addRing(x, y);
      audio.play('pop');
    },
    onLose: livesLeft => {
      studio.shake();
      audio.play('bad');
      ui.toast(`⚠️ <b>Outage!</b> Success fell below 50%. Lives left: ${livesLeft}`);
    },
    onGameOver: () => {
      studio.shake();
      audio.play('bad');
      ui.showGameOver(() => {
        game.resetAfterGameOver();
        input.select(null);
        ui.syncStage();
      });
    },
    onWinStage: (stage, last) => {
      vfx.confetti();
      audio.play('win');
      ui.showWinStage(stage, last, () => {
        game.advanceStage();
        input.select(null);
        ui.syncStage();
      });
    },
  });

  const handleNodeAction = (node: SimNode, action: string): void => {
    if (action === 'link') {
      input.startLinkFrom(node);
      return;
    }
    if (action === '✕') {
      game.removeNode(node);
      return;
    }
    let updated = true;
    if (action === '⬆') {
      updated = game.trySetScale(node, node.k, node.big ? 0 : 1);
    } else if (action === '−') {
      updated = game.trySetScale(node, node.k - 1, node.big);
    } else if (action === '+') {
      updated = game.trySetScale(node, node.k + 1, node.big);
    } else if (action === '+10') {
      updated = game.trySetScale(node, node.k + 10, node.big);
    }
    if (!updated) {
      ui.toast('Scaling was rejected because the budget limit was reached.');
      return;
    }
    vfx.addRing(node.x, node.y);
    audio.play('pop');
  };

  const handleQuickConnect = (source: SimNode, target: SimNode): void => {
    const existing = game.E.find(e => e.a === source && e.b === target);
    if (existing) {
      game.removeEdge(existing);
      audio.play('unlink');
      ui.toast('Connection disconnected.');
      return;
    }
    input.connectPair(source, target);
  };

  const handleApplyFix = (node: SimNode, action: FixSuggestion['action']): void => {
    const result = game.applyQuickFix(node, action);
    if (!result.ok) {
      ui.toast(result.message);
      return;
    }
    audio.play('pop');
    ui.toast(`⚡ ${result.message}`);
    input.select(result.created ?? node);
  };

  const handleEdgeAction = (edge: SimEdge, action: 'flip' | 'remove'): void => {
    if (action === 'flip') {
      if (game.flipEdge(edge)) {
        audio.play('link');
        ui.toast('Connection direction flipped.');
      } else {
        ui.toast('That connection cannot be reversed toward Users.');
      }
      input.selectEdge(edge);
      ui.syncFlow(true);
      return;
    }
    game.removeEdge(edge);
    input.selectEdge(null);
    audio.play('unlink');
    ui.toast('Connection disconnected.');
    ui.syncFlow(true);
  };

  ui = new GameUI(
    game,
    () => {
      input.select(null);
      input.selectEdge(null);
    },
    handleNodeAction,
    handleQuickConnect,
    handleApplyFix,
    node => {
      input.select(node);
      vfx.addRing(node.x, node.y);
    },
    handleEdgeAction,
    () => {
      input.select(null);
      input.selectEdge(null);
    }
  );

  input = new InputController(game, studio, palEl, {
    onSelect: node => ui.syncInspector(node),
    onSelectEdge: edge => ui.syncWireHud(studio, edge, input.draftLink),
    onToast: html => ui.toast(html),
    onEdgeAdvice: (edge, problem, suggestion, flip) =>
      ui.showEdgeAdvice(edge, problem, suggestion, flip),
  });

  window.addEventListener('resize', () => {
    studio.fit();
    ui.layout();
  });

  ui.syncStage();
  ui.layout();

  let booted = false;
  let lastTime = performance.now();
  let simAcc = 0;
  let inspTimer = 0;

  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    simAcc += dt;
    while (simAcc >= 0.1) {
      game.tick(0.1);
      simAcc -= 0.1;
    }

    vfx.step(game, dt);

    const active = game.RR >= 1;
    const poseOverride = getPoseOverride();
    const idleCoffee = !game.run && !game.won && Math.floor(now / 1000) % 16 >= 12;
    const mood: PlayerMood = game.won
      ? 'win'
      : poseOverride === 'coffee'
        ? 'coffee'
        : poseOverride === 'busy'
          ? 'busy'
          : !game.run
            ? (idleCoffee ? 'coffee' : 'idle')
            : active && game.succ < 0.5
              ? 'down'
              : active && game.succ < 0.95
                ? 'busy'
                : 'idle';

    studio.render(now, game, vfx, mood, {
      selected: input.selected,
      selectedEdge: input.selectedEdge,
      hoveredNode: input.hoveredNode,
      hoveredPort: input.hoveredPort,
      hoveredEdge: input.hoveredEdge,
      linkFrom: input.linkFrom,
      draft: input.draftLink,
    });
    ui.syncWireHud(studio, input.selectedEdge, input.draftLink);
    ui.syncHud();

    inspTimer += dt;
    if (inspTimer >= 0.25) {
      inspTimer = 0;
      if (input.selected) ui.syncInspector(input.selected);
    }

    if (!booted) {
      booted = true;
      bootEl.classList.add('hide');
    }
    window.requestAnimationFrame(frame);
  };

  window.requestAnimationFrame(frame);
  window.setTimeout(() => {
    if (!booted) showBootError();
  }, 6000);
}

bootstrap();
