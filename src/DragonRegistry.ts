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

// ==================== GDD v3.1 SOLO PROGRESSION (5 ELEMENTS x RANKS 1..6) ====================
export const SOLO_ELEMENT_PROGRESSION: Record<BaseElement, Record<SoloRank, SoloDragonSpec>> = {
  fire: {
    1: {
      element: 'fire',
      rank: 1,
      age: 1,
      nameRu: 'Огненный Малыш',
      shortDescRu: 'Огненный шар · 80 AoE · Ожог 6 DPS',
      descriptionRu: 'Бросает огненный шар (80px AoE) и поджигает цели на 6 DPS (2.0с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 30,
      shotsPerAttack: 1,
      cooldown: 1.05,
      range: 310,
      attackStyle: 'fireball',
      aoeRadius: 80,
      burnDps: 6,
      burnDuration: 2.0,
    },
    2: {
      element: 'fire',
      rank: 2,
      age: 1,
      nameRu: 'Огненный Искровик',
      shortDescRu: 'Крупный шар · 100 AoE · Ожог 12 DPS',
      descriptionRu: 'Усиленный огненный шар (100px AoE) с ожогом 12 DPS на 2.5с.',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 62,
      shotsPerAttack: 1,
      cooldown: 1.0,
      range: 320,
      attackStyle: 'fireball',
      aoeRadius: 100,
      burnDps: 12,
      burnDuration: 2.5,
    },
    3: {
      element: 'fire',
      rank: 3,
      age: 2,
      nameRu: 'Пламенный Страж',
      shortDescRu: 'Конус огня · 125 AoE · Ожог 22 DPS',
      descriptionRu: 'Крылатый страж: конус пламени (125px AoE) и горение 22 DPS (3.0с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 127,
      shotsPerAttack: 1,
      cooldown: 0.94,
      range: 335,
      attackStyle: 'beam_fire',
      aoeRadius: 125,
      burnDps: 22,
      burnDuration: 3.0,
    },
    4: {
      element: 'fire',
      rank: 4,
      age: 2,
      nameRu: 'Багровый Дрейк',
      shortDescRu: 'Мощный поток · 140 AoE · Ожог 38 DPS',
      descriptionRu: 'Мощный поток огненного дыхания (140px AoE) и горение 38 DPS (3.2с).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffaa3b',
      damage: 260,
      shotsPerAttack: 1,
      cooldown: 0.88,
      range: 350,
      attackStyle: 'beam_fire',
      aoeRadius: 140,
      burnDps: 38,
      burnDuration: 3.2,
    },
    5: {
      element: 'fire',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Пламени',
      shortDescRu: '150 AoE · Ожог 65 DPS · Выжженная тропа',
      descriptionRu: 'Поток пламени (150px AoE, 65 DPS). Каждый 4-й залп оставляет лавовый очаг (r: 95, 2.4с, 75 DPS).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffbb4a',
      damage: 536,
      shotsPerAttack: 1,
      cooldown: 0.84,
      range: 368,
      attackStyle: 'beam_fire',
      aoeRadius: 150,
      burnDps: 65,
      burnDuration: 3.5,
      talentNameRu: 'Выжженная тропа',
      talentDescRu: 'Каждый 4-й залп создаёт огненную лужу (r: 95, 2.4с, 75 DPS).',
      puddleEveryNShots: 4,
      puddleRadius: 95,
      puddleDuration: 2.4,
      puddleDps: 75,
    },
    6: {
      element: 'fire',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Пламени',
      shortDescRu: 'Аура +25% Огню · Ульта: Метеорный Катаклизм',
      descriptionRu: 'Аура Дороги: +25% урона всем fire-союзникам. Каждый 5-й залп: Метеорный Катаклизм (×1.75 ур., 190px AoE + детонация Горения).',
      color: ELEMENT_COLORS.fire,
      secondaryColor: '#ffd466',
      damage: 1080,
      shotsPerAttack: 1,
      cooldown: 0.78,
      range: 390,
      attackStyle: 'beam_fire',
      aoeRadius: 165,
      burnDps: 112,
      burnDuration: 3.8,
      talentNameRu: 'Выжженная тропа',
      talentDescRu: 'Каждый 4-й залп создаёт огненную лужу (r: 95, 2.4с, 75 DPS).',
      puddleEveryNShots: 4,
      puddleRadius: 95,
      puddleDuration: 2.4,
      puddleDps: 75,
      roadAuraDamageBonus: 0.25,
      auraDescRu: '+25% урона всем fire-союзникам на дороге.',
      ultEveryNShots: 5,
      ultNameRu: 'Метеорный Катаклизм',
      ultDescRu: '×1.75 урона в 190px AoE и мгновенная детонация остатка Горения.',
      ultBonusMult: 1.75,
      ultAoeRadius: 190,
      ultDetonatesBurn: true,
    },
  },

  water: {
    1: {
      element: 'water',
      rank: 1,
      age: 1,
      nameRu: 'Ледяной Малыш',
      shortDescRu: 'Водная капля · 65 AoE · Замедление 28%',
      descriptionRu: 'Всплеск воды (65px AoE), замедляющий врагов на 28% на 2.0с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 22,
      shotsPerAttack: 1,
      cooldown: 0.95,
      range: 305,
      attackStyle: 'water_drop',
      aoeRadius: 65,
      slowStrength: 0.28,
      slowDuration: 2.0,
    },
    2: {
      element: 'water',
      rank: 2,
      age: 1,
      nameRu: 'Водный Всплеск',
      shortDescRu: 'Всплеск · 85 AoE · Замедление 36%',
      descriptionRu: 'Холодный всплеск (85px AoE), замедляющий на 36% на 2.4с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 46,
      shotsPerAttack: 1,
      cooldown: 0.92,
      range: 315,
      attackStyle: 'water_drop',
      aoeRadius: 85,
      slowStrength: 0.36,
      slowDuration: 2.4,
    },
    3: {
      element: 'water',
      rank: 3,
      age: 2,
      nameRu: 'Морозный Страж',
      shortDescRu: 'Поток холода · 120 AoE · Замедление 45%',
      descriptionRu: 'Поток ледяного дыхания (120px AoE), замедление 45% на 2.6с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#9be7ff',
      damage: 95,
      shotsPerAttack: 1,
      cooldown: 0.88,
      range: 330,
      attackStyle: 'beam_frost',
      aoeRadius: 120,
      slowStrength: 0.45,
      slowDuration: 2.6,
    },
    4: {
      element: 'water',
      rank: 4,
      age: 2,
      nameRu: 'Ледниковый Дрейк',
      shortDescRu: 'Морозный шквал · 132 AoE · Замедление 50%',
      descriptionRu: 'Ледяной поток (132px AoE) с замедлением 50% на 2.8с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#b3f0ff',
      damage: 196,
      shotsPerAttack: 1,
      cooldown: 0.84,
      range: 348,
      attackStyle: 'beam_frost',
      aoeRadius: 132,
      slowStrength: 0.5,
      slowDuration: 2.8,
    },
    5: {
      element: 'water',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Зимы',
      shortDescRu: '145 AoE · Замедл. 54% · Талант «Кристаллизация»',
      descriptionRu: 'Каждый 3-й хит по охлаждённой цели вешает заморозку 0.95с и хрупкость +25% (2.6с).',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#ccf6ff',
      damage: 404,
      shotsPerAttack: 1,
      cooldown: 0.8,
      range: 368,
      attackStyle: 'beam_frost',
      aoeRadius: 145,
      slowStrength: 0.54,
      slowDuration: 3.0,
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
      shortDescRu: 'Аура +25% Воде и +20% контроля · Абсолютный Ноль',
      descriptionRu: 'Аура Дороги: +25% урона water-союзникам и +20% длительности контроля. Каждый 5-й залп: кольцо 225px, заморозка 1.4с.',
      color: ELEMENT_COLORS.water,
      secondaryColor: '#e0fbff',
      damage: 820,
      shotsPerAttack: 1,
      cooldown: 0.75,
      range: 390,
      attackStyle: 'beam_frost',
      aoeRadius: 160,
      slowStrength: 0.58,
      slowDuration: 3.2,
      talentNameRu: 'Кристаллизация',
      talentDescRu: 'Каждый 3-й хит по охлаждённой цели замораживает на 0.95с + хрупкость 2.6с.',
      crystallizeEveryNHits: 3,
      crystallizeFreezeDur: 0.95,
      crystallizeBrittleDur: 2.6,
      crystallizeBrittleBonus: 0.25,
      roadAuraDamageBonus: 0.25,
      roadAuraWaterControlBonus: 0.2,
      auraDescRu: '+25% урона water-союзникам и +20% длительности контроля.',
      ultEveryNShots: 5,
      ultNameRu: 'Абсолютный Ноль',
      ultDescRu: 'Кольцо 225px: заморозка обычных 1.4с, боссам замедление 60% + хрупкость 3.2с.',
      ultAoeRadius: 225,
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
      shortDescRu: '1 шип · Яд 8 DPS (до 3 стаков) · +1 HP замку',
      descriptionRu: 'Быстрый шип с накапливающимся ядом (8 DPS × 3 стака, 3.0с) и +1 HP замку при вылуплении.',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 19,
      shotsPerAttack: 1,
      cooldown: 0.72,
      range: 365,
      attackStyle: 'thorn',
      poisonDps: 8,
      poisonDuration: 3.0,
      poisonMaxStacks: 3,
      healOnHatch: 1,
    },
    2: {
      element: 'nature',
      rank: 2,
      age: 1,
      nameRu: 'Шипастый Страж',
      shortDescRu: 'Крупный шип · Яд 15 DPS',
      descriptionRu: 'Крупный ядовитый шип (15 DPS, 3.2с, до 3 стаков).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 40,
      shotsPerAttack: 1,
      cooldown: 0.7,
      range: 375,
      attackStyle: 'thorn',
      poisonDps: 15,
      poisonDuration: 3.2,
      poisonMaxStacks: 3,
    },
    3: {
      element: 'nature',
      rank: 3,
      age: 2,
      nameRu: 'Крылатый Древень',
      shortDescRu: 'Залп по 2 целям (42×2) · Яд 25 DPS',
      descriptionRu: 'Выпускает шипы одновременно по 2 целям (42×2) и накладывает яд 25 DPS (3.5с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#9dff73',
      damage: 42,
      shotsPerAttack: 2,
      cooldown: 0.68,
      range: 395,
      attackStyle: 'multi_thorn',
      poisonDps: 25,
      poisonDuration: 3.5,
      poisonMaxStacks: 3,
    },
    4: {
      element: 'nature',
      rank: 4,
      age: 2,
      nameRu: 'Хранитель Рощи',
      shortDescRu: 'Залп по 3 целям (59×3) · Яд 40 DPS',
      descriptionRu: 'Тройной залп шипов по 3 целям (59×3) с ядом 40 DPS (3.8с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#b8ff8f',
      damage: 59,
      shotsPerAttack: 3,
      cooldown: 0.66,
      range: 412,
      attackStyle: 'multi_thorn',
      poisonDps: 40,
      poisonDuration: 3.8,
      poisonMaxStacks: 3,
    },
    5: {
      element: 'nature',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Леса',
      shortDescRu: '124×3 · Яд 68 DPS · Лечение · Корни 0.8с',
      descriptionRu: '3 цели (124×3), яд 68 DPS, +1 HP каждые 12 залпов. Талант «Корни»: 3 стака яда обездвиживают на 0.80с (КД 4.0с).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#caffaa',
      damage: 124,
      shotsPerAttack: 3,
      cooldown: 0.64,
      range: 430,
      attackStyle: 'multi_thorn',
      poisonDps: 68,
      poisonDuration: 4.0,
      poisonMaxStacks: 3,
      healEveryNShots: 12,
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
      shortDescRu: '188×4 · Чистый яд +25% · Ульта: Цветение Жизни',
      descriptionRu: 'Аура: +25% урона nature, тики яда игнорируют 100% брони. Каждый 6-й залп: Цветение Жизни (6 целей ×1.5, корни 1.15с, +1 HP).',
      color: ELEMENT_COLORS.nature,
      secondaryColor: '#e0ffbd',
      damage: 188,
      shotsPerAttack: 4,
      cooldown: 0.6,
      range: 450,
      attackStyle: 'multi_thorn',
      poisonDps: 112,
      poisonDuration: 4.2,
      poisonMaxStacks: 3,
      healEveryNShots: 10,
      talentNameRu: 'Корни',
      talentDescRu: 'При 3 стаках яда обездвиживает цель на 0.80с (КД 4.0с); лечение каждые 10 залпов.',
      rootPoisonStacks: 3,
      rootDuration: 0.8,
      rootCooldown: 4.0,
      roadAuraDamageBonus: 0.25,
      roadAuraPoisonTrueDamage: true,
      auraDescRu: '+25% урона nature-союзникам; тики яда игнорируют 100% брони.',
      ultEveryNShots: 6,
      ultNameRu: 'Цветение Жизни',
      ultDescRu: '6 целей ×1.5 урона, корни на 1.15с и +1 HP замку.',
      ultTargets: 6,
      ultBonusMult: 1.5,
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
      shortDescRu: 'Цепь 2 цели (×0.75) · Дальний радиус',
      descriptionRu: 'Цепная молния по 2 врагам (второй удар 75% урона) на дальней дистанции.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 22,
      shotsPerAttack: 1,
      cooldown: 0.96,
      range: 430,
      attackStyle: 'chain_light',
      chainTargets: 2,
      chainJumpFactor: 0.75,
      chainJumpRadius: 260,
    },
    2: {
      element: 'light',
      rank: 2,
      age: 1,
      nameRu: 'Сияющий Искровик',
      shortDescRu: 'Цепь 3 цели (×0.80 за скачок)',
      descriptionRu: 'Молния перепрыгивает на 3 врагов (×0.80 за каждый скачок).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 46,
      shotsPerAttack: 1,
      cooldown: 0.92,
      range: 442,
      attackStyle: 'chain_light',
      chainTargets: 3,
      chainJumpFactor: 0.8,
      chainJumpRadius: 260,
    },
    3: {
      element: 'light',
      rank: 3,
      age: 2,
      nameRu: 'Грозовой Страж',
      shortDescRu: 'Цепь 4 цели (×0.85) · Шок 1.8с (+15% крит)',
      descriptionRu: 'Цепь на 4 цели (×0.85 за скачок) + Шок на 1.8с (+15% крит-шанс по цели).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff6a6',
      damage: 95,
      shotsPerAttack: 1,
      cooldown: 0.88,
      range: 460,
      attackStyle: 'chain_light',
      chainTargets: 4,
      chainJumpFactor: 0.85,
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
      descriptionRu: 'Молния на 5 целей с наложением Шока на 2.2с.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fff8bd',
      damage: 196,
      shotsPerAttack: 1,
      cooldown: 0.84,
      range: 478,
      attackStyle: 'chain_light',
      chainTargets: 5,
      chainJumpFactor: 0.85,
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
      descriptionRu: 'Цепь на 6 целей. Талант «Резонанс Света»: +15% скорости атаки соседним постам (<= 345px).',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#fffbd1',
      damage: 404,
      shotsPerAttack: 1,
      cooldown: 0.8,
      range: 498,
      attackStyle: 'chain_light',
      chainTargets: 6,
      chainJumpFactor: 0.85,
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
      shortDescRu: 'Аура +25% Свету · Соседям +25% · Небесный Суд',
      descriptionRu: 'Цепь 7 целей, соседям +25% AS, аура +25% урона light. Каждый 5-й залп: стан лидера 1.0с и 100% урон цепи по всем 7 целям.',
      color: ELEMENT_COLORS.light,
      secondaryColor: '#ffffff',
      damage: 810,
      shotsPerAttack: 1,
      cooldown: 0.74,
      range: 520,
      attackStyle: 'chain_light',
      chainTargets: 7,
      chainJumpFactor: 0.85,
      chainJumpRadius: 260,
      shockDuration: 2.2,
      shockCritBonus: 0.15,
      talentNameRu: 'Резонанс Света',
      talentDescRu: '+25% скорости атаки соседним боевым постам в радиусе 345px.',
      neighborHasteBonus: 0.25,
      neighborHasteRadius: 345,
      roadAuraDamageBonus: 0.25,
      auraDescRu: '+25% урона всем light-союзникам на дороге.',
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
      descriptionRu: 'Тёмный снаряд игнорирует 50% брони и наносит ×1.35 урона боссам.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 44,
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
      descriptionRu: 'Тяжёлый выстрел с 75% пробитием брони и ×1.45 по боссам.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 91,
      shotsPerAttack: 1,
      cooldown: 1.16,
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
      descriptionRu: 'Сфера Бездны: 100% игнор брони, ×1.55 боссам и Метка Бездны (3.5с, копит 15% входящего урона).',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#e2a3ff',
      damage: 188,
      shotsPerAttack: 1,
      cooldown: 1.1,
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
      shortDescRu: '100% игнор · ×1.70 боссам · Метка Бездны',
      descriptionRu: 'Сокрушительная сфера (386 ур.), 100% игнор брони, ×1.70 боссам и Метка Бездны.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#ebbaff',
      damage: 386,
      shotsPerAttack: 1,
      cooldown: 1.04,
      range: 462,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.7,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
    },
    5: {
      element: 'dark',
      rank: 5,
      age: 3,
      nameRu: 'Старейшина Пустоты',
      shortDescRu: '×1.85 боссам · Талант «Приговор» (<30% HP ×1.6)',
      descriptionRu: '100% игнор, ×1.85 боссам. Талант «Приговор»: по врагам с HP < 30% бьёт ×1.6 критом и взрывает Метку Бездны.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#f3d1ff',
      damage: 788,
      shotsPerAttack: 1,
      cooldown: 0.98,
      range: 480,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 1.85,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
      talentNameRu: 'Приговор',
      talentDescRu: 'По целям с HP < 30% наносит ×1.6 крит и взрывает накопленный урон Метки Бездны.',
      executeHpThreshold: 0.3,
      executeCritMult: 1.6,
    },
    6: {
      element: 'dark',
      rank: 6,
      age: 3,
      nameRu: 'Архивладыка Бездны',
      shortDescRu: 'Аура +25% Тьме и +20% пробития всем · Сингулярность',
      descriptionRu: 'Аура: +25% урона dark и +20% пробития брони всем на дороге. Каждый 5-й залп: 145px откат на 42px + ×2.0 чистого урона.',
      color: ELEMENT_COLORS.dark,
      secondaryColor: '#ffffff',
      damage: 1600,
      shotsPerAttack: 1,
      cooldown: 0.92,
      range: 500,
      attackStyle: 'dark_orb',
      armorPenetration: 1.0,
      bossBonusMult: 2.0,
      abyssMarkDuration: 3.5,
      abyssMarkShare: 0.15,
      talentNameRu: 'Приговор',
      talentDescRu: 'По целям с HP < 30% крит ×1.6 и взрыв Метки Бездны.',
      executeHpThreshold: 0.3,
      executeCritMult: 1.6,
      roadAuraDamageBonus: 0.25,
      roadAuraDarkArmorPen: 0.2,
      auraDescRu: '+25% урона dark-союзникам и +20% пробития брони всем драконам на дороге.',
      ultEveryNShots: 5,
      ultNameRu: 'Разлом Сингулярности',
      ultDescRu: 'Взрыв 145px отбрасывает врагов на 42px назад и наносит ×2.0 чистого урона.',
      ultAoeRadius: 145,
      ultPullBackDist: 42,
      ultBonusMult: 2.0,
    },
  },
};

