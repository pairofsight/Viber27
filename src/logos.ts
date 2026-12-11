import { TY } from './constants.ts';
import type { NodeTypeId, SimNode } from './types.ts';

export const NODE_LOGOS: Record<NodeTypeId, readonly [path: string, color: string]> = {
  client: [
    'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9c0-4 3.6-6 8-6s8 2 8 6z',
    '#a5b4fc',
  ],
  cdn: [
    'M7 18a5 5 0 01-.6-9.96A6 6 0 0118 9.5 4.3 4.3 0 0117.5 18z',
    '#f38020',
  ],
  rl: [
    'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11z',
    '#f472b6',
  ],
  lb: [
    'M12 2l8.7 5v10L12 22 3.3 17V7zM8 16V8h1.6l4.8 5.6V8H16v8h-1.6L9.6 10.4V16z',
    '#22c55e',
  ],
  api: [
    'M8.5 7L3 12l5.5 5 1.2-1.3L5.6 12l4.1-3.7zM15.5 7l-1.2 1.3 4.1 3.7-4.1 3.7 1.2 1.3L21 12zM13.2 5l-2.4 14h1.6L14.8 5z',
    '#34d399',
  ],
  redis: [
    'M12 3l9 3.5-9 3.5-9-3.5zM3 10.5l9 3.5 9-3.5v3l-9 3.5-9-3.5zM3 16l9 3.5 9-3.5v2.5l-9 3.5-9-3.5z',
    '#ef4444',
  ],
  kafka: [
    'M12 8a2.2 2.2 0 100-4.4A2.2 2.2 0 0012 8zM5 14.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM12 20.4a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM19 14.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM11.4 7.6L6 10.2l.7 1.2 5.3-2.6 5.3 2.6.7-1.2-5.4-2.6zM6.3 14l5.7 2.3.5-1.2L6.8 12.8z',
    '#e5e7eb',
  ],
  ch: [
    'M12 3a9 9 0 100 18 9 9 0 000-18zm0 2a7 7 0 110 14 7 7 0 010-14zM12 6.4a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zM6.9 14.2a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zM17.1 14.2a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2z',
    '#2dd4bf',
  ],
  cb: [
    'M13 2L5 14h6l-1 8 8-12h-6z',
    '#f59e0b',
  ],
  db: [
    'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 8.5c0 1.7 3.6 3 8 3s8-1.3 8-3V12c0 1.7-3.6 3-8 3s-8-1.3-8-3zM4 14c0 1.7 3.6 3 8 3s8-1.3 8-3v3.5c0 1.7-3.6 3-8 3s-8-1.3-8-3z',
    '#4f8fc7',
  ],
  rep: [
    'M8 3h11v13h-2V5H8zM5 7h10v14H5z',
    '#7aa7d1',
  ],
};

export function renderNodeSvg(type: NodeTypeId, sizeClass = ''): string {
  const [path, color] = NODE_LOGOS[type];
  const cls = sizeClass ? ` class="${sizeClass}"` : '';
  return `<svg${cls} viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="${color}" fill-rule="evenodd"/></svg>`;
}

function formatCapShort(cap?: number, k = 1, big: 0 | 1 = 0, sc?: 1): string {
  if (!cap) return 'unlimited';
  const total = cap * (sc ? k : 1) * (big ? 4 : 1);
  if (total >= 1_000_000) return `${(total / 1_000_000).toFixed(total % 1_000_000 === 0 ? 0 : 1)}M RPS`;
  if (total >= 1000) return `${Math.round(total / 1000)}k RPS`;
  return `${Math.round(total)} RPS`;
}

export function drawNodeCard(canvas: HTMLCanvasElement, node: SimNode, selected: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const def = TY[node.t];
  const [logoPath, logoColor] = NODE_LOGOS[node.t];
  const scaleX = canvas.width / 512;
  const scaleY = canvas.height / 256;

  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.clearRect(0, 0, 512, 256);

  ctx.fillStyle = selected ? 'rgba(18, 28, 64, 0.98)' : 'rgba(9, 13, 30, 0.97)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 244, 38);
  ctx.fill();

  ctx.lineWidth = selected ? 10 : 8;
  ctx.strokeStyle = selected ? '#7dd3fc' : def.c;
  ctx.stroke();

  if (selected) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
    ctx.beginPath();
    ctx.roundRect(16, 16, 480, 224, 30);
    ctx.stroke();
  }

  // Soft badge circle behind icon for stronger contrast
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.roundRect(26, 48, 124, 136, 26);
  ctx.fill();

  ctx.save();
  ctx.translate(38, 64);
  ctx.scale(4.4, 4.4);
  ctx.fillStyle = logoColor;
  ctx.fill(new Path2D(logoPath), 'evenodd');
  ctx.restore();

  // Crisp high-contrast component title auto-fitted to card width
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let titleSize = 42;
  ctx.font = `700 ${titleSize}px "Space Grotesk", system-ui, sans-serif`;
  while (ctx.measureText(def.n).width > 314 && titleSize > 28) {
    titleSize -= 2;
    ctx.font = `700 ${titleSize}px "Space Grotesk", system-ui, sans-serif`;
  }
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 6;
  ctx.fillText(def.n, 170, 108, 320);

  // Legible high-contrast capacity / scale subtitle
  const capLabel = formatCapShort(def.cap, node.k, node.big, def.sc);
  const sub = def.sc
    ? `×${node.k}${node.big ? ' ⬆' : ''} · ${capLabel}${node.t === 'kafka' ? ` · q ${Math.round(node.q / 1000)}k` : ''}`
    : node.t === 'client'
      ? 'entry point'
      : `fixed · ${capLabel}`;

  ctx.fillStyle = selected ? '#bae6fd' : '#d6e3ff';
  ctx.font = '600 30px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(sub, 170, 164, 320);
  ctx.restore();
}
