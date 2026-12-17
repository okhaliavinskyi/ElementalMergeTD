import { PURE_SYNTHESIS_GOLD_BONUS } from './constants';
import { DragonRank, ElementType, Guardian } from './types';

export type BaseElement = ElementType;

export const ELEMENT_ORDER: BaseElement[] = ['fire', 'water', 'nature', 'light', 'dark'];

export const ELEMENT_NAMES_RU: Record<BaseElement, string> = {
  fire: 'Огонь',
  water: 'Вода',
  nature: 'Природа',
  light: 'Свет',
  dark: 'Тьма',
};

export type MonoDragonT2Id = 'fire' | 'water' | 'nature' | 'light' | 'dark';

export type HybridDragonT2Id =
  | 'fire_water'
  | 'fire_nature'
  | 'fire_light'
  | 'fire_dark'
  | 'water_nature'
  | 'water_light'
  | 'water_dark'
  | 'nature_light'
  | 'nature_dark'
  | 'light_dark';

export type DragonT2Id = MonoDragonT2Id | HybridDragonT2Id;

export type MergeKey =
  | 'fire_fire'
  | 'water_water'
  | 'nature_nature'
  | 'light_light'
  | 'dark_dark'
  | HybridDragonT2Id;

export type T2AttackStyle =
  | 'beam_fire'
  | 'beam_frost'
  | 'triple_thorn'
  | 'chain_light'
  | 'dark_orb'
  | 'steam_geyser'
  | 'wildfire_spores'
  | 'solar_chain'
  | 'shadowflame_bolt'
  | 'lagoon_vortex'
  | 'aurora_chain'
  | 'abyssal_vortex'
  | 'sunbloom_ray'
  | 'nightshade_thorn'
  | 'eclipse_chain';

export interface DragonT2Spec {
  id: DragonT2Id;
  mergeKey: MergeKey;
  codename: string;
  isHybrid: boolean;
  recipe: [BaseElement, BaseElement];
  elements: BaseElement[];
  primaryElement: BaseElement;
  secondaryElement?: BaseElement;
  nameRu: string;
  shortPickerNameRu: string;
  shortAbilityRu: string;
  descriptionRu: string;
  color: string;
  secondaryColor: string;
  damage: number;
  shotsPerAttack?: number;
  cooldown: number;
  range: number;
  attackStyle: T2AttackStyle;
  aoeRadius?: number;
  chainTargets?: number;
  armorPenetration?: number; // 0..1 (1 = ignores 100% armor)
  armoredBonusMult?: number; // e.g. 1.3 vs targets with armor > 0
  bossBonusMult?: number; // e.g. 2.0 vs stone_golem / magma_golem
  burnDps?: number;
  burnDuration?: number;
  poisonDps?: number;
  poisonDuration?: number;
  poisonLowHpDouble?: boolean; // x2 poison DPS when target HP < 50%
  wildfireDetonateDamage?: number; // secondary blast when burning+poisoned target dies
  slowStrength?: number; // 0.40 = -40% speed
  slowDuration?: number;
  freezeChance?: number; // 0..1
  freezeDuration?: number;
  pullBackDist?: number; // pulls enemy slightly backward along path
  puddleDuration?: number;
  puddleDps?: number;
  puddleRadius?: number;
  critChance?: number;
  critMult?: number;
  healEveryNShots?: number;
  neighborHasteBonus?: number; // e.g. 0.15 or 0.20 (+15% / +20% attack speed to neighbors)
  hasGoldAura?: boolean;
}

export const MONO_T2_IDS: MonoDragonT2Id[] = ['fire', 'water', 'nature', 'light', 'dark'];

export const HYBRID_T2_IDS: HybridDragonT2Id[] = [
  'fire_water',
  'fire_nature',
  'fire_light',
  'fire_dark',
  'water_nature',
  'water_light',
  'water_dark',
  'nature_light',
  'nature_dark',
  'light_dark',
];

export const ALL_T2_IDS: DragonT2Id[] = [...MONO_T2_IDS, ...HYBRID_T2_IDS];

export const ALL_MERGE_KEYS: MergeKey[] = [
  'fire_fire',
  'water_water',
  'nature_nature',
  'light_light',
  'dark_dark',
  ...HYBRID_T2_IDS,
];