export function getSoloSpec(el: BaseElement, rank: SoloRank): SoloDragonSpec {
  return SOLO_ELEMENT_PROGRESSION[el][rank];
}

// ==================== GDD v3.1 TITAN VII REGISTRY (5 ABSOLUTES + 10 SUPER-HYBRIDS) ====================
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
    shortAbilityRu: 'Домен: тление 50 DPS всем · Ульта: 3 метеора + кратеры',
    descriptionRu: 'Домен: +50% урона огненным, все враги на дороге постоянно тлеют (50 DPS). Ульта (каждый 5-й): 3 метеора по 2600 AoE + лавовые кратеры (3.5с, 160 DPS).',
    color: '#ff5e2b',
    secondaryColor: '#ffd147',
    damage: 2560,
    shotsPerAttack: 1,
    cooldown: 0.72,
    range: 440,
    attackStyle: 'beam_fire',
    aoeRadius: 180,
    burnDps: 210,
    burnDuration: 4.0,
    domainDamageBonus: 0.5,
    domainGlobalBurnDps: 50,
    domainDescRu: 'Все враги на дороге постоянно тлеют (50 DPS); +50% урона fire-союзникам и гибридам.',
    ultEveryNShots: 5,
    ultNameRu: 'Метеорный Катаклизм Игниса',
    ultDescRu: '3 метеора по 2600 AoE и лавовые кратеры (3.5с, 160 DPS).',
    ultMeteorCount: 3,
    ultMeteorDamage: 2600,
    ultAoeRadius: 180,
    ultCraterDuration: 3.5,
    ultCraterDps: 160,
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
    descriptionRu: 'Домен: +50% урона водным, все враги на карте замедлены минимум на 20%. Ульта (каждый 5-й): глобальная заморозка всей карты на 1.5с (боссов 0.75с + хрупкость +35%).',
    color: '#36b5ff',
    secondaryColor: '#c7f5ff',
    damage: 1960,
    shotsPerAttack: 1,
    cooldown: 0.7,
    range: 440,
    attackStyle: 'beam_frost',
    aoeRadius: 170,
    slowStrength: 0.6,
    slowDuration: 3.5,
    freezeChance: 0.5,
    freezeDuration: 1.35,
    brittleDuration: 3.2,
    brittleBonus: 0.35,
    domainDamageBonus: 0.5,
    domainGlobalMinSlow: 0.2,
    domainDescRu: 'Все враги на карте замедлены минимум на 20%; +50% урона water-союзникам и гибридам.',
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
    shortAbilityRu: '405×5 · Чистый яд 170 · Домен: +2 HP / +25🪙 в конце волны',
    descriptionRu: 'Домен: +50% урона природе, в конце волны +2 HP замку (при полном HP +25🪙). Ульта (каждый 6-й): корни на 8 лидеров (1.6с) + бурст стаков яда.',
    color: '#42d65c',
    secondaryColor: '#caff9e',
    damage: 405,
    shotsPerAttack: 5,
    cooldown: 0.6,
    range: 495,
    attackStyle: 'triple_thorn',
    poisonDps: 170,
    poisonDuration: 4.5,
    poisonTrueDamage: true,
    domainDamageBonus: 0.5,
    domainWaveEndHeal: 2,
    domainWaveEndFullHpGold: 25,
    domainDescRu: 'В конце волны +2 HP замку (при полном HP +25🪙); +50% урона nature-союзникам и гибридам.',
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
    shortAbilityRu: 'Цепь 9 целей 100% · Домен: +18% AS всем (+35% соседям)',
    descriptionRu: 'Домен: +50% урона свету, +18% скорости атаки всем постам (соседям +35%). Ульта (каждый 5-й): небесный луч 1200 ур. по всем врагам + шок 3.0с.',
    color: '#ffd94a',
    secondaryColor: '#ffffff',
    damage: 1880,
    shotsPerAttack: 1,
    cooldown: 0.68,
    range: 565,
    attackStyle: 'chain_light',
    chainTargets: 9,
    chainJumpFactor: 1.0,
    globalHasteBonus: 0.18,
    neighborHasteBonus: 0.35,
    domainDamageBonus: 0.5,
    domainDescRu: '+18% скорости атаки всем постам (соседям +35%); +50% урона light-союзникам и гибридам.',
    ultEveryNShots: 5,
    ultNameRu: 'Солнечный Зенит',
    ultDescRu: 'Небесный луч на 1200 урона по всем врагам на экране + шок 3.0с.',
    ultGlobalDamage: 1200,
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
    shortAbilityRu: '100% игнор · ×2.4 боссам · Казнь <15% · Ульта 6600 ур.',
    descriptionRu: 'Домен: +50% урона тьме, казнь врагов с HP < 15% (боссов < 6%) при ударе Эреба. Ульта (каждый 4-й): сингулярность 185px, откат 65px + 6600 чистого урона (8250 боссам).',
    color: '#b05cff',
    secondaryColor: '#f5d4ff',
    damage: 3960,
    shotsPerAttack: 1,
    cooldown: 0.86,
    range: 545,
    attackStyle: 'dark_orb',
    armorPenetration: 1.0,
    bossBonusMult: 2.4,
    domainDamageBonus: 0.5,
    domainExecuteHpThreshold: 0.15,
    domainExecuteBossHpThreshold: 0.06,
    domainDescRu: 'Казнь врагов с HP < 15% (боссов < 6%) при ударе Эреба; +50% урона dark-союзникам и гибридам.',
    ultEveryNShots: 4,
    ultNameRu: 'Сингулярность Пустоты',
    ultDescRu: 'Сингулярность 185px: откат на 65px назад и 6600 чистого урона (×1.25 боссам).',
    ultAoeRadius: 185,
    ultPullBackDist: 65,
    ultTrueDamage: 6600,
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
    shortAbilityRu: 'Авто-Термошок · Снижение брони -0.15 за хит',
    descriptionRu: 'Паровой гейзер (160 AoE, -45% скорости, ожог 155 DPS): запускает Авто-Термошок и навсегда снижает броню цели на 0.15 за каждый удар (до 0).',
    color: '#ff7a45',
    secondaryColor: '#48c8ff',
    damage: 2320,
    shotsPerAttack: 1,
    cooldown: 0.74,
    range: 405,
    attackStyle: 'steam_geyser',
    aoeRadius: 160,
    slowStrength: 0.45,
    slowDuration: 2.8,
    burnDps: 155,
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
    shortAbilityRu: 'Цепной взрыв 1050 AoE · Перенос ожога и яда',
    descriptionRu: 'Споры (155 AoE, ожог 145 + яд 145): смерть заражённой цели вызывает цепной взрыв на 1050 AoE и перекидывает ожог + яд на соседей.',
    color: '#ff6f26',
    secondaryColor: '#58df5e',
    damage: 2320,
    shotsPerAttack: 1,
    cooldown: 0.7,
    range: 435,
    attackStyle: 'wildfire_spores',
    aoeRadius: 155,
    burnDps: 145,
    burnDuration: 3.5,
    poisonDps: 145,
    poisonDuration: 3.5,
    wildfireDetonateDamage: 1050,
    wildfireDetonateRadius: 140,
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
    shortAbilityRu: 'Цепь 5 целей (×0.90) + Взрыв 96px в каждой',
    descriptionRu: 'Солнечная цепь по 5 целям (2280 ур., ×0.90 за скачок): в каждой из 5 точек происходит огненный взрыв 96px AoE!',
    color: '#ff7d2e',
    secondaryColor: '#ffe45e',
    damage: 2280,
    shotsPerAttack: 1,
    cooldown: 0.74,
    range: 535,
    attackStyle: 'solar_chain',
    chainTargets: 5,
    chainJumpFactor: 0.9,
    chainExplosionRadius: 96,
    aoeRadius: 96,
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
    shortAbilityRu: '100% игнор · ×2.1 боссам · Озеро чёрного огня 360 DPS',
    descriptionRu: '3320 ур., 100% игнор, ×2.1 боссам. Оставляет озеро чёрного огня (r: 118, 3.2с, 360 чистого DPS + блокирует регенерацию командиров).',
    color: '#d94848',
    secondaryColor: '#a24dff',
    damage: 3320,
    shotsPerAttack: 1,
    cooldown: 0.82,
    range: 470,
    attackStyle: 'shadowflame_bolt',
    armorPenetration: 1.0,
    bossBonusMult: 2.1,
    puddleRadius: 118,
    puddleDuration: 3.2,
    puddleDps: 360,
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
    shortAbilityRu: '160 AoE · +1 HP каждые 7 залпов · Смыв 32px',
    descriptionRu: 'Приливной вихрь (160 AoE, -50% скорости, яд 150 DPS): каждые 7 залпов лечит +1 HP замку и смывает врагов на 32px назад.',
    color: '#2fd0c8',
    secondaryColor: '#56e074',
    damage: 2060,
    shotsPerAttack: 1,
    cooldown: 0.7,
    range: 415,
    attackStyle: 'lagoon_vortex',
    aoeRadius: 160,
    slowStrength: 0.5,
    slowDuration: 3.0,
    poisonDps: 150,
    poisonDuration: 3.5,
    healEveryNShots: 7,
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
    shortAbilityRu: 'Цепь 6 целей · 100% заморозка 1.05с + Хрупкость 3.0с',
    descriptionRu: 'Призматическая цепь по 6 целям (1980 ур.): 100% заморозка всех 6 целей на 1.05с (боссам КД 3.5с) и хрупкость на 3.0с.',
    color: '#46ccff',
    secondaryColor: '#ffe76b',
    damage: 1980,
    shotsPerAttack: 1,
    cooldown: 0.72,
    range: 535,
    attackStyle: 'aurora_chain',
    chainTargets: 6,
    chainJumpFactor: 1.0,
    freezeChance: 1.0,
    freezeDuration: 1.05,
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
    shortAbilityRu: '75% игнор · -60% скорости · Откат 44px (14px боссам)',
    descriptionRu: 'Воронка глубин (165 AoE, 75% игнор брони, замедление 60%): откатывает обычных/элитных врагов на 44px назад, а боссов на 14px (КД 1.6с).',
    color: '#3c8dff',
    secondaryColor: '#9b52ff',
    damage: 2900,
    shotsPerAttack: 1,
    cooldown: 0.8,
    range: 425,
    attackStyle: 'abyssal_vortex',
    aoeRadius: 165,
    armorPenetration: 0.75,
    slowStrength: 0.6,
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
    shortAbilityRu: 'Пробивной луч · +30% Haste соседям · +15🪙 / 10 залпов',
    descriptionRu: 'Пробивной луч (1620 ур., cd 0.55с, яд 140 DPS): даёт +30% Haste соседним постам, а каждый 10-й залп приносит +15🪙.',
    color: '#63e26c',
    secondaryColor: '#ffe259',
    damage: 1620,
    shotsPerAttack: 1,
    cooldown: 0.55,
    range: 480,
    attackStyle: 'sunbloom_ray',
    piercingRay: true,
    poisonDps: 140,
    poisonDuration: 3.5,
    neighborHasteBonus: 0.3,
    goldEveryNShots: 10,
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
    shortAbilityRu: '920×3 · 100% игнор · Яд ×2.2 (<50% HP) + перенос',
    descriptionRu: 'Тройной залп проклятых шипов (920×3, 100% игнор брони): яд 175 DPS бьёт ×2.2 по целям с HP < 50% и перепрыгивает при смерти.',
    color: '#36c970',
    secondaryColor: '#a654ff',
    damage: 920,
    shotsPerAttack: 3,
    cooldown: 0.68,
    range: 470,
    attackStyle: 'nightshade_thorn',
    armorPenetration: 1.0,
    poisonDps: 175,
    poisonDuration: 4.0,
    poisonLowHpThreshold: 0.5,
    poisonLowHpMult: 2.2,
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
    shortAbilityRu: 'Цепь 5 (×0.85) · Игнор 100% · Крит 30% ×2.0 (100% >85% / <20% HP)',
    descriptionRu: 'Астральная цепь на 5 целей (2740 ур., ×0.85 за скачок, 100% игнор брони): крит 30% ×2.0; гарантированный 100% крит по врагам с HP > 85% или HP < 20%.',
    color: '#ffdb58',
    secondaryColor: '#b760ff',
    damage: 2740,
    shotsPerAttack: 1,
    cooldown: 0.76,
    range: 560,
    attackStyle: 'eclipse_chain',
    chainTargets: 5,
    chainJumpFactor: 0.85,
    armorPenetration: 1.0,
    critChance: 0.3,
    critMult: 2.0,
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


