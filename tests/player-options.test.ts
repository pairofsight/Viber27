import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CUSTOMIZATION,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_COLORS,
  resolveCustomization,
} from '../src/player-options.ts';

describe('Player customization', () => {
  it('uses the reference character defaults', () => {
    expect(resolveCustomization()).toEqual(DEFAULT_CUSTOMIZATION);
  });

  it('allows outfit, hair style, hair color and skin tone changes', () => {
    const result = resolveCustomization({
      outfit: 'navy',
      hairStyle: 'curly',
      hairColor: 'blonde',
      skinTone: 'deep',
    });

    expect(result.outfit).toBe('navy');
    expect(result.hairStyle).toBe('curly');
    expect(result.hairColor).toBe('blonde');
    expect(result.skinTone).toBe('deep');
    expect(OUTFIT_COLORS[result.outfit]).toBeGreaterThan(0);
    expect(HAIR_COLORS[result.hairColor]).toBeGreaterThan(0);
    expect(SKIN_COLORS[result.skinTone]).toBeGreaterThan(0);
  });
});