/**
 * Canonical normalization of any pair of base elements (elA + elB === elB + elA).
 */
export function normalizeMergeKey(elA: BaseElement, elB: BaseElement): MergeKey {
  if (elA === elB) {
    return `${elA}_${elA}` as MergeKey;
  }
  const idxA = ELEMENT_ORDER.indexOf(elA);
  const idxB = ELEMENT_ORDER.indexOf(elB);
  const [first, second] = idxA < idxB ? [elA, elB] : [elB, elA];
  return `${first}_${second}` as MergeKey;
}

export const DRAGON_T2_REGISTRY: Record<DragonT2Id, DragonT2Spec> = {
  // ==================== 5 MONO DRAGONS T2 ====================
  fire: {
    id: 'fire',
    mergeKey: 'fire_fire',
    codename: 'fire_t2',
    isHybrid: false,
    recipe: ['fire', 'fire'],
    elements: ['fire'],
    primaryElement: 'fire',
    nameRu: 'Огненный Дракон',
    shortPickerNameRu: 'Огненный ★',
    shortAbilityRu: 'Огненное дыхание + Поджог',
    descriptionRu: 'Конус огненного дыхания (85 AoE) + поджог 18 ур/с на 3с.',
    color: '#ff5e2b',
    secondaryColor: '#ffaa3b',
    damage: 85,
    cooldown: 0.9,
    range: 325,
    attackStyle: 'beam_fire',
    aoeRadius: 130,
    burnDps: 18,
    burnDuration: 3.0,
  },
  water: {
    id: 'water',
    mergeKey: 'water_water',
    codename: 'water_t2',
    isHybrid: false,
    recipe: ['water', 'water'],
    elements: ['water'],
    primaryElement: 'water',
    nameRu: 'Ледяной Дракон',
    shortPickerNameRu: 'Ледяной ★',
    shortAbilityRu: 'Ледяная буря + Заморозка',
    descriptionRu: 'Поток ледяной бури (65 AoE), замедление 50% и 35% шанс заморозки на 1.2с.',
    color: '#36b5ff',
    secondaryColor: '#9be7ff',
    damage: 65,
    cooldown: 0.85,
    range: 315,
    attackStyle: 'beam_frost',
    aoeRadius: 120,
    slowStrength: 0.5,
    slowDuration: 2.6,
    freezeChance: 0.35,
    freezeDuration: 1.2,
  },
  nature: {
    id: 'nature',
    mergeKey: 'nature_nature',
    codename: 'nature_t2',
    isHybrid: false,
    recipe: ['nature', 'nature'],
    elements: ['nature'],
    primaryElement: 'nature',
    nameRu: 'Изумрудный Дракон',
    shortPickerNameRu: 'Изумрудный ★',
    shortAbilityRu: 'Тройной залп шипов + Яд + Лечение',
    descriptionRu: 'Залп из 3 шипов (55×3), сильный яд и +1 HP замка каждые 12 атак.',
    color: '#42d65c',
    secondaryColor: '#9dff73',
    damage: 55,
    shotsPerAttack: 3,
    cooldown: 0.7,
    range: 385,
    attackStyle: 'triple_thorn',
    poisonDps: 16,
    poisonDuration: 3.5,
    healEveryNShots: 12,
  },
  light: {
    id: 'light',
    mergeKey: 'light_light',
    codename: 'light_t2',
    isHybrid: false,
    recipe: ['light', 'light'],
    elements: ['light'],
    primaryElement: 'light',
    nameRu: 'Сияющий Дракон',
    shortPickerNameRu: 'Сияющий ★',
    shortAbilityRu: 'Цепная молния (5 целей) + Аура +15%',
    descriptionRu: 'Цепная молния по 5 врагам (75 ур.) + аура ускорения +15% соседним стражам.',
    color: '#ffd94a',
    secondaryColor: '#fff6a6',
    damage: 75,
    cooldown: 0.85,
    range: 465,
    attackStyle: 'chain_light',
    chainTargets: 5,
    neighborHasteBonus: 0.15,
    hasGoldAura: true,
  },
  dark: {
    id: 'dark',
    mergeKey: 'dark_dark',
    codename: 'dark_t2',
    isHybrid: false,
    recipe: ['dark', 'dark'],
    elements: ['dark'],
    primaryElement: 'dark',
    nameRu: 'Дракон Бездны',
    shortPickerNameRu: 'Бездна ★',
    shortAbilityRu: 'Сфера Бездны · Игнор брони · ×2 боссам',
    descriptionRu: 'Разрушительная сфера (145 ур.), игнорирует 100% брони и бьёт ×2.0 по боссам.',
    color: '#b05cff',
    secondaryColor: '#e2a3ff',
    damage: 145,
    cooldown: 1.0,
    range: 445,
    attackStyle: 'dark_orb',
    armorPenetration: 1.0,
    bossBonusMult: 2.0,
  },

  // ==================== 10 CROSS-ELEMENTAL HYBRIDS T2 ====================
  fire_water: {
    id: 'fire_water',
    mergeKey: 'fire_water',
    codename: 'steam',
    isHybrid: true,
    recipe: ['fire', 'water'],
    elements: ['fire', 'water'],
    primaryElement: 'fire',
    secondaryElement: 'water',
    nameRu: 'Паровой Дракон',
    shortPickerNameRu: 'Паровой',
    shortAbilityRu: 'Паровой гейзер · Термошок',
    descriptionRu: 'Гейзер (78 AoE): замедление -40% + горение 15 DPS, +30% по броне.',
    color: '#ff7a45',
    secondaryColor: '#48c8ff',
    damage: 78,
    cooldown: 0.85,
    range: 325,
    attackStyle: 'steam_geyser',
    aoeRadius: 125,
    slowStrength: 0.4,
    slowDuration: 2.4,
    burnDps: 15,
    burnDuration: 3.0,
    armoredBonusMult: 1.3,
  },
  fire_nature: {
    id: 'fire_nature',
    mergeKey: 'fire_nature',
    codename: 'wildfire',
    isHybrid: true,
    recipe: ['fire', 'nature'],
    elements: ['fire', 'nature'],
    primaryElement: 'fire',
    secondaryElement: 'nature',
    nameRu: 'Дракон Дикого Огня',
    shortPickerNameRu: 'Дикий Огонь',
    shortAbilityRu: 'Огненные споры · Взрыв при смерти',
    descriptionRu: 'Споры (72 AoE): ожог + яд; смерть врага вызывает вторичный взрыв на 50 ур.',
    color: '#ff6f26',
    secondaryColor: '#58df5e',
    damage: 72,
    cooldown: 0.8,
    range: 370,
    attackStyle: 'wildfire_spores',
    aoeRadius: 120,
    burnDps: 14,
    burnDuration: 3.2,
    poisonDps: 14,
    poisonDuration: 3.2,
    wildfireDetonateDamage: 50,
  },
  fire_light: {
    id: 'fire_light',
    mergeKey: 'fire_light',
    codename: 'solar',
    isHybrid: true,
    recipe: ['fire', 'light'],
    elements: ['fire', 'light'],
    primaryElement: 'fire',
    secondaryElement: 'light',
    nameRu: 'Солнечный Феникс',
    shortPickerNameRu: 'Солн. Феникс',
    shortAbilityRu: 'Солнечный луч + Цепной взрыв (3 цели)',
    descriptionRu: 'Цепная вспышка на 3 цели (90 ур.) с огненным взрывом в каждой точке!',
    color: '#ff7d2e',
    secondaryColor: '#ffe45e',
    damage: 90,
    cooldown: 0.85,
    range: 460,
    attackStyle: 'solar_chain',
    chainTargets: 3,
    aoeRadius: 95,
    burnDps: 12,
    burnDuration: 2.5,
  },
  fire_dark: {
    id: 'fire_dark',
    mergeKey: 'fire_dark',
    codename: 'shadowflame',
    isHybrid: true,
    recipe: ['fire', 'dark'],
    elements: ['fire', 'dark'],
    primaryElement: 'fire',
    secondaryElement: 'dark',
    nameRu: 'Дракон Теневого Пламени',
    shortPickerNameRu: 'Тен. Пламя',
    shortAbilityRu: 'Чёрное пламя · Лужа огня 2.5с',
    descriptionRu: 'Сгусток (125 ур.) пробивает броню (×1.8 по големам) и жжёт землю 2.5с.',
    color: '#d94848',
    secondaryColor: '#a24dff',
    damage: 125,
    cooldown: 0.95,
    range: 390,
    attackStyle: 'shadowflame_bolt',
    armorPenetration: 1.0,
    bossBonusMult: 1.8,
    puddleDuration: 2.5,
    puddleDps: 28,
    puddleRadius: 92,
  },
  water_nature: {
    id: 'water_nature',
    mergeKey: 'water_nature',
    codename: 'lagoon',
    isHybrid: true,
    recipe: ['water', 'nature'],
    elements: ['water', 'nature'],
    primaryElement: 'water',
    secondaryElement: 'nature',
    nameRu: 'Дракон Лагуны',
    shortPickerNameRu: 'Лагуна',
    shortAbilityRu: 'Вихрь с лепестками + Лечебная искра',
    descriptionRu: 'Вихрь (68 AoE): замедление 45%, яд и +1 HP замка каждые 10 залпов.',
    color: '#2fd0c8',
    secondaryColor: '#56e074',
    damage: 68,
    cooldown: 0.8,
    range: 325,
    attackStyle: 'lagoon_vortex',
    aoeRadius: 115,
    slowStrength: 0.45,
    slowDuration: 2.6,
    poisonDps: 15,
    poisonDuration: 3.2,
    healEveryNShots: 10,
  },
  water_light: {
    id: 'water_light',
    mergeKey: 'water_light',
    codename: 'aurora',
    isHybrid: true,
    recipe: ['water', 'light'],
    elements: ['water', 'light'],
    primaryElement: 'water',
    secondaryElement: 'light',
    nameRu: 'Призматический Дракон',
    shortPickerNameRu: 'Призматич.',
    shortAbilityRu: 'Ледяная молния · Заморозка 4 целей',
    descriptionRu: 'Молния (74 ур.) бьёт 4 врагов и заковывает каждого в лёд на 0.9с!',
    color: '#46ccff',
    secondaryColor: '#ffe76b',
    damage: 74,
    cooldown: 0.8,
    range: 455,
    attackStyle: 'aurora_chain',
    chainTargets: 4,
    freezeChance: 1.0,
    freezeDuration: 0.9,
  },
  water_dark: {
    id: 'water_dark',
    mergeKey: 'water_dark',
    codename: 'abyssal',
    isHybrid: true,
    recipe: ['water', 'dark'],
    elements: ['water', 'dark'],
    primaryElement: 'water',
    secondaryElement: 'dark',
    nameRu: 'Глубинный Дракон',
    shortPickerNameRu: 'Глубинный',
    shortAbilityRu: 'Воронка бездны · Замедление 55% + Стяжка',
    descriptionRu: 'Воронка (95 AoE): -55% скорости, отбрасывает назад и игнорирует 50% брони.',
    color: '#3c8dff',
    secondaryColor: '#9b52ff',
    damage: 95,
    cooldown: 0.9,
    range: 330,
    attackStyle: 'abyssal_vortex',
    aoeRadius: 120,
    slowStrength: 0.55,
    slowDuration: 2.8,
    pullBackDist: 28,
    armorPenetration: 0.5,
  },
  nature_light: {
    id: 'nature_light',
    mergeKey: 'nature_light',
    codename: 'sunbloom',
    isHybrid: true,
    recipe: ['nature', 'light'],
    elements: ['nature', 'light'],
    primaryElement: 'nature',
    secondaryElement: 'light',
    nameRu: 'Дракон Солнечного Цветения',
    shortPickerNameRu: 'Солн. Цветение',
    shortAbilityRu: 'Лучи жизни + Аура ускорения +20%',
    descriptionRu: 'Быстрые лучи (62 ур.) с ядом + ускорение +20% всем соседним стражам.',
    color: '#63e26c',
    secondaryColor: '#ffe259',
    damage: 62,
    cooldown: 0.65,
    range: 395,
    attackStyle: 'sunbloom_ray',
    poisonDps: 14,
    poisonDuration: 3.0,
    neighborHasteBonus: 0.2,
    hasGoldAura: true,
  },
  nature_dark: {
    id: 'nature_dark',
    mergeKey: 'nature_dark',
    codename: 'nightshade',
    isHybrid: true,
    recipe: ['nature', 'dark'],
    elements: ['nature', 'dark'],
    primaryElement: 'nature',
    secondaryElement: 'dark',
    nameRu: 'Дракон Сумрачных Терний',
    shortPickerNameRu: 'Сумр. Тернии',
    shortAbilityRu: 'Проклятые шипы · Смертельный яд',
    descriptionRu: 'Шипы (98 ур.) пробивают броню; яд наносит ×2 урон врагам с HP < 50%.',
    color: '#36c970',
    secondaryColor: '#a654ff',
    damage: 98,
    cooldown: 0.8,
    range: 390,
    attackStyle: 'nightshade_thorn',
    armorPenetration: 1.0,
    poisonDps: 16,
    poisonDuration: 3.8,
    poisonLowHpDouble: true,
  },
  light_dark: {
    id: 'light_dark',
    mergeKey: 'light_dark',
    codename: 'eclipse',
    isHybrid: true,
    recipe: ['light', 'dark'],
    elements: ['light', 'dark'],
    primaryElement: 'light',
    secondaryElement: 'dark',
    nameRu: 'Дракон Затмения',
    shortPickerNameRu: 'Затмение',
    shortAbilityRu: 'Астральный разряд · Игнор брони · Крит 25%',
    descriptionRu: 'Молния по 4 целям (115 ур.), игнор 100% брони и 25% шанс крита ×2.0!',
    color: '#ffdb58',
    secondaryColor: '#b760ff',
    damage: 115,
    cooldown: 0.85,
    range: 490,
    attackStyle: 'eclipse_chain',
    chainTargets: 4,
    armorPenetration: 1.0,
    critChance: 0.25,
    critMult: 2.0,
  },
};

