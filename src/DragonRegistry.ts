import { ELEMENT_COLORS, RANK_ROMAN } from './constants';
import type { DragonRank, ElementType, Guardian, SoloRank } from './types';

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

export type TitanId = DragonT2Id;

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

export type SoloAttackStyle =
  | 'fireball'
  | 'beam_fire'
  | 'water_drop'
  | 'beam_frost'
  | 'thorn'
  | 'multi_thorn'
  | 'chain_light'
  | 'dark_orb';

export interface SoloDragonSpec {
  element: BaseElement;
  rank: SoloRank;
  age: 1 | 2 | 3;
  nameRu: string;
  shortDescRu: string;
  descriptionRu: string;
  color: string;
  secondaryColor: string;
  damage: number;
  shotsPerAttack: number;
  cooldown: number;
  range: number;
  attackStyle: SoloAttackStyle;
  aoeRadius?: number;
  burnDps?: number;
  burnDuration?: number;
  slowStrength?: number;
  slowDuration?: number;
  poisonDps?: number;
  poisonDuration?: number;
  poisonMaxStacks?: number;
  healOnHatch?: number;
  healEveryNShots?: number;
  chainTargets?: number;
  chainJumpFactor?: number;
  chainJumpRadius?: number;
  shockDuration?: number;
  shockCritBonus?: number;
  neighborHasteBonus?: number;
  neighborHasteRadius?: number;
  armorPenetration?: number;
  bossBonusMult?: number;
  abyssMarkDuration?: number;
  abyssMarkShare?: number;
  talentNameRu?: string;
  talentDescRu?: string;
  auraDescRu?: string;
  ultEveryNShots?: number;
  ultNameRu?: string;
  ultDescRu?: string;
  puddleEveryNShots?: number;
  puddleRadius?: number;
  puddleDuration?: number;
  puddleDps?: number;
  crystallizeEveryNHits?: number;
  crystallizeFreezeDur?: number;
  crystallizeBrittleDur?: number;
  crystallizeBrittleBonus?: number;
  rootPoisonStacks?: number;
  rootDuration?: number;
  rootCooldown?: number;
  executeHpThreshold?: number;
  executeCritMult?: number;
  roadAuraDamageBonus?: number;
  roadAuraWaterControlBonus?: number;
  roadAuraPoisonTrueDamage?: boolean;
  roadAuraDarkArmorPen?: number;
  ultBonusMult?: number;
  ultAoeRadius?: number;
  ultDetonatesBurn?: boolean;
  ultFreezeDuration?: number;
  ultBossSlowStrength?: number;
  ultBrittleDuration?: number;
  ultTargets?: number;
  ultRootDuration?: number;
  ultHealBase?: number;
  ultStunDuration?: number;
  ultChainNoDecay?: boolean;
  ultPullBackDist?: number;
}

