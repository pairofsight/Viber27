import type { SimNode } from './types.ts';

export type PortSide = 'in' | 'out';

export function portSideAt(node: SimNode, x: number, y: number, reach = 46): PortSide | null {
  const input = { x: node.x - 66, y: node.y };
  const output = { x: node.x + 66, y: node.y };
  if (Math.hypot(x - input.x, y - input.y) <= reach) return 'in';
  if (Math.hypot(x - output.x, y - output.y) <= reach) return 'out';
  return null;
}
