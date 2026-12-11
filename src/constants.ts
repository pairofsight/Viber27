import type { HintStep, NodeTypeDef, NodeTypeId, Stage } from './types.ts';

export const LX = [80, 240, 400, 560, 720, 880];
export const LN = ['User', 'Edge', 'Gateway', 'Compute', 'Cache · Queue · CB', 'Data'];

/** which of the 6 layers each node type belongs to */
export const LY: Record<NodeTypeId, number> = {
  client: 0, cdn: 1, rl: 1, lb: 2, api: 3, redis: 4, kafka: 4, ch: 4, cb: 4, db: 5, rep: 5,
};

/** stage index (0-based) at which each non-starting node type unlocks in the palette */
export const UN: Record<Exclude<NodeTypeId, 'client'>, number> = {
  api: 0, db: 0, redis: 1, lb: 2, rep: 2, rl: 3, kafka: 4, ch: 5, cb: 6, cdn: 7,
};

export const TY: Record<NodeTypeId, NodeTypeDef> = {
  client: {
    n: 'Users', e: '👥', c: '#6366f1', cost: 0,
    category: 'external',
    what: 'A user or client that generates requests.',
    why: 'It is the traffic entry point and should not talk directly to the data or background layer.',
    analogy: 'A customer using the system.',
    examples: ['Web browser', 'Mobile app', 'API client'],
  },
  cdn: {
    n: 'CDN', e: '🌍', c: '#7c3aed', cost: 250,
    category: 'edge',
    what: 'Keeps static files in copies near the user.',
    why: 'Files arrive faster and origin servers see less traffic.',
    analogy: 'Local warehouses that stock popular items near customers.',
    examples: ['Cloudflare', 'Akamai', 'Amazon CloudFront'],
    fixes: [{ title: 'Add a copy', why: 'Increases edge capacity and failure tolerance.', action: 'add-copy' }],
  },
  rl: {
    n: 'Rate Limiter', e: '🚦', c: '#be185d', cost: 150,
    category: 'routing',
    what: 'Caps requests that can be made during a time window.',
    why: 'Filters bad clients, bots, and retry loops before they reach the API.',
    analogy: 'A bouncer letting a fixed number of people in per minute.',
    examples: ['NGINX rate limiting', 'Cloudflare Rate Limiting', 'Envoy'],
    fixes: [{ title: 'Add a copy', why: 'Increases limiter capacity.', action: 'add-copy' }],
  },
  lb: {
    n: 'Load Balancer', e: '⚖️', c: '#0369a1', cost: 120, cap: 6e5,
    category: 'routing',
    what: 'Spreads requests across several identical servers.',
    why: 'Reduces load on one server and removes unhealthy servers from rotation.',
    analogy: 'A restaurant host seating guests at different tables.',
    examples: ['NGINX', 'HAProxy', 'AWS Elastic Load Balancing'],
    fixes: [{ title: 'Add a copy', why: 'Increases balancer capacity and failure tolerance.', action: 'add-copy' }],
  },
  api: {
    n: 'API Service', e: '🧩', c: '#047857', cost: 100, cap: 3000, sc: 1,
    category: 'compute',
    what: 'An application layer that handles requests and routes data and background work.',
    why: 'Keeps business rules in one place and separates the client from the data layer.',
    analogy: 'A restaurant server taking orders and routing them to the kitchen and storage.',
    examples: ['Node.js API', 'Go service', 'Spring Boot'],
    fixes: [
      { title: 'Add a horizontal copy', why: 'Shares the same workload across multiple API instances.', action: 'add-copy' },
      { title: 'Scale vertically', why: 'Increases one instance capacity quickly.', action: 'scale' },
    ],
  },
  redis: {
    n: 'Redis Cache', e: '⚡', c: '#b91c1c', cost: 150, cap: 5e4, sc: 1,
    category: 'data',
    what: 'Keeps frequently used data in fast memory.',
    why: 'Keeps repeated reads away from the database, with a stale-data trade-off.',
    analogy: 'Keeping frequently used files on your desk instead of in an archive.',
    examples: ['Redis', 'Memcached', 'Valkey'],
    fixes: [
      { title: 'Add a cache copy', why: 'Increases cache capacity and failure tolerance.', action: 'add-copy' },
      { title: 'Review TTL and invalidation', why: 'Reduces hot-key stampede and stale-data risk.', action: 'cache' },
    ],
  },
  kafka: {
    n: 'Kafka', e: '📨', c: '#a16207', cost: 200, cap: 8000, sc: 1,
    category: 'async',
    what: 'Queues events and delivers them to background consumers.',
    why: 'Buffers write spikes and moves long work away from the request path.',
    analogy: 'A take-a-number system for queued work.',
    examples: ['Apache Kafka', 'RabbitMQ', 'Amazon SQS'],
    fixes: [
      { title: 'Add a copy', why: 'Increases queue capacity.', action: 'add-copy' },
      { title: 'Increase consumer capacity', why: 'Reduces queue backlog.', action: 'scale' },
    ],
  },
  db: {
    n: 'Postgres', e: '🛢️', c: '#334155', cost: 300, cap: 4000, sc: 1,
    category: 'data',
    what: 'Stores related data in tables and transactions.',
    why: 'Fits correctness and related data, but one primary can become a write bottleneck.',
    analogy: 'An organized table system with rules and relationships.',
    examples: ['PostgreSQL', 'MySQL', 'Microsoft SQL Server'],
    fixes: [
      { title: 'Put a cache in front', why: 'Keeps repeated read load away from the database.', action: 'cache' },
      { title: 'Add a read replica', why: 'Increases read capacity horizontally.', action: 'replica' },
      { title: 'Apply sharding', why: 'Splits write load across multiple shards.', action: 'shard' },
    ],
  },
  rep: {
    n: 'Read Replica', e: '📚', c: '#475569', cost: 250, cap: 4000, sc: 1,
    category: 'data',
    what: 'A copy of primary data for reads.',
    why: 'Adds read capacity but introduces replication lag and read-your-own-writes concerns.',
    analogy: 'Delayed read copies of the primary source.',
    examples: ['PostgreSQL streaming replica', 'MySQL read replica', 'Aurora replica'],
    fixes: [{ title: 'Add replicas', why: 'Increases read capacity.', action: 'replica' }],
  },
  ch: {
    n: 'Consistent Hash', e: '🔁', c: '#0f766e', cost: 180,
    category: 'routing',
    what: 'Routes keys to shards in a balanced, stable way.',
    why: 'Moves fewer keys when a shard is added and reduces hot-key impact.',
    analogy: 'A library catalogue routing books to different shelves.',
    examples: ['Vitess', 'MongoDB mongos', 'Citus'],
    fixes: [{ title: 'Add a router copy', why: 'Increases routing capacity and failure tolerance.', action: 'add-copy' }],
  },
  cb: {
    n: 'Circuit Breaker', e: '🔌', c: '#b45309', cost: 120,
    category: 'routing',
    what: 'Temporarily stops sending requests to a failing dependency.',
    why: 'Limits error propagation and cascading failure and can return a fast fallback.',
    analogy: 'A fuse that opens a circuit when it detects a fault.',
    examples: ['Resilience4j', 'Hystrix', 'Envoy'],
    fixes: [{ title: 'Add a protection copy', why: 'Increases fallback capacity.', action: 'add-copy' }],
  },
};

