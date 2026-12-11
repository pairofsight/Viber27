export interface NutshellSignal {
  signal: string;
  answer: string;
  scenarioId: string;
}

export interface KnowledgeGuide {
  nutshell: {
    title: string;
    lede: string;
    checklist: Array<{ title: string; text: string }>;
    signals: NutshellSignal[];
    tradeoffs: Array<{ title: string; text: string }>;
  };
  primer: {
    title: string;
    pillars: Array<{ heading: string; summary: string; bullets: string[] }>;
    latencyNumbers: Array<{ op: string; time: string; note: string }>;
    availabilityNines: Array<{ tier: string; year: string; day: string }>;
  };
}

export const KNOWLEDGE_GUIDE: KnowledgeGuide = {
  nutshell: {
    title: 'System Design in a Nutshell',
    lede:
      'Every component solves one bottleneck and introduces new trade-offs: cost, operational complexity, stale data, or new failure modes.',
    checklist: [
      { title: '1. Name the bottleneck', text: 'Measure traffic (RPS), read/write ratio, and tail latency before adding boxes.' },
      { title: '2. Exhaust simple wins first', text: 'Check query indexes, connection pooling, or vertical capacity before splitting systems.' },
      { title: '3. Watch single points of failure', text: 'Ask of every node: if this box dies right now, does everything stop?' },
      { title: '4. Respect data freshness', text: 'Caches and read replicas boost reads, but pick one source of truth for writes.' },
      { title: '5. Budget & complexity matter', text: 'Design for 10× today’s load cleanly rather than burning budget on unused layers.' },
    ],
    signals: [
      { signal: 'Not much traffic yet', answer: 'One server and one database', scenarioId: 'start-simple' },
      { signal: 'One server cannot keep up', answer: 'Stateless copies behind a load balancer', scenarioId: 'too-many-users' },
      { signal: 'One failure takes everything down', answer: 'Redundant instances & failover', scenarioId: 'stay-up' },
      { signal: 'Database is the read bottleneck', answer: 'Cache-aside and read replicas', scenarioId: 'db-melting' },
      { signal: 'Users wait on slow external work', answer: 'Queue and background worker pool', scenarioId: 'slow-tasks' },
      { signal: 'Static media inflates server bills', answer: 'CDN + object storage offload', scenarioId: 'cost-control' },
      { signal: 'Distant regions suffer high latency', answer: 'Geo-DNS and regional replicas', scenarioId: 'global-scale' },
    ],
    tradeoffs: [
      { title: 'Speed vs Freshness', text: 'Caches and async replicas answer fast but can serve slightly stale data.' },
      { title: 'Simple vs Scalable', text: 'Every added queue, router, or shard brings new failure modes to monitor.' },
      { title: 'Cost vs Uptime', text: 'Active-active redundancy roughly doubles infrastructure cost for what it protects.' },
    ],
  },
  primer: {
    title: 'System Design Primer · Core Reference',
    pillars: [
      {
        heading: 'CAP Theorem & Consistency',
        summary: 'Networks partition eventually, forcing distributed stores to choose between Consistency (CP) and Availability (AP).',
        bullets: [
          'Strong consistency (sync replication): every read sees the latest write; higher write latency.',
          'Eventual consistency (async replication): reads propagate in milliseconds; fits DNS, feeds, and high availability.',
          'Weak consistency: best-effort delivery for real-time audio/video or transient caches.',
        ],
      },
      {
        heading: 'Caching Update Strategies',
        summary: 'Choosing when data enters or leaves RAM determines hit rate, write latency, and staleness risk.',
        bullets: [
          'Cache-aside (lazy loading): app checks cache, reads DB on miss, populates cache with TTL.',
          'Write-through: writes hit cache and DB synchronously — zero stale reads, slower writes.',
          'Write-behind (write-back): fast buffered writes to cache flushed asynchronously — risk of loss on crash.',
        ],
      },
      {
        heading: 'Scaling Storage: Replication, Federation & Sharding',
        summary: 'SQL databases scale reads via replicas and scale writes via functional federation or horizontal sharding.',
        bullets: [
          'Read replicas offload SELECT queries but add replication lag for read-your-own-writes.',
          'Sharding partitions rows across primaries; use consistent hashing to prevent hot shards during rebalancing.',
          'NoSQL (KV, wide-column, document, graph) trades cross-table joins for massive partitioned IOPS.',
        ],
      },
      {
        heading: 'Asynchronism & Back Pressure',
        summary: 'Message and task queues decouple bursts from steady consumers.',
        bullets: [
          'Offload slow emails, transcoding, crawling, and analytics to queues + worker pools.',
          'Bound queue depth and apply back pressure (HTTP 503 + exponential backoff) if producers outpace consumers.',
        ],
      },
    ],
    latencyNumbers: [
      { op: 'L1 / Main memory reference', time: '0.5 ns – 100 ns', note: 'In-process / Redis RAM speed baseline' },
      { op: 'Same datacenter round trip', time: '0.5 ms', note: '2,000 round trips/sec intra-DC' },
      { op: 'Random 4 KB SSD read', time: '0.15 ms', note: 'Database index leaf lookup' },
      { op: 'Sequential 1 MB HDD seek/read', time: '10 – 30 ms', note: '100× slower than RAM' },
      { op: 'Cross-continent packet (US ↔ EU)', time: '150 ms', note: 'Why Geo-DNS & CDN edge PoPs matter' },
    ],
    availabilityNines: [
      { tier: '99.9% (Three 9s)', year: '8h 45m / yr', day: '1m 26s / day' },
      { tier: '99.99% (Four 9s)', year: '52m 36s / yr', day: '8.6s / day' },
      { tier: 'Parallel vs Sequence', year: '1-(1-A)² vs A₁·A₂', day: 'Redundancy multiplies uptime' },
    ],
  },
};
