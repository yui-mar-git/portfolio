export interface WaveConfig {
  rows: number;
  cols: number;
  invaderSpeedX: number;
  spacingX: number;
  spacingY: number;
  startY: number;
}

/** ボスが出る WAVE の間隔 */
const BOSS_WAVE_INTERVAL = 10;

export function getWaveConfig(wave: number): WaveConfig {
  let rows: number;
  let cols: number;
  let invaderSpeedX: number;

  if (wave === 1) {
    rows = 3;
    cols = 6;
    invaderSpeedX = 35;
  } else if (wave === 2) {
    rows = 4;
    cols = 7;
    invaderSpeedX = 50;
  } else if (wave === 3) {
    rows = 4;
    cols = 8;
    invaderSpeedX = 65;
  } else {
    rows = 4;
    cols = 8;
    invaderSpeedX = 65 + (wave - 3) * 10;
  }

  // ボスの WAVE は、撃ち合う時間が残るように、横の動きを WAVE 10 の速さで止める
  if (wave % BOSS_WAVE_INTERVAL === 0) invaderSpeedX = Math.min(135, invaderSpeedX);

  return {
    rows,
    cols,
    invaderSpeedX,
    spacingX: 65,
    spacingY: 45,
    startY: 80,
  };
}

/** 残機の最初の数と、回復で増やせる上限 */
export const LIVES = { start: 3, max: 5 };

/** 敵の弾の間隔・速さ・一度に撃つ数。速さは弾が速い敵との差が残る所で止め、代わりに撃つ数を増やす */
export function getEnemyFireConfig(wave: number) {
  return {
    interval: Math.max(400, 1500 - wave * 200),
    bulletSpeed: Math.min(460, 280 + wave * 30),
    // ボスの WAVE は、ボスと取り巻きの弾が加わる分、隊列の弾を1発に減らす
    shotCount: wave % BOSS_WAVE_INTERVAL === 0 ? 1 : Math.min(3, 1 + Math.floor((wave - 1) / 5)),
  };
}

export type NormalEnemyKey = 'enemy_type_a' | 'enemy_type_b' | 'enemy_type_c';
export type SpecialEnemyKey = 'enemy_fast' | 'enemy_tough' | 'enemy_fan';

interface FormationCell {
  key: NormalEnemyKey | SpecialEnemyKey;
  row: number;
  col: number;
}
interface SpecialCell {
  key: SpecialEnemyKey;
  row: number;
  col: number;
}

/** 普通の敵を後ろの列から並べる順番（紫・橙・緑・橙） */
const NORMAL_ROWS: NormalEnemyKey[] = [
  'enemy_type_a',
  'enemy_type_c',
  'enemy_type_b',
  'enemy_type_c',
];

/** 隊列の中で、普通の敵の代わりに置く敵の位置（row は 0 が一番後ろ、3 が一番前） */
const SPECIAL_ENEMIES: (SpecialCell & { fromWave: number })[] = [
  { key: 'enemy_fast', fromWave: 3, row: 0, col: 1 },
  { key: 'enemy_fast', fromWave: 3, row: 0, col: 6 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 1 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 4 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 6 },
  { key: 'enemy_fan', fromWave: 9, row: 1, col: 2 },
  { key: 'enemy_fan', fromWave: 12, row: 2, col: 5 },
];

/** ボスは中央の4列、後ろの3行を使う。取り巻きはその左右と、一番前の行に並べる */
const BOSS_COLS = [2, 3, 4, 5];
const BOSS_FRONT_ROW = 3;

/**
 * ボスの組み合わせ。2つの性能の色を混ぜた色が、体と、取り巻きの普通の敵の色になる
 * （黄＋青＝緑、赤＋青＝紫、黄＋赤＝橙）
 */
