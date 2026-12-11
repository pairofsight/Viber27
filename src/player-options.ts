export type Outfit = 'olive' | 'navy' | 'slate' | 'crimson';
export type HairStyle = 'cap' | 'short' | 'curly' | 'long';
export type HairColor = 'brown' | 'black' | 'blonde';
export type SkinTone = 'warm' | 'medium' | 'deep';
export type Headset = 'on' | 'off';

export interface PlayerCustomization {
  outfit: Outfit;
  hairStyle: HairStyle;
  hairColor: HairColor;
  skinTone: SkinTone;
  headset: Headset;
}

export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  outfit: 'olive',
  hairStyle: 'cap',
  hairColor: 'brown',
  skinTone: 'warm',
  headset: 'on',
};

export const OUTFIT_COLORS: Record<Outfit, number> = {
  olive: 0x506947,
  navy: 0x294c70,
  slate: 0x4d5969,
  crimson: 0x7b3f48,
};

export const HAIR_COLORS: Record<HairColor, number> = {
  brown: 0x302320,
  black: 0x161619,
  blonde: 0x806a43,
};

export const HAIR_LIGHT_COLORS: Record<HairColor, number> = {
  brown: 0x50382f,
  black: 0x2a2a2f,
  blonde: 0xb99a62,
};

export const SKIN_COLORS: Record<SkinTone, number> = {
  warm: 0xc38a68,
  medium: 0xa86f50,
  deep: 0x704733,
};

export function resolveCustomization(
  partial: Partial<PlayerCustomization> = {}
): PlayerCustomization {
  return { ...DEFAULT_CUSTOMIZATION, ...partial };
}
