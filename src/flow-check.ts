import type { Game } from './sim.ts';
import type { SimNode } from './types.ts';

export type FlowIssueLevel = 'error' | 'warning' | 'suggestion';

export interface FlowIssue {
  level: FlowIssueLevel;
  title: string;
  why: string;
  fix: string;
  nodeId?: number;
}

export function checkFlow(game: Game): FlowIssue[] {
  const issues: FlowIssue[] = [];
  const client = game.N.find(node => node.t === 'client');
  if (!client) {
    return [{
      level: 'error',
      title: 'No user entry point',
      why: 'Traffic starts at a client node.',
      fix: 'Add a starting client node.',
    }];
  }

  const clientEdge = game.E.some(edge => edge.a === client);
  if (!clientEdge) {
    issues.push({
      level: 'error',
      title: 'The user is not connected to anything',
      why: 'Requests have no path to follow.',
      fix: 'Connect the user to an API or routing layer.',
      nodeId: client.id,
    });
  }

  const reached = reachableFrom(game, client);
  const dataReached = [...reached].some(id => {
    const node = game.N.find(candidate => candidate.id === id);
    return node?.t === 'db' || node?.t === 'rep';
  });
  if (clientEdge && !dataReached) {
    issues.push({
      level: 'warning',
      title: 'No data path found',
      why: 'Requests do not reach a data layer.',
      fix: 'Connect the API or routing layer to Postgres or a replica.',
    });
  }

  for (const node of game.N) {
    if (node.t === 'client' || reached.has(node.id)) continue;
    issues.push({
      level: 'warning',
      title: `${node.t} receives no traffic`,
      why: 'There is no path from the client to this node.',
      fix: 'Add a connection or remove the node.',
      nodeId: node.id,
    });
  }

  const apiNodes = game.N.filter(node => node.t === 'api');
  const hasLoadBalancer = game.N.some(node => node.t === 'lb');
  if (apiNodes.length === 1 && !hasLoadBalancer) {
    issues.push({
      level: 'suggestion',
      title: 'One API is a single point of failure',
      why: 'If the API fails, the request path stops and one instance has a capacity ceiling.',
      fix: 'Consider a traffic distribution layer and identical API copies.',
      nodeId: apiNodes[0].id,
    });
  }

  return issues;
}

function reachableFrom(game: Game, start: SimNode): Set<number> {
  const seen = new Set<number>();
  const stack = [start.id];
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const edge of game.E) {
      if (edge.a.id !== id || seen.has(edge.b.id)) continue;
      seen.add(edge.b.id);
      stack.push(edge.b.id);
    }
  }
  return seen;
}
