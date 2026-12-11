import { describe, expect, it } from 'vitest';
import { ST, TY } from '../src/constants.ts';
import { SCENARIO_POOL } from '../src/scenarios.ts';
import { Game } from '../src/sim.ts';
import type { NodeTypeId } from '../src/types.ts';

function solveScenario(
  id: string,
  wire: (g: Game) => void,
  maxSec = 100
): Game {
  const g = new Game();
  expect(g.loadScenario(id)).toBe(true);
  wire(g);
  expect(g.cst).toBeLessThanOrEqual(g.S.B);
  expect(g.startTraffic()).toBe(true);
  let t = 0;
  while (t < maxSec && !g.won && g.lives > 0) {
    g.tick(0.1);
    t += 0.1;
  }
  return g;
}

describe('Primer & Playground scenario pool', () => {
  it('contains 24 unique, valid scenarios from Primer and Playground', () => {
    expect(SCENARIO_POOL).toHaveLength(24);
    expect(new Set(SCENARIO_POOL.map(scenario => scenario.id)).size).toBe(24);

    for (const scenario of SCENARIO_POOL) {
      expect([
        'donnemartin/system-design-primer',
        'JoaoGeraldes/system-design-playground',
      ]).toContain(scenario.source.repo);
      expect(scenario.stage.r).toBeGreaterThan(0);
      expect(scenario.stage.B).toBeGreaterThan(300);
      expect(scenario.stage.unlocks?.length).toBeGreaterThan(0);
      expect(scenario.stage.hints).toHaveLength(3);
      expect(scenario.stage.solution?.length).toBeGreaterThan(0);
      expect(scenario.stage.hints?.map(hint => hint.level)).toEqual([
        'constraint',
        'tradeoff',
        'direction',
      ]);
    }
  });

  it('loads every scenario with an in-budget starting board', () => {
    const game = new Game();

    for (const scenario of SCENARIO_POOL) {
      expect(game.loadScenario(scenario.id)).toBe(true);
      expect(game.scenarioId).toBe(scenario.id);
      expect(game.S).toBe(scenario.stage);
      expect(game.stageCount).toBe(1);
      expect(game.N.map(node => node.t)).toEqual(['client', 'db']);
      expect(game.cst).toBeLessThanOrEqual(game.S.B);
      expect(game.startTraffic()).toBe(true);
      expect(game.run).toBe(true);
    }
  });

  it('keeps direct answers and exact component labels out of progressive hints', () => {
    const forbiddenLabels = [
      ...(Object.keys(TY) as NodeTypeId[])
        .filter(k => k !== 'client')
        .map(k => TY[k].n.toLowerCase()),
      'redis',
      'kafka',
      'postgres',
      'cdn',
      'scale controls',
      'read replica',
      'consistent hash',
      'circuit breaker',
      'rate limiter',
      'load balancer',
      'api gateway',
      'geo-dns',
      'object storage',
      'search index',
    ];

    for (const stage of [...ST, ...SCENARIO_POOL.map(scenario => scenario.stage)]) {
      expect(stage.hints).toHaveLength(3);
      const solution = stage.solution ?? [];
      for (const hint of stage.hints ?? []) {
        const lower = hint.text.toLowerCase();
        expect(
          solution.some(answer => lower.includes(answer.toLowerCase())),
          `Hint leaked solution in ${stage.id ?? stage.c}: ${hint.text}`
        ).toBe(false);
        expect(
          forbiddenLabels.some(label => lower.includes(label)),
          `Hint leaked component label in ${stage.id ?? stage.c}: ${hint.text}`
        ).toBe(false);
      }
    }
  });

  it('returns to the selected scenario after a stage win', () => {
    const game = new Game();
    game.loadScenario('url-shortener');
    game.won = true;
    game.advanceStage();

    expect(game.scenarioId).toBe('url-shortener');
    expect(game.S).toBe(SCENARIO_POOL[0].stage);
    expect(game.N.map(node => node.t)).toEqual(['client', 'db']);
    expect(game.run).toBe(false);
    expect(game.won).toBe(false);
  });

  it('solves new Primer and Playground scenarios cleanly inside budget', () => {
    const simple = solveScenario('start-simple', g => {
      const [c, d] = g.N;
      const a = g.mk('api', 270);
      g.connect(c, a);
      g.connect(a, d);
    });
    expect(simple.won).toBe(true);

    const costs = solveScenario('cost-control', g => {
      const [c, d] = g.N;
      const cdn = g.mk('cdn', 270);
      const lb = g.mk('lb', 270);
      const api = g.mk('api', 270);
      api.k = 2;
      api.big = 1;
      const redis = g.mk('redis', 200);
      const obj = g.mk('obj', 150);
      d.k = 2;
      g.connect(c, cdn);
      g.connect(cdn, obj);
      g.connect(cdn, lb);
      g.connect(lb, api);
      g.connect(api, redis);
      g.connect(api, d);
      g.connect(redis, d);
    });
    expect(costs.won).toBe(true);

    const backpressure = solveScenario('primer-backpressure', g => {
      const [c, d] = g.N;
      const api = g.mk('api', 270);
      api.k = 3;
      api.big = 1;
      const redis = g.mk('redis', 180);
      const kafka = g.mk('kafka', 340);
      kafka.k = 2;
      const worker = g.mk('worker', 360);
      worker.k = 4;
      d.k = 4;
      g.connect(c, api);
      g.connect(api, redis);
      g.connect(api, kafka);
      g.connect(redis, d);
      g.connect(kafka, worker);
      g.connect(worker, d);
    });
    expect(backpressure.won).toBe(true);

    const global = solveScenario('global-scale', g => {
      const [c, d] = g.N;
      const dns = g.mk('dns', 200);
      const cdn = g.mk('cdn', 320);
      const lb = g.mk('lb', 270);
      const api = g.mk('api', 270);
      api.k = 7;
      api.big = 1;
      const redis = g.mk('redis', 270);
      redis.k = 2;
      const rep = g.mk('rep', 360);
      rep.k = 2;
      d.k = 4;
      g.connect(c, dns);
      g.connect(dns, cdn);
      g.connect(cdn, lb);
      g.connect(lb, api);
      g.connect(api, redis);
      g.connect(api, d);
      g.connect(redis, rep);
      g.connect(redis, d);
    });
    expect(global.won).toBe(true);
    expect(global.lat).toBeLessThan(600);

    const ride = solveScenario('ride-hailing', g => {
      const [c, d] = g.N;
      const gw = g.mk('apigw', 270);
      const api = g.mk('api', 270);
      api.k = 7;
      api.big = 1;
      const redis = g.mk('redis', 180);
      const ch = g.mk('ch', 340);
      const nosql = g.mk('nosql', 360);
      nosql.k = 2;
      nosql.big = 1;
      g.connect(c, gw);
      g.connect(gw, api);
      g.connect(api, redis);
      g.connect(api, ch);
      g.connect(redis, nosql);
      g.connect(ch, nosql);
    });
    expect(ride.won).toBe(true);

    const payments = solveScenario('payments-idempotency', g => {
      const [c, d] = g.N;
      const gw = g.mk('apigw', 270);
      const api = g.mk('api', 270);
      api.k = 2;
      api.big = 1;
      const kafka = g.mk('kafka', 320);
      kafka.k = 2;
      const worker = g.mk('worker', 320);
      worker.k = 3;
      const cb = g.mk('cb', 200);
      d.big = 1;
      g.connect(c, gw);
      g.connect(gw, api);
      g.connect(api, cb);
      g.connect(api, kafka);
      g.connect(kafka, worker);
      g.connect(worker, cb);
      g.connect(cb, d);
    });
    expect(payments.won).toBe(true);

    const crawler = solveScenario('web-crawler', g => {
      const [c, d] = g.N;
      const api = g.mk('api', 270);
      api.k = 3;
      api.big = 1;
      const kafka = g.mk('kafka', 320);
      kafka.k = 3;
      const worker = g.mk('worker', 320);
      worker.k = 4;
      const obj = g.mk('obj', 200);
      d.k = 2;
      g.connect(c, api);
      g.connect(api, d);
      g.connect(api, kafka);
      g.connect(kafka, worker);
      g.connect(worker, obj);
    });
    expect(crawler.won).toBe(true);

    const video = solveScenario('video-upload', g => {
      const [c, d] = g.N;
      const cdn = g.mk('cdn', 200);
      const lb = g.mk('lb', 270);
      const api = g.mk('api', 270);
      api.k = 2;
      api.big = 1;
      const kafka = g.mk('kafka', 320);
      const worker = g.mk('worker', 320);
      const obj = g.mk('obj', 180);
      d.k = 4;
      g.connect(c, cdn);
      g.connect(cdn, obj);
      g.connect(cdn, lb);
      g.connect(lb, api);
      g.connect(api, d);
      g.connect(api, kafka);
      g.connect(kafka, worker);
      g.connect(worker, obj);
    });
    expect(video.won).toBe(true);

    const gateway = solveScenario('api-gateway-limits', g => {
      const [c, d] = g.N;
      const rl = g.mk('rl', 270);
      const gw = g.mk('apigw', 270);
      const api = g.mk('api', 270);
      api.k = 2;
      api.big = 1;
      const redis = g.mk('redis', 200);
      d.k = 2;
      g.connect(c, rl);
      g.connect(rl, gw);
      g.connect(gw, api);
      g.connect(api, redis);
      g.connect(api, d);
      g.connect(redis, d);
    });
    expect(gateway.won).toBe(true);

    const stayUp = solveScenario('stay-up', g => {
      const [c, d] = g.N;
      const lb = g.mk('lb', 270);
      const api = g.mk('api', 270);
      api.k = 1;
      api.big = 1;
      const cb = g.mk('cb', 270);
      d.big = 1;
      g.connect(c, lb);
      g.connect(lb, api);
      g.connect(api, cb);
      g.connect(cb, d);
    });
    expect(stayUp.won).toBe(true);

    const sharding = solveScenario('primer-sharding', g => {
      const [c, d] = g.N;
      const lb = g.mk('lb', 270);
      const api = g.mk('api', 270);
      api.k = 3;
      api.big = 1;
      const redis = g.mk('redis', 180);
      const ch = g.mk('ch', 340);
      d.k = 4;
      g.connect(c, lb);
      g.connect(lb, api);
      g.connect(api, redis);
      g.connect(api, ch);
      g.connect(redis, d);
      g.connect(ch, d);
    });
    expect(sharding.won).toBe(true);
  });
});
