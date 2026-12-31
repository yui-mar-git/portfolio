export type GoalKind = 'clear' | 'coins' | 'star';

export interface StageInfo {
  id: number;
  name: string;
  /** 走る速さの上限 */
  maxSpeed: number;
  /** 「コインを持ってゴールする」目標の枚数 */
  goalCoins: number;
  /** 目標ごとに、最初に達成したときだけもらえるコイン */
  rewards: Record<GoalKind, number>;
}

/** 高さ（h）は、すべて地面からの高さ */
interface EnemyPlacement {
  type: 'ground' | 'flying' | 'fire';
  x: number;
  h?: number;
  /** 上下に揺れる幅（flying だけ） */
  swing?: number;
}

export interface StageLayout {
  goalX: number;
  holes: { x: number; blocks: number }[];
  obstacles: number[];
  enemies: EnemyPlacement[];
  platforms: { x: number; width: number; h: number }[];
  coins: { x: number; h: number }[];
  star: { x: number; h: number };
}

/** 浮いた足場の高さ。地面を1段目と数える */
export const PLATFORM_LEVELS = { second: 70, third: 140 };
const { second, third } = PLATFORM_LEVELS;

export const GOAL_KINDS: GoalKind[] = ['clear', 'coins', 'star'];

export const STAGE_CONFIG: StageInfo[] = [
  {
    id: 1,
    name: 'ステージ1 (初級)',
    maxSpeed: 6.5,
    goalCoins: 20,
    rewards: { clear: 30, coins: 40, star: 50 },
  },
  {
    id: 2,
    name: 'ステージ2 (中級)',
    maxSpeed: 7,
    goalCoins: 25,
    rewards: { clear: 40, coins: 50, star: 60 },
  },
  {
    id: 3,
    name: 'ステージ3 (上級)',
    maxSpeed: 7.5,
    goalCoins: 30,
    rewards: { clear: 60, coins: 80, star: 110 },
  },
];

/** 並べたコインの間隔 */
export const COIN_GAP = 40;
/** x から右へ並べたコイン。h は地面からの高さ */
const coinRow = (x: number, count: number, h = 25) =>
  Array.from({ length: count }, (_, i) => ({ x: x + i * COIN_GAP, h }));
/** 障害物や穴の上を跳び越える道すじに沿った、山なりの3枚 */
const coinArch = (x: number) => [
  { x: x - 50, h: 75 },
  { x, h: 95 },
  { x: x + 50, h: 75 },
];

