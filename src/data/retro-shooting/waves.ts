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

/** 敵の弾の間隔・速さ・一度に撃つ数。速さは避けられる上限で止め、代わりに撃つ数を増やす */
export function getEnemyFireConfig(wave: number) {
  return {
    interval: Math.max(400, 1500 - wave * 200),
    bulletSpeed: Math.min(700, 280 + wave * 30),
    shotCount: Math.min(3, 1 + Math.floor((wave - 1) / 5)),
  };
}

export const ENEMY_SCORES = {
  enemy_type_a: 100,
  enemy_type_b: 50,
  saucer_ufo: 500,
};