export const ALL_T2_DRAGONS: DragonT2Spec[] = ALL_T2_IDS.map((id) => DRAGON_T2_REGISTRY[id]);

const MERGE_KEY_TO_DRAGON_ID: Record<MergeKey, DragonT2Id> = {
  fire_fire: 'fire',
  water_water: 'water',
  nature_nature: 'nature',
  light_light: 'light',
  dark_dark: 'dark',
  fire_water: 'fire_water',
  fire_nature: 'fire_nature',
  fire_light: 'fire_light',
  fire_dark: 'fire_dark',
  water_nature: 'water_nature',
  water_light: 'water_light',
  water_dark: 'water_dark',
  nature_light: 'nature_light',
  nature_dark: 'nature_dark',
  light_dark: 'light_dark',
};

export function mergeKeyToDragonId(key: MergeKey): DragonT2Id {
  return MERGE_KEY_TO_DRAGON_ID[key];
}

export function getDragonByMergePair(elA: BaseElement, elB: BaseElement): DragonT2Spec {
  const key = normalizeMergeKey(elA, elB);
  return DRAGON_T2_REGISTRY[MERGE_KEY_TO_DRAGON_ID[key]];
}

export function getDragonById(id: DragonT2Id): DragonT2Spec {
  return DRAGON_T2_REGISTRY[id];
}