export const STAGE_LAYOUTS: Record<number, StageLayout> = {
  1: {
    goalX: 11100,
    holes: [
      { x: 2160, blocks: 1 },
      { x: 3900, blocks: 1 },
      { x: 6600, blocks: 2 },
      { x: 8640, blocks: 1 },
      { x: 9900, blocks: 2 },
    ],
    obstacles: [1760, 3060, 4860, 6240, 7680, 9540],
    enemies: [
      { type: 'ground', x: 2700 },
      { type: 'ground', x: 4380 },
      { type: 'ground', x: 7260 },
      { type: 'ground', x: 8160 },
      { type: 'ground', x: 9120 },
      { type: 'ground', x: 10400 },
    ],
    platforms: [
      { x: 3300, width: 300, h: second },
      { x: 5160, width: 300, h: second },
      { x: 5620, width: 300, h: second },
      { x: 7980, width: 300, h: second },
    ],
    coins: [
      ...coinRow(1440, 3),
      ...coinArch(1771),
      ...coinRow(2400, 3),
      ...coinRow(3390, 4, second + 25),
      ...coinRow(4560, 3),
      ...coinRow(5220, 3, second + 25),
      ...coinRow(5720, 3, second + 25),
      ...coinRow(6900, 4),
      ...coinRow(8060, 4, second + 25),
      ...coinRow(9300, 3),
      ...coinRow(10620, 4),
    ],
    star: { x: 5540, h: 165 },
  },
  2: {
    goalX: 15700,
    holes: [
      { x: 1980, blocks: 1 },
      { x: 3540, blocks: 2 },
      { x: 4980, blocks: 1 },
      { x: 6660, blocks: 2 },
      { x: 9060, blocks: 2 },
      { x: 10680, blocks: 1 },
      { x: 11100, blocks: 2 },
      { x: 13440, blocks: 2 },
      { x: 14640, blocks: 1 },
    ],
    obstacles: [1640, 2820, 4500, 5940, 7140, 8640, 9900, 12300, 14100],
    enemies: [
      { type: 'ground', x: 2400 },
      { type: 'flying', x: 3180, h: 65 },
      { type: 'ground', x: 4080 },
      { type: 'flying', x: 5460, h: 75 },
      { type: 'ground', x: 6300 },
      { type: 'flying', x: 7860, h: 84, swing: 3 },
      { type: 'ground', x: 9540 },
      { type: 'flying', x: 10320, h: 70 },
      { type: 'ground', x: 11700 },
      { type: 'flying', x: 12720, h: 75 },
      { type: 'ground', x: 13080 },
      { type: 'ground', x: 15060 },
    ],
    platforms: [
      { x: 4140, width: 300, h: second },
      { x: 7960, width: 420, h: third },
      { x: 11520, width: 360, h: second },
      { x: 12020, width: 300, h: third },
    ],
    coins: [
      ...coinRow(1440, 3),
      ...coinArch(2010),
      ...coinRow(2560, 3),
      ...coinRow(3300, 3),
      ...coinRow(4230, 4, second + 25),
      ...coinRow(5160, 3),
      ...coinArch(5951),
      ...coinRow(6900, 3),
      ...coinRow(8380, 3),
      ...coinRow(9300, 3),
      ...coinRow(10080, 3),
      ...coinRow(11600, 4, second + 25),
      ...coinRow(12100, 4, third + 25),
      ...coinRow(13740, 4),
      ...coinRow(14820, 4),
    ],
    star: { x: 8200, h: third + 30 },
  },
  3: {
    goalX: 20700,
    holes: [
      { x: 1800, blocks: 1 },
      { x: 3060, blocks: 2 },
      { x: 4200, blocks: 1 },
      { x: 4620, blocks: 2 },
      { x: 6360, blocks: 2 },
      { x: 8220, blocks: 2 },
      { x: 9300, blocks: 1 },
      { x: 10740, blocks: 2 },
      { x: 11700, blocks: 2 },
      { x: 13020, blocks: 2 },
      { x: 15480, blocks: 2 },
      { x: 16440, blocks: 1 },
      { x: 16860, blocks: 2 },
      { x: 18420, blocks: 2 },
      { x: 19440, blocks: 2 },
    ],
    obstacles: [
      1620, 2640, 3840, 5340, 6000, 7200, 8760, 10020, 11340, 12600, 14100, 15000, 17280, 18000,
      19080,
    ],
    enemies: [
      { type: 'ground', x: 2220 },
      { type: 'flying', x: 3480, h: 75 },
      { type: 'ground', x: 5040 },
      { type: 'fire', x: 5880, h: second },
      { type: 'flying', x: 6780, h: 80 },
      { type: 'ground', x: 7620 },
      { type: 'fire', x: 9940, h: second },
      { type: 'flying', x: 8940, h: 70 },
      { type: 'ground', x: 10440 },
      { type: 'flying', x: 12180, h: 75 },
      { type: 'ground', x: 13620 },
      { type: 'fire', x: 14240, h: second },
      { type: 'flying', x: 16080, h: 75 },
      { type: 'ground', x: 17700 },
      { type: 'flying', x: 18720, h: 80 },
      { type: 'ground', x: 19920 },
    ],
    platforms: [
      { x: 5460, width: 480, h: second },
      { x: 7560, width: 300, h: second },
      { x: 7980, width: 300, h: third },
      { x: 9540, width: 480, h: second },
      { x: 13800, width: 500, h: second },
      { x: 14400, width: 360, h: third },
      { x: 17460, width: 360, h: second },
    ],
    coins: [
      ...coinRow(1440, 3),
      ...coinArch(1830),
      ...coinRow(2400, 3),
      ...coinRow(3360, 3),
      ...coinRow(4400, 3),
      ...coinRow(5540, 4, second + 25),
      ...coinRow(6540, 3),
      ...coinRow(7640, 4, second + 25),
      ...coinRow(8060, 4, third + 25),
      ...coinRow(9100, 3),
      ...coinRow(9640, 4, second + 25),
      ...coinRow(11000, 3),
      ...coinRow(12000, 3),
      ...coinRow(13300, 4),
      ...coinRow(14440, 3, third + 25),
      ...coinRow(15700, 3),
      ...coinRow(16620, 3),
      ...coinRow(17560, 4, second + 25),
      ...coinRow(20120, 5),
    ],
    star: { x: 14640, h: third + 30 },
  },
};
