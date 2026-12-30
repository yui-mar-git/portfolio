export const VIEW_WIDTH = 800;
export const VIEW_HEIGHT = 600;

/** ボスが出るまでの秒数。1回の長さを変えるときは、ここと WAVES を直す */
export const BOSS_TIME = 300;
/** クリア後に続けたとき、次のボスが出るまでの秒数 */
export const ENDLESS_BOSS_INTERVAL = 150;

export const PLAYER = { radius: 12, speed: 135, hp: 100, magnet: 85, invincibleTime: 0.5 };

export const enemyTypes = ['round', 'quick', 'heavy', 'shooter', 'boss'] as const;
export type EnemyType = (typeof enemyTypes)[number];

interface EnemyConfig {
  radius: number;
  hp: number;
  speed: number;
  damage: number;
  exp: number;
  color: string;
}

export const ENEMIES: Record<EnemyType, EnemyConfig> = {
  round: { radius: 13, hp: 10, speed: 46, damage: 7, exp: 1, color: '#a855f7' },
  quick: { radius: 10, hp: 7, speed: 84, damage: 5, exp: 1, color: '#22c55e' },
  heavy: { radius: 21, hp: 60, speed: 34, damage: 13, exp: 4, color: '#f97316' },
  shooter: { radius: 15, hp: 24, speed: 40, damage: 8, exp: 3, color: '#ef4444' },
  boss: { radius: 46, hp: 4200, speed: 52, damage: 22, exp: 0, color: '#ef4444' },
};

export const ENEMY_BULLET = { radius: 6, speed: 125, damage: 9, life: 5 };

interface Wave {
  from: number;
  /** 画面のまわりに保つ敵の数 */
  target: number;
  /** 出現する種類の割合 */
  weights: Partial<Record<EnemyType, number>>;
}

export const WAVES: Wave[] = [
  { from: 0, target: 14, weights: { round: 1 } },
  { from: 30, target: 35, weights: { round: 4, quick: 1 } },
  { from: 75, target: 80, weights: { round: 5, quick: 2, heavy: 0.4 } },
  { from: 130, target: 180, weights: { round: 5, quick: 3, heavy: 0.8, shooter: 0.8 } },
  { from: 190, target: 290, weights: { round: 6, quick: 3, heavy: 1.4, shooter: 1 } },
  { from: 250, target: 380, weights: { round: 6, quick: 4, heavy: 1.6, shooter: 1 } },
  // ボス戦は、弾をよける余地を残すために減らす
  { from: BOSS_TIME, target: 230, weights: { round: 6, quick: 3, heavy: 1 } },
];

/** 敵の体力の倍率。時間とともに上がる */
export const enemyHpScale = (time: number) => 1 + time / 140 + Math.max(0, time - BOSS_TIME) / 45;

export const expForLevel = (level: number) => Math.round(3 + level * 2 + level ** 1.6 * 0.4);

export const MAX_UPGRADE_LEVEL = 5;

export const SHOT_LEVELS = [
  { interval: 0.42, count: 1, damage: 11, pierce: 1 },
  { interval: 0.4, count: 2, damage: 12, pierce: 1 },
  { interval: 0.36, count: 3, damage: 14, pierce: 1 },
  { interval: 0.33, count: 4, damage: 16, pierce: 2 },
  { interval: 0.28, count: 6, damage: 19, pierce: 2 },
];

export const ORBIT_LEVELS = [
  { count: 2, radius: 58, damage: 9 },
  { count: 3, radius: 62, damage: 11 },
  { count: 4, radius: 66, damage: 14 },
  { count: 5, radius: 74, damage: 18 },
  { count: 7, radius: 84, damage: 24 },
];

export const RIPPLE_LEVELS = [
  { interval: 3, radius: 95, damage: 12 },
  { interval: 2.7, radius: 110, damage: 16 },
  { interval: 2.4, radius: 125, damage: 21 },
  { interval: 2.1, radius: 145, damage: 27 },
  { interval: 1.7, radius: 175, damage: 36 },
];

export const BURST_LEVELS = [
  { interval: 2.4, count: 8, damage: 9 },
  { interval: 2.2, count: 11, damage: 11 },
  { interval: 2, count: 14, damage: 14 },
  { interval: 1.7, count: 18, damage: 17 },
  { interval: 1.3, count: 26, damage: 21 },
];

export const LANCE_LEVELS = [
  { interval: 1.3, count: 1, damage: 22, pierce: 7 },
  { interval: 1.2, count: 2, damage: 24, pierce: 8 },
  { interval: 1.05, count: 2, damage: 32, pierce: 10 },
  { interval: 0.95, count: 3, damage: 38, pierce: 12 },
  { interval: 0.75, count: 3, damage: 50, pierce: 16 },
];