export const RANK_DAMAGE_MULT: Record<DragonRank, number> = {
  1: 1.0,
  2: 1.0,
  3: 1.95,
  4: 3.85,
};

export const RANK_COOLDOWN_MULT: Record<DragonRank, number> = {
  1: 1.0,
  2: 1.0,
  3: 0.9,
  4: 0.82,
};

export const RANK_RANGE_MULT: Record<DragonRank, number> = {
  1: 1.0,
  2: 1.0,
  3: 1.12,
  4: 1.22,
};

export interface MergeResultInfo {
  phase: 'synthesis' | 'ascension';
  requiredCount: 2 | 3;
  targetRank: DragonRank;
  dragonId: DragonT2Id;
  spec: DragonT2Spec;
  mergeKey: MergeKey;
  elA: BaseElement;
  elB: BaseElement;
  isPureSynthesis: boolean;
  goldBonus: number;
}

export function getGuardianSpeciesId(g: Guardian): DragonT2Id | null {
  return g.rank >= 2 ? (g.dragonId ?? g.element) : null;
}

export function getGuardianElements(g: Guardian): BaseElement[] {
  if (g.rank === 1) return [g.element];
  return getDragonById(g.dragonId ?? g.element).elements;
}

/**
 * Phase 1 — Elemental Synthesis (Rank I -> Rank II, strictly 3 active Rank I hatchlings, max 2 elements):
 * - 3x Element A -> Pure Mono-Guardian Rank II (+15 gold Pure Resonance, Elemental Lord Aura)
 * - 2x Element A + 1x Element B (A != B) -> Hybrid Guardian Rank II
 * - A + B + C (3 distinct elements) -> null (strictly prohibited)
 */