export interface TitanSpec {
  id: TitanId;
  mergeKey: MergeKey;
  codename: string;
  isPrimordialAbsolute: boolean;
  isHybrid: boolean;
  recipe: [BaseElement, BaseElement];
  elements: BaseElement[];
  primaryElement: BaseElement;
  secondaryElement?: BaseElement;
  nameRu: string;
  shortNameRu: string;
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
  chainJumpFactor?: number;
  chainExplosionRadius?: number;
  piercingRay?: boolean;
  armorPenetration?: number;
  bossBonusMult?: number;
  burnDps?: number;
  burnDuration?: number;
  poisonDps?: number;
  poisonDuration?: number;
  poisonTrueDamage?: boolean;
  poisonLowHpThreshold?: number;
  poisonLowHpMult?: number;
  poisonSpreadOnDeath?: boolean;
  wildfireDetonateDamage?: number;
  wildfireDetonateRadius?: number;
  wildfireSpreadsStatuses?: boolean;
  slowStrength?: number;
  slowDuration?: number;
  freezeChance?: number;
  freezeDuration?: number;
  freezeBossCooldown?: number;
  brittleDuration?: number;
  brittleBonus?: number;
  pullBackDist?: number;
  pullBackBossDist?: number;
  puddleRadius?: number;
  puddleDuration?: number;
  puddleDps?: number;
  puddleTrueDamage?: boolean;
  puddleBlocksRegen?: boolean;
  critChance?: number;
  critMult?: number;
  guaranteedCritHighHp?: number;
  guaranteedCritLowHp?: number;
  healEveryNShots?: number;
  goldEveryNShots?: number;
  goldEveryNShotsAmount?: number;
  neighborHasteBonus?: number;
  globalHasteBonus?: number;
  autoThermalShock?: boolean;
  armorShredPerHit?: number;
  domainDamageBonus?: number;
  domainDescRu?: string;
  domainGlobalBurnDps?: number;
  domainGlobalMinSlow?: number;
  domainWaveEndHeal?: number;
  domainWaveEndFullHpGold?: number;
  domainExecuteHpThreshold?: number;
  domainExecuteBossHpThreshold?: number;
  ultEveryNShots?: number;
  ultNameRu?: string;
  ultDescRu?: string;
  ultMeteorCount?: number;
  ultMeteorDamage?: number;
  ultAoeRadius?: number;
  ultCraterDuration?: number;
  ultCraterDps?: number;
  ultGlobalFreezeDuration?: number;
  ultGlobalFreezeBossDuration?: number;
  ultBrittleBonus?: number;
  ultRootTargets?: number;
  ultRootDuration?: number;
  ultBurstsPoisonStacks?: boolean;
  ultGlobalDamage?: number;
  ultShockDuration?: number;
  ultPullBackDist?: number;
  ultTrueDamage?: number;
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

export const TITAN_IDS: TitanId[] = ALL_T2_IDS;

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

// ==================== GDD v3.4 SOLO PROGRESSION (5 ELEMENTS x RANKS 1..6) ====================
export const SOLO_ELEMENT_PROGRESSION: Record<BaseElement, Record<SoloRank, SoloDragonSpec>> = {
  fire: {
    1: {
      element: 'fire',
      rank: 1,
      age: 1,
      nameRu: 'Огненный Малыш',
      shortDescRu: 'Огненный шар · 75 AoE · Ожог 5 DPS',
      descriptionRu: 'Бросает огненный шар (75px AoE) и поджигает цели на 5 DPS (2.0с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 26,
      shotsPerAttack: 1,
      cooldown: 1.08,
      range: 310,
      attackStyle: 'fireball',
      aoeRadius: 75,
      burnDps: 5,
      burnDuration: 2.0,
    },
    2: {
      element: 'fire',
      rank: 2,
      age: 1,
      nameRu: 'Огненный Искровик',
      shortDescRu: 'Крупный шар · 90 AoE · Ожог 10 DPS',
      descriptionRu: 'Усиленный огненный шар (90px AoE) с ожогом 10 DPS на 2.4с.',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 46,
      shotsPerAttack: 1,
      cooldown: 1.04,
      range: 320,
      attackStyle: 'fireball',
      aoeRadius: 90,
      burnDps: 10,
      burnDuration: 2.4,
    },
    3: {
      element: 'fire',
      rank: 3,
      age: 2,
      nameRu: 'Пламенный Страж',
      shortDescRu: 'Конус огня · 108 AoE · Ожог 18 DPS',
      descriptionRu: 'Крылатый страж: конус пламени (108px AoE) и горение 18 DPS (2.8с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 82,
      shotsPerAttack: 1,
      cooldown: 0.98,
      range: 335,
      attackStyle: 'beam_fire',
      aoeRadius: 108,
      burnDps: 18,
      burnDuration: 2.8,
    },
    4: {
      element: 'fire',
      rank: 4,
      age: 2,
      nameRu: 'Багровый Дрейк',
      shortDescRu: 'Мощный поток · 120 AoE · Ожог 30 DPS',
      descriptionRu: 'Мощный поток огненного дыхания (120px AoE) и горение 30 DPS (3.0с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 145,
      shotsPerAttack: 1,
      cooldown: 0.94,
      range: 350,
      attackStyle: 'beam_fire',
      aoeRadius: 120,
      burnDps: 30,
      burnDuration: 3.0,
    },
    5: {
      element: 'fire',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Пламени',
      shortDescRu: '128 AoE · Ожог 48 DPS · Выжженная тропа',
      descriptionRu: 'Поток пламени (128px AoE, 48 DPS). Каждый 4-й залп оставляет лавовый очаг (r: 92, 2.4с, 48 DPS).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffbb4a',
      damage: 255,
      shotsPerAttack: 1,
      cooldown: 0.9,
      range: 368,
      attackStyle: 'beam_fire',
      aoeRadius: 128,
      burnDps: 48,
      burnDuration: 3.2,
      talentNameRu: 'Выжженная тропа',
      talentDescRu: 'Каждый 4-й залп создаёт огненную лужу (r: 92, 2.4с, 48 DPS).',
      puddleEveryNShots: 4,
      puddleRadius: 92,
      puddleDuration: 2.4,
      puddleDps: 48,
    },
    6: {
      element: 'fire',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Пламени',
      shortDescRu: 'Аура +20% Огню · Ульта: Метеорный Катаклизм',
      descriptionRu: 'Аура Дороги: +20% урона fire-союзникам. Поток 138px AoE, ожог 72 DPS, лужа 56 DPS. Каждый 5-й залп: Катаклизм (×1.65 ур., 175px AoE + детонация Горения).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffd466',
      damage: 450,
      shotsPerAttack: 1,
      cooldown: 0.85,
      range: 390,
      attackStyle: 'beam_fire',
      aoeRadius: 138,
      burnDps: 72,
      burnDuration: 3.5,
      talentNameRu: 'Выжженная тропа',
      talentDescRu: 'Каждый 4-й залп создаёт огненную лужу (r: 92, 2.4с, 56 DPS).',
      puddleEveryNShots: 4,
      puddleRadius: 92,
      puddleDuration: 2.4,
      puddleDps: 56,
      roadAuraDamageBonus: 0.2,
      auraDescRu: '+20% урона всем fire-союзникам на дороге.',
      ultEveryNShots: 5,
      ultNameRu: 'Метеорный Катаклизм',
      ultDescRu: '×1.65 урона в 175px AoE и мгновенная детонация остатка Горения.',
      ultBonusMult: 1.65,
      ultAoeRadius: 175,
      ultDetonatesBurn: true,
    },
  },

  water: {
    1: {
      element: 'water',
      rank: 1,
      age: 1,
      nameRu: 'Ледяной Малыш',
      shortDescRu: 'Водная капля · 62 AoE · Замедление 28%',
      descriptionRu: 'Всплеск воды (62px AoE), замедляющий врагов на 28% на 2.0с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 21,
      shotsPerAttack: 1,
      cooldown: 0.98,
      range: 305,
      attackStyle: 'water_drop',
      aoeRadius: 62,
      slowStrength: 0.28,
      slowDuration: 2.0,
    },
    2: {
      element: 'water',
      rank: 2,
      age: 1,
      nameRu: 'Водный Всплеск',
      shortDescRu: 'Всплеск · 78 AoE · Замедление 34%',
      descriptionRu: 'Холодный всплеск (78px AoE), замедляющий на 34% на 2.3с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 38,
      shotsPerAttack: 1,
      cooldown: 0.95,
      range: 315,
      attackStyle: 'water_drop',
      aoeRadius: 78,
      slowStrength: 0.34,
      slowDuration: 2.3,
    },
    3: {
      element: 'water',
      rank: 3,
      age: 2,
      nameRu: 'Морозный Страж',
      shortDescRu: 'Поток холода · 98 AoE · Замедление 42%',
      descriptionRu: 'Поток ледяного дыхания (98px AoE), замедление 42% на 2.5с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 68,
      shotsPerAttack: 1,
      cooldown: 0.92,
      range: 330,
      attackStyle: 'beam_frost',
      aoeRadius: 98,
      slowStrength: 0.42,
      slowDuration: 2.5,
    },
    4: {
      element: 'water',
      rank: 4,
      age: 2,
      nameRu: 'Ледниковый Дрейк',
      shortDescRu: 'Морозный шквал · 112 AoE · Замедление 46%',
      descriptionRu: 'Ледяной поток (112px AoE) с замедлением 46% на 2.7с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#b3f0ff',
      damage: 122,
      shotsPerAttack: 1,
      cooldown: 0.88,
      range: 348,
      attackStyle: 'beam_frost',
      aoeRadius: 112,
      slowStrength: 0.46,
      slowDuration: 2.7,
    },
    5: {
      element: 'water',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Зимы',
      shortDescRu: '122 AoE · Замедл. 50% · Талант «Кристаллизация»',
      descriptionRu: 'Каждый 3-й хит по охлаждённой цели вешает заморозку 0.95с и хрупкость +25% (2.6с).',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#ccf6ff',
      damage: 215,
      shotsPerAttack: 1,
      cooldown: 0.84,
      range: 368,
      attackStyle: 'beam_frost',
      aoeRadius: 122,
      slowStrength: 0.5,
      slowDuration: 2.9,
      talentNameRu: 'Кристаллизация',
      talentDescRu: 'Каждый 3-й ледяной хит по охлаждённой цели замораживает на 0.95с и даёт +25% урона след. удару (2.6с).',
      crystallizeEveryNHits: 3,
      crystallizeFreezeDur: 0.95,
      crystallizeBrittleDur: 2.6,
      crystallizeBrittleBonus: 0.25,
    },
    6: {
      element: 'water',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Глубин',
      shortDescRu: 'Аура +20% Воде и +20% контроля · Абсолютный Ноль',
      descriptionRu: 'Аура Дороги: +20% урона water-союзникам и +20% длительности контроля. Замедление 54%. Каждый 5-й залп: кольцо 205px, заморозка 1.4с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#e0fbff',
      damage: 380,
      shotsPerAttack: 1,
      cooldown: 0.8,
      range: 390,
      attackStyle: 'beam_frost',
      aoeRadius: 132,
      slowStrength: 0.54,
      slowDuration: 3.1,
      talentNameRu: 'Кристаллизация',
      talentDescRu: 'Каждый 3-й хит по охлаждённой цели замораживает на 0.95с + хрупкость 2.6с.',
      crystallizeEveryNHits: 3,
      crystallizeFreezeDur: 0.95,
      crystallizeBrittleDur: 2.6,
      crystallizeBrittleBonus: 0.25,
      roadAuraDamageBonus: 0.2,
      roadAuraWaterControlBonus: 0.2,
      auraDescRu: '+20% урона water-союзникам и +20% длительности контроля.',
      ultEveryNShots: 5,
      ultNameRu: 'Абсолютный Ноль',
      ultDescRu: 'Кольцо 205px: заморозка обычных 1.4с, боссам замедление 60% + хрупкость 3.2с.',
      ultAoeRadius: 205,
      ultFreezeDuration: 1.4,
      ultBossSlowStrength: 0.6,
      ultBrittleDuration: 3.2,
    },
  },

  nature: {
    1: {
      element: 'nature',
      rank: 1,
      age: 1,
      nameRu: 'Изумрудный Малыш',
      shortDescRu: '1 шип · Яд 7 DPS (до 3 стаков) · +1 HP замку',
      descriptionRu: 'Быстрый шип с накапливающимся ядом (7 DPS × 3 стака, 3.0с) и +1 HP замку при вылуплении.',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 19,
      shotsPerAttack: 1,
      cooldown: 0.74,
      range: 365,
      attackStyle: 'thorn',
      poisonDps: 7,
      poisonDuration: 3.0,
      poisonMaxStacks: 3,
      healOnHatch: 1,
    },
    2: {
      element: 'nature',
      rank: 2,
      age: 1,
      nameRu: 'Шипастый Страж',
      shortDescRu: 'Крупный шип · Яд 13 DPS',
      descriptionRu: 'Крупный ядовитый шип (13 DPS, 3.2с, до 3 стаков).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 36,
      shotsPerAttack: 1,
      cooldown: 0.72,
      range: 375,
      attackStyle: 'thorn',
      poisonDps: 13,
      poisonDuration: 3.2,
      poisonMaxStacks: 3,
    },
    3: {
      element: 'nature',
      rank: 3,
      age: 2,
      nameRu: 'Крылатый Древень',
      shortDescRu: 'Залп по 2 целям (34×2) · Яд 21 DPS',
      descriptionRu: 'Выпускает шипы одновременно по 2 целям (34×2) и накладывает яд 21 DPS (3.4с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 34,
      shotsPerAttack: 2,
      cooldown: 0.7,
      range: 395,
      attackStyle: 'multi_thorn',
      poisonDps: 21,
      poisonDuration: 3.4,
      poisonMaxStacks: 3,
    },
    4: {
      element: 'nature',
      rank: 4,
      age: 2,
      nameRu: 'Хранитель Рощи',
      shortDescRu: 'Залп по 3 целям (44×3) · Яд 33 DPS',
      descriptionRu: 'Тройной залп шипов по 3 целям (44×3) с ядом 33 DPS (3.6с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#b8ff8f',
      damage: 44,
      shotsPerAttack: 3,
      cooldown: 0.68,
      range: 412,
      attackStyle: 'multi_thorn',
      poisonDps: 33,
      poisonDuration: 3.6,
      poisonMaxStacks: 3,
    },
    5: {
      element: 'nature',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Леса',
      shortDescRu: '78×3 · Яд 52 DPS · Лечение · Корни 0.8с',
      descriptionRu: '3 цели (78×3), яд 52 DPS, +1 HP каждые 22 залпа. Талант «Корни»: 3 стака яда обездвиживают на 0.80с (КД 4.0с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#caffaa',
      damage: 78,
      shotsPerAttack: 3,
      cooldown: 0.66,
      range: 430,
      attackStyle: 'multi_thorn',
      poisonDps: 52,
      poisonDuration: 3.8,
      poisonMaxStacks: 3,
      healEveryNShots: 22,
      talentNameRu: 'Корни',
      talentDescRu: 'При 3 стаках яда обездвиживает цель на 0.80с (КД 4.0с).',
      rootPoisonStacks: 3,
      rootDuration: 0.8,
      rootCooldown: 4.0,
    },
    6: {
      element: 'nature',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Природы',
      shortDescRu: '108×4 · Чистый яд +20% · Ульта: Цветение Жизни',
      descriptionRu: 'Аура: +20% урона nature, тики яда игнорируют 100% брони. Яд 80 DPS, лечение каждые 18 залпов. Каждый 6-й залп: Цветение Жизни (6 целей ×1.45, корни 1.15с, +1 HP).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#e0ffbd',
      damage: 108,
      shotsPerAttack: 4,
      cooldown: 0.62,
      range: 450,
      attackStyle: 'multi_thorn',
      poisonDps: 80,
      poisonDuration: 4.0,
      poisonMaxStacks: 3,
      healEveryNShots: 18,
      talentNameRu: 'Корни',
      talentDescRu: 'При 3 стаках яда обездвиживает цель на 0.80с (КД 4.0с); лечение каждые 18 залпов.',
      rootPoisonStacks: 3,
      rootDuration: 0.8,
      rootCooldown: 4.0,
      roadAuraDamageBonus: 0.2,
      roadAuraPoisonTrueDamage: true,
      auraDescRu: '+20% урона nature-союзникам; тики яда игнорируют 100% брони.',
      ultEveryNShots: 6,
      ultNameRu: 'Цветение Жизни',
      ultDescRu: '6 целей ×1.45 урона, корни на 1.15с и +1 HP замку.',
      ultTargets: 6,
      ultBonusMult: 1.45,
      ultRootDuration: 1.15,
      ultHealBase: 1,
    },
  },

  light: {
    1: {
      element: 'light',
      rank: 1,
      age: 1,
      nameRu: 'Искра Рассвета',
      shortDescRu: 'Цепь 2 цели (×0.72) · Дальний радиус',
      descriptionRu: 'Цепная молния по 2 врагам (второй удар 72% урона) на дальней дистанции.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 20,
      shotsPerAttack: 1,
      cooldown: 0.98,
      range: 430,
      attackStyle: 'chain_light',
      chainTargets: 2,
      chainJumpFactor: 0.72,
      chainJumpRadius: 260,
    },
    2: {
      element: 'light',
      rank: 2,
      age: 1,
      nameRu: 'Сияющий Искровик',
      shortDescRu: 'Цепь 3 цели (×0.75 за скачок)',
      descriptionRu: 'Молния перепрыгивает на 3 врагов (×0.75 за каждый скачок).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 36,
      shotsPerAttack: 1,
      cooldown: 0.95,
      range: 442,
      attackStyle: 'chain_light',
      chainTargets: 3,
      chainJumpFactor: 0.75,
      chainJumpRadius: 260,
    },
    3: {
      element: 'light',
      rank: 3,
      age: 2,
      nameRu: 'Грозовой Страж',
      shortDescRu: 'Цепь 4 цели (×0.78) · Шок 1.8с (+15% крит)',
      descriptionRu: 'Цепь на 4 цели (×0.78 за скачок) + Шок на 1.8с (+15% крит-шанс по цели).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 66,
      shotsPerAttack: 1,
      cooldown: 0.92,
      range: 460,
      attackStyle: 'chain_light',
      chainTargets: 4,
      chainJumpFactor: 0.78,
      chainJumpRadius: 260,
      shockDuration: 1.8,
      shockCritBonus: 0.15,
    },
    4: {
      element: 'light',
      rank: 4,
      age: 2,
      nameRu: 'Небесный Архонт',
      shortDescRu: 'Цепь 5 целей · Шок 2.2с (+15% крит)',
      descriptionRu: 'Молния на 5 целей (×0.78 за скачок) с наложением Шока на 2.2с.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff8bd',
      damage: 118,
      shotsPerAttack: 1,
      cooldown: 0.88,
      range: 478,
      attackStyle: 'chain_light',
      chainTargets: 5,
      chainJumpFactor: 0.78,
      chainJumpRadius: 260,
      shockDuration: 2.2,
      shockCritBonus: 0.15,
    },
    5: {
      element: 'light',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Зенита',
      shortDescRu: 'Цепь 6 целей · Резонанс Света +15% Haste',
      descriptionRu: 'Цепь на 6 целей (×0.80). Талант «Резонанс Света»: +15% скорости атаки соседним постам (<= 345px).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fffbd1',
      damage: 208,
      shotsPerAttack: 1,
      cooldown: 0.84,
      range: 498,
      attackStyle: 'chain_light',
      chainTargets: 6,
      chainJumpFactor: 0.8,
      chainJumpRadius: 260,
      shockDuration: 2.2,
      shockCritBonus: 0.15,
      talentNameRu: 'Резонанс Света',
      talentDescRu: '+15% скорости атаки соседним боевым постам в радиусе 345px.',
      neighborHasteBonus: 0.15,
      neighborHasteRadius: 345,
    },
    6: {
      element: 'light',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Света',
      shortDescRu: 'Аура +20% Свету · Соседям +22% · Небесный Суд',
      descriptionRu: 'Цепь 7 целей (×0.80), соседям +22% AS, аура +20% урона light. Каждый 5-й залп: стан лидера 1.0с и 100% урон цепи по всем 7 целям.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#ffffff',
      damage: 365,
      shotsPerAttack: 1,
      cooldown: 0.8,
      range: 520,
      attackStyle: 'chain_light',
      chainTargets: 7,
      chainJumpFactor: 0.8,
      chainJumpRadius: 260,
      shockDuration: 2.2,
      shockCritBonus: 0.15,
      talentNameRu: 'Резонанс Света',
      talentDescRu: '+22% скорости атаки соседним боевым постам в радиусе 345px.',
      neighborHasteBonus: 0.22,
      neighborHasteRadius: 345,
      roadAuraDamageBonus: 0.2,
      auraDescRu: '+20% урона всем light-союзникам на дороге.',
      ultEveryNShots: 5,
      ultNameRu: 'Небесный Суд',
      ultDescRu: 'Стан лидера на 1.0с и 100% урона цепи без затухания по всем 7 целям.',
      ultTargets: 7,
      ultStunDuration: 1.0,
      ultChainNoDecay: true,
    },
  },

  dark: {
    1: {
      element: 'dark',
      rank: 1,
      age: 1,
      nameRu: 'Тень Бездны',
      shortDescRu: '50% игнор брони · ×1.35 боссам',
      descriptionRu: 'Тёмный снаряд (42 ур.) игнорирует 50% брони и наносит ×1.35 урона боссам.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 42,
      shotsPerAttack: 1,
      cooldown: 1.22,
      range: 415,
      attackStyle: 'dark_orb',
      armorPenetration: 0.5,
      bossBonusMult: 1.35,
    },
    2: {
      element: 'dark',
      rank: 2,
      age: 1,
      nameRu: 'Сумрачный Охотник',
      shortDescRu: '75% игнор брони · ×1.45 боссам',
      descriptionRu: 'Тяжёлый выстрел (80 ур.) с 75% пробитием брони и ×1.45 по боссам.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 80,
      shotsPerAttack: 1,
      cooldown: 1.18,
      range: 428,
      attackStyle: 'dark_orb',
      armorPenetration: 0.75,
      bossBonusMult: 1.45,
    },
    3: {
      element: 'dark',
      rank: 3,
      age: 2,
      nameRu: 'Страж Бездны',
      shortDescRu: '100% игнор · ×1.55 боссам · Метка Бездны',
      descriptionRu: 'Сфера Бездны (154 ур.): 100% игнор брони, ×1.55 боссам и Метка Бездны (3.5с, копит 15% входящего урона).',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 154,
      shotsPerAttack: 1,
      cooldown: 1.12,
      range: 445,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.55,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
    },
    4: {
      element: 'dark',
      rank: 4,
      age: 2,
      nameRu: 'Каратель Пустоты',
      shortDescRu: '100% игнор · ×1.65 боссам · Метка Бездны',
      descriptionRu: 'Сокрушительная сфера (296 ур.), 100% игнор брони, ×1.65 боссам и Метка Бездны.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#ebbaff',
      damage: 296,
      shotsPerAttack: 1,
      cooldown: 1.06,
      range: 462,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.65,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
    },
    5: {
      element: 'dark',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Пустоты',
      shortDescRu: '×1.75 боссам · Талант «Приговор» (<30% HP ×1.55)',
      descriptionRu: '565 ур., 100% игнор, ×1.75 боссам. Талант «Приговор»: по врагам с HP < 30% бьёт ×1.55 критом и взрывает Метку Бездны.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#f3d1ff',
      damage: 565,
      shotsPerAttack: 1,
      cooldown: 1.02,
      range: 480,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.75,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
      talentNameRu: 'Приговор',
      talentDescRu: 'По целям с HP < 30% наносит ×1.55 крит и взрывает накопленный урон Метки Бездны.',
      executeHpThreshold: 0.3,
      executeCritMult: 1.55,
    },
    6: {
      element: 'dark',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Бездны',
      shortDescRu: 'Аура +20% Тьме и +20% пробития всем · Сингулярность',
      descriptionRu: '1060 ур., ×1.90 боссам. Аура: +20% урона dark и +20% пробития брони всем на дороге. Каждый 5-й залп: 145px откат на 42px + ×1.85 чистого урона.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#ffffff',
      damage: 1060,
      shotsPerAttack: 1,
      cooldown: 0.96,
      range: 500,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.9,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
      talentNameRu: 'Приговор',
      talentDescRu: 'По целям с HP < 30% крит ×1.55 и взрыв Метки Бездны.',
      executeHpThreshold: 0.3,
      executeCritMult: 1.55,
      roadAuraDamageBonus: 0.2,
      roadAuraDarkArmorPen: 0.2,
      auraDescRu: '+20% урона dark-союзникам и +20% пробития брони всем драконам на дороге.',
      ultEveryNShots: 5,
      ultNameRu: 'Разлом Сингулярности',
      ultDescRu: 'Взрыв 145px отбрасывает врагов на 42px назад и наносит ×1.85 чистого урона.',
      ultAoeRadius: 145,
      ultPullBackDist: 42,
      ultBonusMult: 1.85,
    },
  },
};

export function getSoloSpec(el: BaseElement, rank: SoloRank): SoloDragonSpec {
  return SOLO_ELEMENT_PROGRESSION[el][rank];
}

// ==================== GDD v3.4 TITAN VII REGISTRY (5 ABSOLUTES + 10 SUPER-HYBRIDS) ====================
export const TITAN_VII_REGISTRY: Record<TitanId, TitanSpec> = {
  // ==================== 5 PRIMORDIAL ABSOLUTES VII ====================
  fire: {
    id: 'fire',
    mergeKey: 'fire_fire',
    codename: 'ignis_absolute',
    isPrimordialAbsolute: true,
    isHybrid: false,
    recipe: ['fire', 'fire'],
    elements: ['fire'],
    primaryElement: 'fire',
    nameRu: 'Игнис, Абсолют Пламени VII',
    shortNameRu: 'Игнис VII',
    shortAbilityRu: 'Домен: тление 30 DPS всем · Ульта: 3 метеора + кратеры',
    descriptionRu: 'Домен: +35% урона огненным, все враги постоянно тлеют (30 DPS). Поток 150 AoE, ожог 115 DPS. Ульта (каждый 5-й): 3 метеора по 1050 AoE + лавовые кратеры (3.5с, 90 DPS).',
    color: '#ff5e2b',
    secondaryColor: '#ffd147',
    damage: 860,
    shotsPerAttack: 1,
    cooldown: 0.78,
    range: 440,
    attackStyle: 'beam_fire',
    aoeRadius: 150,
    burnDps: 115,
    burnDuration: 4.0,
    domainDamageBonus: 0.35,
    domainGlobalBurnDps: 30,
    domainDescRu: 'Все враги на дороге постоянно тлеют (30 DPS); +35% урона fire-союзникам и гибридам.',
    ultEveryNShots: 5,
    ultNameRu: 'Метеорный Катаклизм Игниса',
    ultDescRu: '3 метеора по 1050 AoE и лавовые кратеры (3.5с, 90 DPS).',
    ultMeteorCount: 3,
    ultMeteorDamage: 1050,
    ultAoeRadius: 170,
    ultCraterDuration: 3.5,
    ultCraterDps: 90,
  },
  water: {
    id: 'water',
    mergeKey: 'water_water',
    codename: 'boreas_absolute',
    isPrimordialAbsolute: true,
    isHybrid: false,
    recipe: ['water', 'water'],
    elements: ['water'],
    primaryElement: 'water',
    nameRu: 'Борей, Абсолют Зимы VII',
    shortNameRu: 'Борей VII',
    shortAbilityRu: 'Домен: замедл. >=20% всей карте · Ульта: глобал-лёд 1.5с',
    descriptionRu: 'Домен: +35% урона водным, все враги на карте замедлены минимум на 20%. Ульта (каждый 5-й): глобальная заморозка всей карты на 1.5с (боссов 0.75с + хрупкость +35%).',
    color: '#36b5ff',
    secondaryColor: '#c7f5ff',
    damage: 700,
    shotsPerAttack: 1,
    cooldown: 0.76,
    range: 440,
    attackStyle: 'beam_frost',
    aoeRadius: 145,
    slowStrength: 0.58,
    slowDuration: 3.5,
    freezeChance: 0.45,
    freezeDuration: 1.25,
    brittleDuration: 3.2,
    brittleBonus: 0.35,
    domainDamageBonus: 0.35,
    domainGlobalMinSlow: 0.2,
    domainDescRu: 'Все враги на карте замедлены минимум на 20%; +35% урона water-союзникам и гибридам.',
    ultEveryNShots: 5,
    ultNameRu: 'Вечная Мерзлота',
    ultDescRu: 'Глобальная заморозка всей карты на 1.5с (боссов 0.75с + хрупкость +35%).',
    ultGlobalFreezeDuration: 1.5,
    ultGlobalFreezeBossDuration: 0.75,
    ultBrittleBonus: 0.35,
  },
  nature: {
    id: 'nature',
    mergeKey: 'nature_nature',
    codename: 'yggdrasil_absolute',
    isPrimordialAbsolute: true,
    isHybrid: false,
    recipe: ['nature', 'nature'],
    elements: ['nature'],
    primaryElement: 'nature',
    nameRu: 'Иггдрасиль, Абсолют Жизни VII',
    shortNameRu: 'Иггдрасиль VII',
    shortAbilityRu: '162×5 · Чистый яд 115 · Домен: +2 HP / +25🪙 в конце волны',
    descriptionRu: 'Домен: +35% урона природе, в конце волны +2 HP замку (при полном HP +25🪙). 162×5 шипов, чистый яд 115 DPS. Ульта (каждый 6-й): корни на 8 лидеров (1.6с) + бурст яда.',
    color: '#42d65c',
    secondaryColor: '#caff9e',
    damage: 162,
    shotsPerAttack: 5,
    cooldown: 0.64,
    range: 495,
    attackStyle: 'triple_thorn',
    poisonDps: 115,
    poisonDuration: 4.5,
    poisonTrueDamage: true,
    domainDamageBonus: 0.35,
    domainWaveEndHeal: 2,
    domainWaveEndFullHpGold: 25,
    domainDescRu: 'В конце волны +2 HP замку (при полном HP +25🪙); +35% урона nature-союзникам и гибридам.',
    ultEveryNShots: 6,
    ultNameRu: 'Гнев Древа Жизни',
    ultDescRu: 'Корни на 8 лидеров (1.6с) и мгновенный бурст накопленных стаков яда.',
    ultRootTargets: 8,
    ultRootDuration: 1.6,
    ultBurstsPoisonStacks: true,
  },
  light: {
    id: 'light',
    mergeKey: 'light_light',
    codename: 'helios_absolute',
    isPrimordialAbsolute: true,
    isHybrid: false,
    recipe: ['light', 'light'],
    elements: ['light'],
    primaryElement: 'light',
    nameRu: 'Гелиос, Абсолют Зенита VII',
    shortNameRu: 'Гелиос VII',
    shortAbilityRu: 'Цепь 8 целей (×0.88) · Домен: +14% AS всем (+28% соседям)',
    descriptionRu: 'Домен: +35% урона свету, +14% скорости атаки всем постам (соседям +28%). Цепь 8 целей (620 ур., ×0.88). Ульта (каждый 5-й): небесный луч 650 ур. всем + шок 3.0с.',
    color: '#ffd94a',
    secondaryColor: '#ffffff',
    damage: 620,
    shotsPerAttack: 1,
    cooldown: 0.74,
    range: 565,
    attackStyle: 'chain_light',
    chainTargets: 8,
    chainJumpFactor: 0.88,
    globalHasteBonus: 0.14,
    neighborHasteBonus: 0.28,
    domainDamageBonus: 0.35,
    domainDescRu: '+14% скорости атаки всем постам (соседям +28%); +35% урона light-союзникам и гибридам.',
    ultEveryNShots: 5,
    ultNameRu: 'Солнечный Зенит',
    ultDescRu: 'Небесный луч на 650 урона по всем врагам на экране + шок 3.0с.',
    ultGlobalDamage: 650,
    ultShockDuration: 3.0,
  },
  dark: {
    id: 'dark',
    mergeKey: 'dark_dark',
    codename: 'erebus_absolute',
    isPrimordialAbsolute: true,
    isHybrid: false,
    recipe: ['dark', 'dark'],
    elements: ['dark'],
    primaryElement: 'dark',
    nameRu: 'Эреб, Абсолют Пустоты VII',
    shortNameRu: 'Эреб VII',
    shortAbilityRu: '1980 ур. · ×2.15 боссам · Казнь <12% · Ульта 3200 ур.',
    descriptionRu: 'Домен: +35% урона тьме, казнь врагов с HP < 12% (боссов < 5%). 1980 ур., 100% игнор брони, ×2.15 боссам. Ульта (каждый 4-й): сингулярность 180px, откат 60px + 3200 чистого урона.',
    color: '#b05cff',
    secondaryColor: '#f5d4ff',
    damage: 1980,
    shotsPerAttack: 1,
    cooldown: 0.9,
    range: 545,
    attackStyle: 'dark_orb',
    armorPenetration: 1.0,
    bossBonusMult: 2.15,
    domainDamageBonus: 0.35,
    domainExecuteHpThreshold: 0.12,
    domainExecuteBossHpThreshold: 0.05,
    domainDescRu: 'Казнь врагов с HP < 12% (боссов < 5%) при ударе Эреба; +35% урона dark-союзникам и гибридам.',
    ultEveryNShots: 4,
    ultNameRu: 'Сингулярность Пустоты',
    ultDescRu: 'Сингулярность 180px: откат на 60px назад и 3200 чистого урона (×1.25 боссам).',
    ultAoeRadius: 180,
    ultPullBackDist: 60,
    ultTrueDamage: 3200,
  },

  // ==================== 10 SUPER-HYBRIDS VII ====================
  fire_water: {
    id: 'fire_water',
    mergeKey: 'fire_water',
    codename: 'steam',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['fire', 'water'],
    elements: ['fire', 'water'],
    primaryElement: 'fire',
    secondaryElement: 'water',
    nameRu: 'Паровой Титан VII',
    shortNameRu: 'Паровой VII',
    shortAbilityRu: 'Авто-Термошок · Ожог 95 DPS · Снижение брони -0.15',
    descriptionRu: 'Паровой гейзер (138 AoE, -45% скорости, ожог 95 DPS): запускает Авто-Термошок и навсегда снижает броню цели на 0.15 за каждый удар (до 0).',
    color: '#ff7a45',
    secondaryColor: '#48c8ff',
    damage: 860,
    shotsPerAttack: 1,
    cooldown: 0.8,
    range: 405,
    attackStyle: 'steam_geyser',
    aoeRadius: 138,
    slowStrength: 0.45,
    slowDuration: 2.8,
    burnDps: 95,
    burnDuration: 3.5,
    autoThermalShock: true,
    armorShredPerHit: 0.15,
  },
  fire_nature: {
    id: 'fire_nature',
    mergeKey: 'fire_nature',
    codename: 'wildfire',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['fire', 'nature'],
    elements: ['fire', 'nature'],
    primaryElement: 'fire',
    secondaryElement: 'nature',
    nameRu: 'Титан Дикого Огня VII',
    shortNameRu: 'Дикий Огонь VII',
    shortAbilityRu: 'Цепной взрыв 560 AoE · Ожог 88 + Яд 88',
    descriptionRu: 'Споры (135 AoE, ожог 88 + яд 88): смерть заражённой цели вызывает цепной взрыв на 560 AoE и перекидывает ожог + яд на соседей.',
    color: '#ff6f26',
    secondaryColor: '#58df5e',
    damage: 840,
    shotsPerAttack: 1,
    cooldown: 0.76,
    range: 435,
    attackStyle: 'wildfire_spores',
    aoeRadius: 135,
    burnDps: 88,
    burnDuration: 3.5,
    poisonDps: 88,
    poisonDuration: 3.5,
    wildfireDetonateDamage: 560,
    wildfireDetonateRadius: 132,
    wildfireSpreadsStatuses: true,
  },
  fire_light: {
    id: 'fire_light',
    mergeKey: 'fire_light',
    codename: 'solar',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['fire', 'light'],
    elements: ['fire', 'light'],
    primaryElement: 'fire',
    secondaryElement: 'light',
    nameRu: 'Солнечный Феникс VII',
    shortNameRu: 'Солн. Феникс VII',
    shortAbilityRu: 'Цепь 5 целей (×0.85) + Взрыв 86px в каждой',
    descriptionRu: 'Солнечная цепь по 5 целям (920 ур., ×0.85 за скачок): в каждой из 5 точек происходит огненный взрыв 86px AoE!',
    color: '#ff7d2e',
    secondaryColor: '#ffe45e',
    damage: 920,
    shotsPerAttack: 1,
    cooldown: 0.8,
    range: 535,
    attackStyle: 'solar_chain',
    chainTargets: 5,
    chainJumpFactor: 0.85,
    chainExplosionRadius: 86,
    aoeRadius: 86,
  },
  fire_dark: {
    id: 'fire_dark',
    mergeKey: 'fire_dark',
    codename: 'shadowflame',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['fire', 'dark'],
    elements: ['fire', 'dark'],
    primaryElement: 'fire',
    secondaryElement: 'dark',
    nameRu: 'Титан Теневого Пламени VII',
    shortNameRu: 'Тен. Пламя VII',
    shortAbilityRu: '1620 ур. · ×1.95 боссам · Озеро чёрного огня 260 DPS',
    descriptionRu: '1620 ур., 100% игнор, ×1.95 боссам. Оставляет озеро чёрного огня (r: 112, 3.0с, 260 чистого DPS + блокирует регенерацию командиров).',
    color: '#d94848',
    secondaryColor: '#a24dff',
    damage: 1620,
    shotsPerAttack: 1,
    cooldown: 0.86,
    range: 470,
    attackStyle: 'shadowflame_bolt',
    armorPenetration: 1.0,
    bossBonusMult: 1.95,
    puddleRadius: 112,
    puddleDuration: 3.0,
    puddleDps: 260,
    puddleTrueDamage: true,
    puddleBlocksRegen: true,
  },
  water_nature: {
    id: 'water_nature',
    mergeKey: 'water_nature',
    codename: 'lagoon',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['water', 'nature'],
    elements: ['water', 'nature'],
    primaryElement: 'water',
    secondaryElement: 'nature',
    nameRu: 'Титан Лагуны VII',
    shortNameRu: 'Лагуна VII',
    shortAbilityRu: '138 AoE · Яд 92 · +1 HP / 12 залпов · Смыв 32px',
    descriptionRu: 'Приливной вихрь (138 AoE, -50% скорости, яд 92 DPS): каждые 12 залпов лечит +1 HP замку и смывает врагов на 32px назад.',
    color: '#2fd0c8',
    secondaryColor: '#56e074',
    damage: 780,
    shotsPerAttack: 1,
    cooldown: 0.76,
    range: 415,
    attackStyle: 'lagoon_vortex',
    aoeRadius: 138,
    slowStrength: 0.5,
    slowDuration: 3.0,
    poisonDps: 92,
    poisonDuration: 3.5,
    healEveryNShots: 12,
    pullBackDist: 32,
  },
  water_light: {
    id: 'water_light',
    mergeKey: 'water_light',
    codename: 'aurora',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['water', 'light'],
    elements: ['water', 'light'],
    primaryElement: 'water',
    secondaryElement: 'light',
    nameRu: 'Призматический Титан VII',
    shortNameRu: 'Призматик VII',
    shortAbilityRu: 'Цепь 6 целей · 100% заморозка 1.0с + Хрупкость 3.0с',
    descriptionRu: 'Призматическая цепь по 6 целям (680 ур., ×0.90): 100% заморозка на 1.0с (боссам КД 3.5с) и хрупкость на 3.0с.',
    color: '#46ccff',
    secondaryColor: '#ffe76b',
    damage: 680,
    shotsPerAttack: 1,
    cooldown: 0.78,
    range: 535,
    attackStyle: 'aurora_chain',
    chainTargets: 6,
    chainJumpFactor: 0.9,
    freezeChance: 1.0,
    freezeDuration: 1.0,
    freezeBossCooldown: 3.5,
    brittleDuration: 3.0,
    brittleBonus: 0.25,
  },
  water_dark: {
    id: 'water_dark',
    mergeKey: 'water_dark',
    codename: 'abyssal',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['water', 'dark'],
    elements: ['water', 'dark'],
    primaryElement: 'water',
    secondaryElement: 'dark',
    nameRu: 'Глубинный Левиафан VII',
    shortNameRu: 'Левиафан VII',
    shortAbilityRu: '75% игнор · -58% скорости · Откат 44px (14px боссам)',
    descriptionRu: 'Воронка глубин (140 AoE, 75% игнор брони, замедление 58%): откатывает обычных/элитных врагов на 44px назад, а боссов на 14px (КД 1.6с).',
    color: '#3c8dff',
    secondaryColor: '#9b52ff',
    damage: 1080,
    shotsPerAttack: 1,
    cooldown: 0.84,
    range: 425,
    attackStyle: 'abyssal_vortex',
    aoeRadius: 140,
    armorPenetration: 0.75,
    slowStrength: 0.58,
    slowDuration: 3.2,
    pullBackDist: 44,
    pullBackBossDist: 14,
  },
  nature_light: {
    id: 'nature_light',
    mergeKey: 'nature_light',
    codename: 'sunbloom',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['nature', 'light'],
    elements: ['nature', 'light'],
    primaryElement: 'nature',
    secondaryElement: 'light',
    nameRu: 'Титан Солнечного Цветения VII',
    shortNameRu: 'Солн. Цветение VII',
    shortAbilityRu: 'Пробивной луч · +26% Haste соседям · +15🪙 / 12 залпов',
    descriptionRu: 'Пробивной луч (620 ур., cd 0.60с, яд 90 DPS): даёт +26% Haste соседним постам, а каждый 12-й залп приносит +15🪙.',
    color: '#63e26c',
    secondaryColor: '#ffe259',
    damage: 620,
    shotsPerAttack: 1,
    cooldown: 0.6,
    range: 480,
    attackStyle: 'sunbloom_ray',
    piercingRay: true,
    poisonDps: 90,
    poisonDuration: 3.5,
    neighborHasteBonus: 0.26,
    goldEveryNShots: 12,
    goldEveryNShotsAmount: 15,
  },
  nature_dark: {
    id: 'nature_dark',
    mergeKey: 'nature_dark',
    codename: 'nightshade',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['nature', 'dark'],
    elements: ['nature', 'dark'],
    primaryElement: 'nature',
    secondaryElement: 'dark',
    nameRu: 'Титан Сумрачных Терний VII',
    shortNameRu: 'Сумр. Тернии VII',
    shortAbilityRu: '390×3 · 100% игнор · Яд 112 ×2.1 (<50% HP) + перенос',
    descriptionRu: 'Тройной залп проклятых шипов (390×3, 100% игнор брони): яд 112 DPS бьёт ×2.1 по целям с HP < 50% и перепрыгивает при смерти.',
    color: '#36c970',
    secondaryColor: '#a654ff',
    damage: 390,
    shotsPerAttack: 3,
    cooldown: 0.72,
    range: 470,
    attackStyle: 'nightshade_thorn',
    armorPenetration: 1.0,
    poisonDps: 112,
    poisonDuration: 4.0,
    poisonLowHpThreshold: 0.5,
    poisonLowHpMult: 2.1,
    poisonSpreadOnDeath: true,
  },
  light_dark: {
    id: 'light_dark',
    mergeKey: 'light_dark',
    codename: 'eclipse',
    isPrimordialAbsolute: false,
    isHybrid: true,
    recipe: ['light', 'dark'],
    elements: ['light', 'dark'],
    primaryElement: 'light',
    secondaryElement: 'dark',
    nameRu: 'Владыка Затмения VII',
    shortNameRu: 'Затмение VII',
    shortAbilityRu: 'Цепь 5 (×0.82) · Игнор 100% · Крит 30% ×1.9 (>85% / <20% HP)',
    descriptionRu: 'Астральная цепь на 5 целей (960 ур., ×0.82 за скачок, 100% игнор брони): крит 30% ×1.9; гарантированный 100% крит по врагам с HP > 85% или HP < 20%.',
    color: '#ffdb58',
    secondaryColor: '#b760ff',
    damage: 960,
    shotsPerAttack: 1,
    cooldown: 0.82,
    range: 560,
    attackStyle: 'eclipse_chain',
    chainTargets: 5,
    chainJumpFactor: 0.82,
    armorPenetration: 1.0,
    critChance: 0.3,
    critMult: 1.9,
    guaranteedCritHighHp: 0.85,
    guaranteedCritLowHp: 0.2,
  },
};

export function getTitanSpec(id: TitanId): TitanSpec {
  return TITAN_VII_REGISTRY[id];
}

export const ALL_TITANS: TitanSpec[] = TITAN_IDS.map((id) => TITAN_VII_REGISTRY[id]);

export interface MergeResultInfo {
  targetRank: DragonRank;
  dragonId: TitanId | BaseElement;
  mergeKey: MergeKey;
  elA: BaseElement;
  elB: BaseElement;
  isHybrid: boolean;
  isPrimordialAbsolute: boolean;
  soloSpec?: SoloDragonSpec;
  titanSpec?: TitanSpec;
}

/**
 * Unified GDD v3.1 2-Merge rule (`1 + 1`):
 * - Preconditions: `a.id !== b.id`, both `'active'`, `a.rank === b.rank`, `a.rank < 7`.
 * - Ranks 1..5 (Solo phase): allowed ONLY when `a.element === b.element`, producing `(rank + 1)` solo dragon (`isHybrid = false`, `isPrimordialAbsolute = false`).
 * - Rank 6 + Rank 6 (Grand Synthesis): allowed for ANY pair `(elA, elB)`, producing Rank 7 Titan (`5` Primordial Absolutes + `10` Super-Hybrids).
 */
export function evaluateTwoMerge(a: Guardian, b: Guardian): MergeResultInfo | null {
  if (a.id === b.id) return null;
  if (a.state !== 'active' || b.state !== 'active') return null;
  if (a.rank !== b.rank || a.rank < 1 || a.rank >= 7) return null;

  if (a.rank <= 5) {
    if (a.element !== b.element) return null;
    const el = a.element;
    const targetRank = (a.rank + 1) as SoloRank;
    const soloSpec = getSoloSpec(el, targetRank);
    const mergeKey = `${el}_${el}` as MergeKey;
    return {
      targetRank,
      dragonId: el,
      mergeKey,
      elA: el,
      elB: el,
      isHybrid: false,
      isPrimordialAbsolute: false,
      soloSpec,
    };
  }

  const mergeKey = normalizeMergeKey(a.element, b.element);
  const dragonId = mergeKeyToDragonId(mergeKey);
  const titanSpec = getTitanSpec(dragonId);
  const isPrimordialAbsolute = a.element === b.element;
  const isHybrid = !isPrimordialAbsolute;
  return {
    targetRank: 7,
    dragonId,
    mergeKey,
    elA: titanSpec.recipe[0],
    elB: titanSpec.recipe[1],
    isHybrid,
    isPrimordialAbsolute,
    titanSpec,
  };
}

export function getMergePreviewText(result: MergeResultInfo): string {
  if (result.titanSpec) {
    return `✦ ${result.titanSpec.shortNameRu}`;
  }
  const spec = result.soloSpec ?? getSoloSpec(result.elA, result.targetRank as SoloRank);
  return `→ ${spec.nameRu} ${RANK_ROMAN[result.targetRank]}`;
}

export function getEffectiveDps(
  spec: SoloDragonSpec | TitanSpec,
  hasteMult = 1,
  damageMult = 1
): number {
  const shots = spec.shotsPerAttack ?? 1;
  const critChance = 'critChance' in spec ? (spec.critChance ?? 0) : 0;
  const critMult = 'critMult' in spec ? (spec.critMult ?? 1) : 1;
  const critAvg = critChance > 0 && critMult > 1 ? 1 + critChance * (critMult - 1) : 1;
  const effectiveCooldown = spec.cooldown / Math.max(0.5, hasteMult);
  return Math.round(((spec.damage * damageMult * shots * critAvg) / effectiveCooldown) * 10) / 10;
}