export const upgradeIds = [
  'shot',
  'orbit',
  'ripple',
  'burst',
  'lance',
  'power',
  'haste',
  'speed',
  'vitality',
  'magnet',
] as const;
export type UpgradeId = (typeof upgradeIds)[number];

/** 能力の強化1段階ぶんの効き目 */
export const ABILITY_STEPS = {
  power: 0.12,
  haste: 0.08,
  speed: 0.1,
  magnet: 0.12,
  maxHp: 20,
};

interface UpgradeText {
  name: string;
  kind: '武器' | '能力';
  first: string;
  next: string;
}

export const UPGRADES: Record<UpgradeId, UpgradeText> = {
  shot: {
    name: '通常弾',
    kind: '武器',
    first: 'いちばん近い敵の方向へ、まっすぐ撃つ',
    next: '弾の数・威力・速さが上がる',
  },
  orbit: {
    name: 'まわる玉',
    kind: '武器',
    first: '玉が自分のまわりを回り、触れた敵を攻撃する',
    next: '玉の数・威力・範囲が上がる',
  },
  ripple: {
    name: '衝撃波',
    kind: '武器',
    first: '自分から輪が広がり、近くの敵をまとめて攻撃する',
    next: '範囲・威力・速さが上がる',
  },
  burst: {
    name: '全方向弾',
    kind: '武器',
    first: '自分から全方向へ、一度に弾を撃つ',
    next: '弾の数・威力・速さが上がる',
  },
  lance: {
    name: '貫通弾',
    kind: '武器',
    first: '進む向きへ、敵を突き抜ける弾を撃つ',
    next: '威力・突き抜ける数・速さが上がる',
  },
  power: {
    name: '攻撃力',
    kind: '能力',
    first: 'すべての武器の威力が12%上がる',
    next: 'すべての武器の威力が、さらに12%上がる',
  },
  haste: {
    name: '連射速度',
    kind: '能力',
    first: 'すべての武器の攻撃の間隔が8%短くなる',
    next: 'すべての武器の攻撃の間隔が、さらに8%短くなる',
  },
  speed: {
    name: '移動速度',
    kind: '能力',
    first: '動く速さが10%上がる',
    next: '動く速さが、さらに10%上がる',
  },
  vitality: {
    name: '最大体力',
    kind: '能力',
    first: '体力の上限が20増え、その場で40回復する',
    next: '体力の上限がさらに20増え、その場で40回復する',
  },
  magnet: {
    name: '回収範囲',
    kind: '能力',
    first: '経験値を集められる範囲が12%広がる',
    next: '経験値を集められる範囲が、さらに12%広がる',
  },
};

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

type UpgradeLevels = Record<UpgradeId, number>;

/** そのレベルでの効果を、攻撃力や連射の強化も含めた実際の数字で説明する */
export function describeUpgrade(id: UpgradeId, level: number, levels: UpgradeLevels): string {
  const damage = (base: number) =>
    `威力${Math.round(base * (1 + levels.power * ABILITY_STEPS.power))}`;
  const every = (base: number) =>
    `${(base * (1 - levels.haste * ABILITY_STEPS.haste)).toFixed(2)}秒ごと`;

  switch (id) {
    case 'shot': {
      const weapon = SHOT_LEVELS[level - 1];
      return `${weapon.count}発・${damage(weapon.damage)}・${every(weapon.interval)}`;
    }
    case 'orbit': {
      const weapon = ORBIT_LEVELS[level - 1];
      return `玉${weapon.count}個・${damage(weapon.damage)}・回る半径${weapon.radius}`;
    }
    case 'ripple': {
      const weapon = RIPPLE_LEVELS[level - 1];
      return `${damage(weapon.damage)}・届く半径${weapon.radius}・${every(weapon.interval)}`;
    }
    case 'burst': {
      const weapon = BURST_LEVELS[level - 1];
      return `${weapon.count}発・${damage(weapon.damage)}・${every(weapon.interval)}`;
    }
    case 'lance': {
      const weapon = LANCE_LEVELS[level - 1];
      return `${weapon.count}発・${damage(weapon.damage)}・${weapon.pierce}体まで・${every(weapon.interval)}`;
    }
    case 'power':
      return `すべての武器の威力 +${percent(level * ABILITY_STEPS.power)}`;
    case 'haste':
      return `攻撃の間隔 -${percent(level * ABILITY_STEPS.haste)}`;
    case 'speed':
      return `動く速さ +${percent(level * ABILITY_STEPS.speed)}`;
    case 'vitality':
      return `体力の上限 +${level * ABILITY_STEPS.maxHp}`;
    case 'magnet':
      return `経験値を集められる範囲 +${percent(level * ABILITY_STEPS.magnet)}`;
  }
}
