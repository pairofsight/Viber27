import type { SimEdge, SimNode } from './types.ts';
import { curvePoint, portIn, portOut } from './vfx.ts';

export type PortSide = 'in' | 'out';

export interface SnapTarget {
  node: SimNode;
  side: PortSide;
  x: number;
  y: number;
}

export function portSideAt(node: SimNode, x: number, y: number, reach = 38): PortSide | null {
  const input = portIn(node);
  const output = portOut(node);
  const dIn = Math.hypot(x - input.x, y - input.y);
  const dOut = Math.hypot(x - output.x, y - output.y);
  if (dIn <= reach && dIn <= dOut) return 'in';
  if (dOut <= reach) return 'out';
  return null;
}

export function hitPortAt(
  nodes: SimNode[],
  x: number,
  y: number,
  reach = 38
): { node: SimNode; side: PortSide } | null {
  let best: { node: SimNode; side: PortSide } | null = null;
  let bestDist = reach;
  for (const node of nodes) {
    for (const side of ['in', 'out'] as const) {
      if (node.t === 'client' && side === 'in') continue;
      const p = side === 'in' ? portIn(node) : portOut(node);
      const dist = Math.hypot(x - p.x, y - p.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = { node, side };
      }
    }
  }
  return best;
}

/** Resolve directed edge endpoints from a source node/port to a target node. */
export function resolveEdgeDirection(
  from: SimNode,
  fromPort: PortSide,
  target: SimNode
): { source: SimNode; target: SimNode } | null {
  if (from === target) return null;
  if (fromPort === 'in' && from.t !== 'client') {
    return { source: target, target: from };
  }
  if (target.t === 'client') return null;
  return { source: from, target };
}

/**
 * Playground-style magnetic snap target: snaps to any valid port within reach,
 * or to the best port of the component card currently under the pointer.
 */
export function findSnapTarget(
  nodes: SimNode[],
  edges: SimEdge[],
  from: SimNode,
  fromPort: PortSide,
  x: number,
  y: number,
  snapRadius = 62
): SnapTarget | null {
  const canConnectTo = (candidate: SimNode): boolean => {
    const dir = resolveEdgeDirection(from, fromPort, candidate);
    if (!dir) return false;
    return !edges.some(e => e.a === dir.source && e.b === dir.target);
  };

  let best: SnapTarget | null = null;
  let bestDist = snapRadius;

  for (const node of nodes) {
    if (!canConnectTo(node)) continue;
    const preferredSide: PortSide = fromPort === 'in' && from.t !== 'client' ? 'out' : 'in';
    const p = preferredSide === 'in' ? portIn(node) : portOut(node);
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist <= bestDist) {
      bestDist = dist;
      best = { node, side: preferredSide, x: p.x, y: p.y };
    }
  }
  if (best) return best;

  const hovered = nodes.find(
    node => canConnectTo(node) && Math.abs(x - node.x) <= 78 && Math.abs(y - node.y) <= 44
  );
  if (!hovered) return null;
  const side: PortSide = fromPort === 'in' && from.t !== 'client' ? 'out' : 'in';
  const p = side === 'in' ? portIn(hovered) : portOut(hovered);
  return { node: hovered, side, x: p.x, y: p.y };
}

/** Distance from board point (x, y) to the closest point along an edge's Bezier curve. */
export function hitEdgeAt(edges: SimEdge[], x: number, y: number, threshold = 20): SimEdge | null {
  let best: SimEdge | null = null;
  let bestDist = threshold;
  for (const edge of edges) {
    for (let i = 0; i <= 20; i++) {
      const pt = curvePoint(edge.a, edge.b, i / 20);
      const dist = Math.hypot(x - pt.x, y - pt.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = edge;
      }
    }
  }
  return best;
}
