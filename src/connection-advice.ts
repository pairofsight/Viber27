import { TY } from './constants.ts';
import type { ComponentCategory, NodeTypeId } from './types.ts';

export interface ConnectionAdvice {
  problem: string;
  suggestion: string;
  flip?: boolean;
}

interface ConnectionRule {
  from: Array<NodeTypeId | ComponentCategory>;
  to: Array<NodeTypeId | ComponentCategory>;
  problem: string;
  suggestion: string;
  flip?: boolean;
}

const RULES: ConnectionRule[] = [
  {
    from: ['edge', 'routing', 'compute', 'data', 'async'],
    to: ['client'],
    problem: 'A client sends requests; servers and storage do not initiate calls back into a user browser like a server.',
    suggestion: 'Flip the cable so the client originates the request.',
    flip: true,
  },
  {
    from: ['client'],
    to: ['data'],
    problem: 'Clients should not connect directly to a cache or database: anyone could read/alter data and hold open DB sockets.',
    suggestion: 'Route the client through an API Service or gateway before reaching the data layer.',
  },
  {
    from: ['client'],
    to: ['async', 'worker', 'ch', 'cb'],
    problem: 'Clients should not talk directly to background queues, workers, or internal routers.',
    suggestion: 'Send the client to an edge/API tier, then let compute hand work to background components.',
  },
  {
    from: ['data', 'async'],
    to: ['compute', 'routing', 'edge'],
    problem: 'Databases and caches answer requests; they do not call upstream compute or routing tiers.',
    suggestion: 'Flip the connection so compute/routing calls the data tier (unless a queue dispatches to a Worker).',
    flip: true,
  },
  {
    from: ['redis'],
    to: ['compute', 'routing'],
    problem: 'A cache holds fast answers; it does not call application servers.',
    suggestion: 'Flip the cable so the API checks the cache first.',
    flip: true,
  },
  {
    from: ['rl', 'lb', 'apigw', 'dns'],
    to: ['db', 'rep', 'nosql', 'redis'],
    problem: 'Routing tiers sit in front of application compute; calling databases directly skips business logic and auth.',
    suggestion: 'Connect routing to an API Service, and let the API talk to data.',
  },
];

const matches = (kind: NodeTypeId, names: Array<NodeTypeId | ComponentCategory>): boolean =>
  names.includes(kind) || names.includes(TY[kind].category);

export function adviseConnection(from: NodeTypeId, to: NodeTypeId): ConnectionAdvice | undefined {
  // Valid async consumer pipeline: Message Queue -> Worker Pool
  if (from === 'kafka' && to === 'worker') return undefined;
  // Valid CDN origin pull from Object Storage
  if (from === 'cdn' && to === 'obj') return undefined;

  const rule = RULES.find(
    candidate => matches(from, candidate.from) && matches(to, candidate.to)
  );
  if (!rule) return undefined;
  return {
    problem: rule.problem,
    suggestion: rule.suggestion,
    flip: rule.flip,
  };
}