export function getPhase1SynthesisResult(a: Guardian, b: Guardian, c: Guardian): MergeResultInfo | null {
  if (a.id === b.id || a.id === c.id || b.id === c.id) return null;
  if (a.state !== 'active' || b.state !== 'active' || c.state !== 'active') return null;
  if (a.rank !== 1 || b.rank !== 1 || c.rank !== 1) return null;

  const counts = new Map<BaseElement, number>();
  for (const g of [a, b, c]) {
    counts.set(g.element, (counts.get(g.element) ?? 0) + 1);
  }

  if (counts.size === 1) {
    const el = a.element;
    const spec = getDragonById(el);
    return {
      phase: 'synthesis',
      requiredCount: 3,
      targetRank: 2,
      dragonId: spec.id,
      spec,
      mergeKey: `${el}_${el}` as MergeKey,
      elA: el,
      elB: el,
      isPureSynthesis: true,
      goldBonus: PURE_SYNTHESIS_GOLD_BONUS,
    };
  }

  if (counts.size === 2) {
    let major: BaseElement = a.element;
    let minor: BaseElement = a.element;
    for (const [el, cnt] of counts.entries()) {
      if (cnt === 2) major = el;
      else minor = el;
    }
    const spec = getDragonByMergePair(major, minor);
    const mergeKey = normalizeMergeKey(major, minor);
    return {
      phase: 'synthesis',
      requiredCount: 3,
      targetRank: 2,
      dragonId: spec.id,
      spec,
      mergeKey,
      elA: major,
      elB: minor,
      isPureSynthesis: false,
      goldBonus: 0,
    };
  }

  return null;
}