const hints = (constraint: string, tradeoff: string, direction: string): HintStep[] => [
  { level: 'constraint', text: constraint },
  { level: 'tradeoff', text: tradeoff },
  { level: 'direction', text: direction },
];

export const ST: Stage[] = [
  { c: 'Morning traffic', t: '3,500 RPS: one API is not enough', p: 'Draw the Client → API → Postgres chain. One API handles 3,000 RPS. Evaluate capacity and the single point of failure together.', r: 3500, rd: .8, B: 700, hints: hints('Compare target RPS with API capacity. Which metric exceeds the limit?', 'One API is both a capacity limit and a single point of failure. Compare fast capacity growth with flexible growth.', 'Try the API scale controls. Compare vertical and horizontal options by cost.'), l: 'Vertical scaling is fast but has a ceiling and a single point of failure. Horizontal scaling adds flexibility.' },
  { c: 'Read surge', t: '9,000 RPS: the database is choking on reads', p: '90% of traffic is reads. Separate the API read path from database load.', r: 9000, rd: .9, B: 1100, hints: hints('Separate read and write ratios. Which traffic reaches the database most?', 'In cache-aside, a fast answer comes from cache; on a miss, the database is used.', 'Add a fast lookup layer to the API read path and validate with cache hit ratio.'), l: 'Cache-aside checks cache first and falls back to the database on a miss. The trade-off is stale data and invalidation.' },
  { c: 'Sharding', t: '30,000 RPS: writes are crushing the database', p: 'Write load exceeds one primary database capacity. Consider separating writes from a single node.', r: 30000, rd: .85, B: 2300, hints: hints('Write load is concentrated on one primary. Which limit is exceeded?', 'Compare key distribution and hot-key impact when splitting writes.', 'While increasing primary scale, try splitting write keys across multiple shards.'), l: 'Sharding splits writes. The trade-off is join complexity, hot keys, and rebalancing.' },
  { c: 'Bot attack', t: '24,000 RPS, 40% bots', p: 'Bots waste API and database capacity. Where should bad traffic be rejected early?', r: 24000, rd: .8, b: .4, B: 1600, hints: hints('What is the bot ratio? Which traffic should be rejected before it reaches the API?', 'Early filtering with token bucket or sliding window protects capacity but introduces false positives.', 'Place a control layer between client and API to filter bad traffic.'), l: 'Token bucket or sliding window rejects bad traffic early and returns 429.' },
  { c: 'Write spike', t: 'Every 14 seconds, traffic doubles for 6 seconds', p: 'A write spike crashes the database. How can you smooth the burst without sending it directly to the database?', r: 12000, rd: .4, sp: 2, B: 2100, sec: 24, hints: hints('Traffic doubles inside a 14-second window. How does database write load change?', 'Consider the trade-off between buffering, consumer capacity, and queue backlog.', 'Separate the write path with a buffer so the database consumes work at a controlled pace.'), l: 'A queue absorbs a spike. A sustained overload still fills the queue; consumer capacity matters.' },
  { c: 'Hot shard', t: '30,000 RPS: some shards are overloaded', p: 'Traffic is not distributed evenly across shards. How can you balance key distribution?', r: 30000, rd: .85, skew: 1.8, B: 2400, hints: hints('Some shards are overloaded. Where does the uneven load come from?', 'Consistent hashing with virtual nodes moves fewer keys when a node is added.', 'Add a router between API and Postgres to distribute keys evenly.'), l: 'Consistent hashing distributes keys across a ring; adding a shard moves fewer keys.' },
  { c: 'Circuit breaker', t: '8,000 RPS: database slows periodically', p: 'The database slows periodically. How do you protect the system when a dependency fails?', r: 8000, rd: .5, deg: .25, B: 1400, sec: 20, hints: hints('The database slows periodically. Which dependency must be protected?', 'How do open, half-open, and fallback states limit error propagation?', 'Place a protection layer between API and database to stop requests when it fails.'), l: 'A circuit breaker stops requests to a failing dependency, returns fallback, and prevents cascading failure.' },
  { c: 'Final: 1M RPS', t: '1,000,000 RPS: full scale', p: 'Separate static, bot, read, and write paths. Balance every layer without exceeding the budget.', r: 1e6, rd: .9, b: .1, s: .4, B: 40000, hints: hints('For 1M RPS, separate static, bot, read, and write paths.', 'What roles and costs do CDN, rate limiter, cache, queue, and sharding have?', 'Route each traffic type to the right layer and scale while watching the budget.'), l: 'Congratulations. Each layer solved a capacity problem. Real systems balance budget and complexity.' },
];
