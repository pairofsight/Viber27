import { describe, expect, it } from 'vitest';
import { ST } from '../src/constants.ts';
import { SCENARIO_POOL } from '../src/scenarios.ts';
import { Game } from '../src/sim.ts';

describe('Primer scenario pool', () => {
  it('contains a unique, valid scenario for each primer topic', () => {
    expect(SCENARIO_POOL).toHaveLength(13);
    expect(new Set(SCENARIO_POOL.map(scenario => scenario.id)).size).toBe(13);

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

  it('keeps direct-answer hints out of the progressive hint text', () => {
    for (const stage of [...ST, ...SCENARIO_POOL.map(scenario => scenario.stage)]) {
      expect(stage.hints).toHaveLength(3);
      const solution = stage.solution ?? [];
      for (const hint of stage.hints ?? []) {
        expect(
          solution.some(answer => hint.text.includes(answer)),
          `${stage.id ?? stage.c}: ${hint.text}`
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
});