/**
 * Phase 2 — Strict Species Ascension (Rank II -> III and Rank III -> IV, strictly 2 identical species & rank).
 * Cross-species merges at Rank II+ are strictly prohibited.
 */
export function getPhase2AscensionResult(a: Guardian, b: Guardian): MergeResultInfo | null {
  if (a.id === b.id) return null;
  if (a.state !== 'active' || b.state !== 'active') return null;
  if (a.rank < 2 || a.rank >= 4 || a.rank !== b.rank) return null;

  const idA = getGuardianSpeciesId(a);
  const idB = getGuardianSpeciesId(b);
  if (!idA || idA !== idB) return null;

  const spec = getDragonById(idA);
  const targetRank = (a.rank + 1) as DragonRank;
  return {
    phase: 'ascension',
    requiredCount: 2,
    targetRank,
    dragonId: spec.id,
    spec,
    mergeKey: spec.mergeKey,
    elA: spec.recipe[0],
    elB: spec.recipe[1],
    isPureSynthesis: false,
    goldBonus: 0,
  };
}

export function getMergePreviewText(spec: DragonT2Spec, targetRank: DragonRank): string {
  const roman = targetRank === 2 ? 'II' : targetRank === 3 ? 'III' : 'IV';
  return `→ ${spec.nameRu} ${roman}`;
}

export function getEffectiveDps(
  spec: DragonT2Spec,
  rank: DragonRank = 2,
  hasteMult = 1,
  lordDamageMult = 1
): number {
  const dmgMult = RANK_DAMAGE_MULT[rank];
  const cdMult = RANK_COOLDOWN_MULT[rank];
  const shots = spec.shotsPerAttack ?? 1;
  const critAvg = spec.critChance && spec.critMult ? 1 + spec.critChance * (spec.critMult - 1) : 1;
  const effectiveCooldown = (spec.cooldown * cdMult) / Math.max(0.5, hasteMult);
  return Math.round(((spec.damage * dmgMult * lordDamageMult * shots * critAvg) / effectiveCooldown) * 10) / 10;
}
