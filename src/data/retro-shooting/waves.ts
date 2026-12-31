export interface WaveConfig {
  rows: number;
  cols: number;
  invaderSpeedX: number;
  spacingX: number;
  spacingY: number;
  startY: number;
}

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
    shotCount: Math.min(3, 1 + Math.floor((wave - 1) / 5)),
  };
}

export type SpecialEnemyKey = 'enemy_fast' | 'enemy_tough' | 'enemy_fan';

/** 隊列の中で、普通の敵の代わりに置く敵の位置（row は 0 が一番後ろ、3 が一番前） */
const SPECIAL_ENEMIES: { key: SpecialEnemyKey; fromWave: number; row: number; col: number }[] = [
  { key: 'enemy_fast', fromWave: 3, row: 0, col: 1 },
  { key: 'enemy_fast', fromWave: 3, row: 0, col: 6 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 1 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 4 },
  { key: 'enemy_tough', fromWave: 6, row: 3, col: 6 },
  { key: 'enemy_fan', fromWave: 9, row: 1, col: 2 },
  { key: 'enemy_fan', fromWave: 12, row: 2, col: 5 },
];

export function getSpecialEnemy(wave: number, row: number, col: number): SpecialEnemyKey | null {
  const found = SPECIAL_ENEMIES.find((e) => wave >= e.fromWave && e.row === row && e.col === col);
  return found?.key ?? null;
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
  enemy_fast: 150,
  enemy_tough: 200,
  enemy_fan: 300,
  saucer_ufo: 500,
};
