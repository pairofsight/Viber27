import { describe, expect, it } from 'vitest';
import { TY } from '../src/constants.ts';
import {
  findSnapTarget,
  hitEdgeAt,
  portSideAt,
  resolveEdgeDirection,
} from '../src/connection.ts';
import { KNOWLEDGE_GUIDE } from '../src/knowledge.ts';
import { Game } from '../src/sim.ts';
import { describeNodeStatus } from '../src/status.ts';
import { portIn, portOut } from '../src/vfx.ts';

describe('System Design Playground app criteria & connections', () => {
  it('provides plain-language component knowledge, samples, and fix suggestions', () => {
    const db = TY.db;
    expect(db.category).toBe('data');
    expect(db.what.length).toBeGreaterThan(10);
    expect(db.why.length).toBeGreaterThan(10);
    expect(db.analogy.length).toBeGreaterThan(10);
    expect(db.examples.length).toBeGreaterThan(0);
    expect(db.samples?.length).toBeGreaterThan(0);
    expect(db.fixes?.[0].title.toLowerCase()).toContain('cache');

    expect(KNOWLEDGE_GUIDE.nutshell.signals.length).toBeGreaterThan(4);
    expect(KNOWLEDGE_GUIDE.primer.pillars.length).toBeGreaterThan(2);

    const game = new Game();
    expect(game.suggestFix(game.N[1])?.action).toBe('cache');
  });

  it('describes live node status and applies one-click fixes', () => {
    const game = new Game();
    const [client, db] = game.N;
    const api = game.mk('api', 270);
    game.connect(client, api);
    game.connect(api, db);
    game.startTraffic();
    for (let i = 0; i < 15; i++) game.tick(0.1);

    const status = describeNodeStatus(game, api);
    expect(status.tone).toBe('over');
    expect(status.label).toBe('Too busy');

    const fix = game.applyQuickFix(api, 'scale');
    expect(fix.ok).toBe(true);
    expect(api.big).toBe(1);
  });

  it('warns about known bad connection directions and supports flipping', () => {
    const game = new Game();
    const client = game.N[0];
    const db = game.N[1];
    const redis = game.mk('redis', 270);
    const api = game.mk('api', 270);

    expect(game.connectionAdvice(client, db)?.suggestion).toContain('API');
    expect(game.connectionAdvice(client, redis)?.suggestion).toContain('API');
    expect(game.connectionAdvice(db, api)?.flip).toBe(true);

    const badEdge = game.connect(db, api);
    expect(game.flipEdge(badEdge)).toBe(true);
    expect(badEdge.a).toBe(api);
    expect(badEdge.b).toBe(db);
  });

  it('supports magnetic port snapping, bidirectional port orientation, and full curve hit-testing', () => {
    const game = new Game();
    const client = game.N[0];
    const db = game.N[1];
    const api = game.mk('api', 270);
    const input = portIn(api);
    const output = portOut(api);

    expect(portSideAt(api, input.x, input.y)).toBe('in');
    expect(portSideAt(api, output.x, output.y)).toBe('out');
    expect(portSideAt(api, api.x, api.y)).toBeNull();

    // Dragging from API's input port onto Client connects Client -> API
    const snapToClient = findSnapTarget(game.N, game.E, api, 'in', client.x, client.y);
    expect(snapToClient?.node).toBe(client);
    expect(resolveEdgeDirection(api, 'in', client)).toEqual({ source: client, target: api });

    // Magnetic snap anywhere near DB card body snaps onto DB's input port
    const snapToDb = findSnapTarget(game.N, game.E, api, 'out', db.x + 25, db.y - 20);
    expect(snapToDb?.node).toBe(db);
    expect(snapToDb?.side).toBe('in');

    const edge = game.connect(api, db);
    // Hitting near the start/quarter of the curve (not just midpoint) still hits the edge
    const quarterPt = { x: api.x + (db.x - api.x) * 0.25, y: api.y };
    expect(hitEdgeAt(game.E, quarterPt.x, quarterPt.y, 28)).toBe(edge);
  });

  it('reports app-style flow errors and suggestions', () => {
    const game = new Game();
    const client = game.N[0];
    const db = game.N[1];
    const api = game.mk('api', 270);

    expect(game.checkFlow().some(issue => issue.level === 'error')).toBe(true);

    game.connect(client, api);
    game.connect(api, db);
    const issues = game.checkFlow();
    expect(issues.some(issue => issue.level === 'error')).toBe(false);
    expect(issues.some(issue => issue.title.includes('Single API'))).toBe(true);
  });

  it('disables budget enforcement and prevents system failure in god mode without crashing', () => {
    let gameOverCalls = 0;
    let loseCalls = 0;
    const game = new Game({
      onLose: () => loseCalls++,
      onGameOver: () => gameOverCalls++,
    });

    // Enable god mode: should NOT trigger immediate failure or wipe lives
    expect(game.toggleGodMode()).toBe(true);
    expect(game.godMode).toBe(true);
    expect(game.lives).toBe(3);

    // Budget is disabled: can add and scale way beyond stage budget
    const api = game.tryMk('api', 270);
    expect(api).not.toBeNull();
    expect(game.trySetScale(api!, 40, 1)).toBe(true);
    expect(game.cst).toBeGreaterThan(game.S.B);

    // System failure is disabled even with 0% success traffic for many seconds
    expect(game.startTraffic()).toBe(true);
    for (let i = 0; i < 120; i++) game.tick(0.1);
    expect(game.lives).toBe(3);
    expect(loseCalls).toBe(0);
    expect(gameOverCalls).toBe(0);

    // Rapidly toggling god mode on and off never crashes or drops state
    for (let i = 0; i < 10; i++) {
      game.toggleGodMode();
      game.tick(0.1);
    }
    expect(game.godMode).toBe(true);
    expect(gameOverCalls).toBe(0);

    // Toggling god mode off restores budget checks cleanly without crashing
    expect(game.toggleGodMode()).toBe(false);
    expect(game.godMode).toBe(false);
    expect(game.N).toHaveLength(3);
    expect(gameOverCalls).toBe(0);
  });
});
