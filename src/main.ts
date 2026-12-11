import './style.css';
import { audio } from './audio.ts';
import { InputController } from './input.ts';
import type { PlayerCustomization, PlayerMood } from './player.ts';
import { StudioScene } from './scene.ts';
import { Game } from './sim.ts';
import type { SimNode } from './types.ts';
import { GameUI } from './ui.ts';
import { VfxSystem } from './vfx.ts';

function showBootError(): void {
  const spinner = document.querySelector<HTMLElement>('#boot i');
  const errEl = document.getElementById('bootErr');
  if (spinner) spinner.style.display = 'none';
  if (errEl) errEl.style.display = 'block';
}

function setupCustomization(studio: StudioScene): void {
  const button = document.getElementById('customizeBtn') as HTMLButtonElement | null;
  const panel = document.getElementById('customizePanel');
  const close = document.getElementById('customizeClose') as HTMLButtonElement | null;
  const outfit = document.getElementById('outfitSelect') as HTMLSelectElement | null;
  const hairStyle = document.getElementById('hairStyleSelect') as HTMLSelectElement | null;
  const hairColor = document.getElementById('hairColorSelect') as HTMLSelectElement | null;
  const skinTone = document.getElementById('skinToneSelect') as HTMLSelectElement | null;
  const headset = document.getElementById('headsetSelect') as HTMLSelectElement | null;
  if (!button || !panel || !close || !outfit || !hairStyle || !hairColor || !skinTone || !headset) return;

  const apply = (): void => {
    const options: Partial<PlayerCustomization> = {
      outfit: outfit.value as PlayerCustomization['outfit'],
      hairStyle: hairStyle.value as PlayerCustomization['hairStyle'],
      hairColor: hairColor.value as PlayerCustomization['hairColor'],
      skinTone: skinTone.value as PlayerCustomization['skinTone'],
      headset: headset.value as PlayerCustomization['headset'],
    };
    studio.setPlayerCustomization(options);
  };

  const setOpen = (open: boolean): void => {
    panel.classList.toggle('on', open);
    button.setAttribute('aria-expanded', String(open));
  };

  button.addEventListener('click', () => setOpen(!panel.classList.contains('on')));
  close.addEventListener('click', () => setOpen(false));
  for (const select of [outfit, hairStyle, hairColor, skinTone, headset]) {
    select.addEventListener('change', apply);
  }
  apply();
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

  setupCustomization(studio);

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

  ui = new GameUI(
    game,
    () => {
      input.select(null);
    },
    handleNodeAction,
    () => input.select(null)
  );

  input = new InputController(game, studio, palEl, {
    onSelect: node => ui.syncInspector(node),
    onToast: html => ui.toast(html),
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
    const mood: PlayerMood = game.won
      ? 'win'
      : !game.run
        ? 'idle'
        : active && game.succ < 0.5
          ? 'down'
          : active && game.succ < 0.95
            ? 'busy'
            : 'idle';

    studio.render(now, game, vfx, mood, input.selected, input.draftLink);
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
