import { TY } from './constants.ts';
import type { Game } from './sim.ts';
import type { SimNode } from './types.ts';

export type NodeStatusTone = 'idle' | 'fine' | 'busy' | 'over';

export interface NodeStatusSummary {
  tone: NodeStatusTone;
  label: string;
  measure: string;
  figures: string;
  detail: string;
}

const fmtRps = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Plain-language diagnosis for the selected component, adapted from System Design Playground. */
export function describeNodeStatus(game: Game, node: SimNode): NodeStatusSummary {
  const def = TY[node.t];
  const cap = game.capOf(node);

  if (node.t === 'client') {
    if (!game.run || game.RR < 1) {
      return {
        tone: 'idle',
        label: 'Ready',
        measure: `Target ${fmtRps(game.S.r)} RPS`,
        figures: `Read/write split: ${Math.round(game.S.rd * 100)}% reads / ${Math.round((1 - game.S.rd) * 100)}% writes.`,
        detail: 'Start traffic when your path is wired.',
      };
    }
    if (game.succ < 0.5) {
      return {
        tone: 'over',
        label: 'Errors',
        measure: `${Math.round(game.succ * 100)}% served`,
        figures: `Sending ${fmtRps(game.RR)} RPS; over half of requests are failing or dropped.`,
        detail: 'Inspect red downstream nodes and apply a fix.',
      };
    }
    if (game.succ < 0.97) {
      return {
        tone: 'busy',
        label: 'Degraded',
        measure: `${Math.round(game.succ * 100)}% served`,
        figures: `Sending ${fmtRps(game.RR)} RPS; p95 latency ${Math.round(game.lat * 1.8)} ms.`,
        detail: 'Some tier is saturated or spilling requests.',
      };
    }
    return {
      tone: 'fine',
      label: 'Healthy',
      measure: '100% served',
      figures: `Sending ${fmtRps(game.RR)} RPS smoothly at ${Math.round(game.lat * 1.8)} ms p95.`,
      detail: 'Every downstream tier has headroom.',
    };
  }

  if (!game.run || node.L < 1) {
    return {
      tone: 'idle',
      label: 'Idle',
      measure: Number.isFinite(cap) ? `${fmtRps(cap)} RPS cap` : 'Unlimited',
      figures: game.run ? 'No traffic reaches this component yet.' : 'Start traffic to measure load.',
      detail: game.run ? 'Wire an upstream node into this component or remove it.' : '',
    };
  }

  const pct = Math.round(node.u * 100);
  const capText = Number.isFinite(cap) ? `${fmtRps(cap)} RPS` : 'Unlimited';
  const figures = `Receiving ${fmtRps(node.L)} RPS · capacity ${capText}.`;
  const bestFix = def.fixes?.[0];
  const tip = bestFix ? `Tip: ${bestFix.title}.` : '';

  if (node.r < 0.97 || node.u > 1) {
    const excess = Number.isFinite(cap) ? fmtRps(Math.max(0, node.L - cap)) : '0';
    return {
      tone: 'over',
      label: 'Too busy',
      measure: `${pct}% load`,
      figures,
      detail: `${excess} RPS above capacity, causing drops. ${tip}`,
    };
  }

  if (node.u >= 0.78) {
    return {
      tone: 'busy',
      label: 'Busy',
      measure: `${pct}% load`,
      figures,
      detail: `Running hot; latency climbs near saturation. ${tip}`,
    };
  }

  const headroom = node.u > 0 ? Math.floor(1 / node.u) : 10;
  return {
    tone: 'fine',
    label: 'Fine',
    measure: `${pct}% load`,
    figures,
    detail: headroom >= 10 ? 'Plenty of headroom to spare.' : `Room for about ${headroom}× current load.`,
  };
}