const BOSS_TYPES: { abilities: [SpecialEnemyKey, SpecialEnemyKey]; normal: NormalEnemyKey }[] = [
  { abilities: ['enemy_fast', 'enemy_tough'], normal: 'enemy_type_b' },
  { abilities: ['enemy_fan', 'enemy_tough'], normal: 'enemy_type_a' },
  { abilities: ['enemy_fast', 'enemy_fan'], normal: 'enemy_type_c' },
];

/** ボスの取り巻きのうち、性能を持つ敵の位置 */
const BOSS_ESCORTS: SpecialCell[] = [
  { key: 'enemy_fast', row: 0, col: 1 },
  { key: 'enemy_fast', row: 0, col: 6 },
  { key: 'enemy_fan', row: 1, col: 1 },
  { key: 'enemy_fan', row: 1, col: 6 },
  { key: 'enemy_tough', row: 3, col: 1 },
  { key: 'enemy_tough', row: 3, col: 3 },
  { key: 'enemy_tough', row: 3, col: 4 },
  { key: 'enemy_tough', row: 3, col: 6 },
];

/** WAVE 10・20・30… に出るボス。それ以外の WAVE では null */
export function getBossConfig(wave: number) {
  if (wave % BOSS_WAVE_INTERVAL !== 0) return null;
  const count = wave / BOSS_WAVE_INTERVAL - 1;
  const { abilities, normal } = BOSS_TYPES[count % BOSS_TYPES.length];
  const lap = Math.floor(count / BOSS_TYPES.length);
  const directions = Math.min(9, 5 + lap * 2);
  return {
    abilities,
    normal,
    hp: (abilities.includes('enemy_tough') ? 40 : 25) + count * 5,
    /** 速い弾を続けて撃つ */
    burst: { interval: 2400, shots: Math.min(5, 3 + lap), gap: 180 },
    /** 奇数の方向へ同時に撃つ */
    fan: {
      interval: 3200,
      charge: 1000,
      bulletSpeed: 320,
      angles: Array.from({ length: directions }, (_, i) => (i - (directions - 1) / 2) * 15),
    },
  };
}

/** WAVE ごとの敵の並び（ボスを除く） */
export function getFormation(wave: number): FormationCell[] {
  const { rows, cols } = getWaveConfig(wave);
  const boss = getBossConfig(wave);
  const specials: SpecialCell[] = boss
    ? BOSS_ESCORTS.filter((e) => boss.abilities.includes(e.key))
    : SPECIAL_ENEMIES.filter((e) => wave >= e.fromWave);

  const cells: FormationCell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (boss && row < BOSS_FRONT_ROW && BOSS_COLS.includes(col)) continue;
      const special = specials.find((e) => e.row === row && e.col === col);
      cells.push({ row, col, key: special?.key ?? boss?.normal ?? NORMAL_ROWS[row] });
    }
  }
  return cells;
}

/** 弾が速い敵。隊列の弾とは別に、生き残っている中の1体が順に撃つ */
export function getFastFireConfig(wave: number) {
  return { interval: 1800, bulletSpeed: wave >= 12 ? 700 : 560 };
}

/** 頑丈な敵が倒れるまでに当てる弾の数 */
export function getToughHp(wave: number): number {
  return wave >= 15 ? 4 : 3;
}

/** 扇状に撃つ敵。firstDelay は WAVE の最初にため始めるまでの時間、charge は撃つ前に砲口を光らせる時間、angles は真下からの角度（度） */
export function getFanFireConfig(wave: number) {
  return {
    interval: Math.max(2500, 5000 - Math.max(0, wave - 9) * 250),
    firstDelay: 1500,
    charge: 1000,
    bulletSpeed: 320,
    angles: wave >= 18 ? [-36, -18, 0, 18, 36] : [-18, 0, 18],
  };
}

export const ENEMY_SCORES = {
  enemy_type_a: 100,
  enemy_type_b: 50,
  enemy_type_c: 75,
  enemy_fast: 150,
  enemy_tough: 200,
  enemy_fan: 300,
  boss: 2000,
  saucer_ufo: 500,
};
