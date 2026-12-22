export type HeroKind = 'acorn' | 'dog' | 'cat';

export const HERO_KINDS: HeroKind[] = ['acorn', 'dog', 'cat'];

export interface HeroInfo {
  name: string;
  speed: number;
  jump: number;
}

export const HERO_INFO: Record<HeroKind, HeroInfo> = {
  acorn: { name: 'Captain Acorn', speed: 230, jump: 580 },
  dog: { name: 'Robo Dog', speed: 215, jump: 560 },
  cat: { name: 'Robo Cat', speed: 245, jump: 600 },
};
