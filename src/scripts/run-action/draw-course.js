/** 足場、星、火を吐く敵、ゴールの旗など、コースの部品の描き方 */

import { STAR_IMAGES } from '../../data/run-action/star-images';
import { FIRE_CHARGE_STEPS, STEPS_PER_SECOND } from './world.js';

const COLORS = {
  platform: '#6ee7b7',
  fireCore: '#fde047',
  enemy: '#8b5cf6',
  mouth: '#ef4444',
  mouthGlow: '#fde047',
  fire: '#f97316',
  pole: '#ef4444',
  poleShade: '#b91c1c',
  knob: '#fbbf24',
  stone: '#94a3b8',
  stoneShade: '#64748b',
  stoneEdge: '#cbd5e1',
  flag: '#ffffff',
  flagText: '#1f2937',
};
const CONFETTI_COLORS = ['#ef4444', '#fbbf24', '#10b981', '#38bdf8', '#f472b6'];

export function drawPlatforms(ctx, platforms) {
  ctx.fillStyle = COLORS.platform;
  for (const { x, y, width, height } of platforms) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 4);
    ctx.fill();
  }
}

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image;
}

const starImage = loadImage(STAR_IMAGES.filled);
const starTraceImage = loadImage(STAR_IMAGES.trace);
const STAR_SIZE = 40;

export function drawStar(ctx, star) {
  if (!star) return;
  const image = star.isTaken ? starTraceImage : starImage;
  if (!image.complete) return;
  ctx.drawImage(image, star.x - STAR_SIZE / 2, star.y - STAR_SIZE / 2, STAR_SIZE, STAR_SIZE);
}

export function drawFireEnemy(ctx, enemy) {
  const { x, y, width, height, state, fireStep } = enemy;
  const isDefeated = state === 'defeated';
  const isCharging = !isDefeated && fireStep > 0 && fireStep < FIRE_CHARGE_STEPS;

  ctx.save();
  ctx.translate(x + width / 2, y + height);
  if (isDefeated) ctx.scale(1.2, 0.45);

  ctx.fillStyle = COLORS.enemy;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height, width, height, [14, 14, 0, 0]);
  ctx.fill();

  if (isCharging) {
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.arc(-width / 2 - 2, -9, 4 + (fireStep / FIRE_CHARGE_STEPS) * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = isCharging ? COLORS.mouthGlow : COLORS.mouth;
  ctx.fillRect(-width / 2 - 6, -13, 8, 8);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-8, -18, 4, 5);
  ctx.fillRect(1, -18, 4, 5);
  ctx.restore();
}

export function drawFireballs(ctx, fireballs) {
  for (const { x, y, width, height } of fireballs) {
    const radius = height / 2;
    const centerY = y + radius;
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width + 14, centerY);
    ctx.lineTo(x + radius, y + height);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + radius, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.arc(x + radius, centerY, radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

const POLE = { width: 6, height: 84 };
/** 土台の石の段。下から順に積む */
const BASE_STEPS = [
  { width: 38, height: 8 },
  { width: 24, height: 7 },
];
const FLAG = { height: 24, padding: 5 };

/** 背景の山と同じく、左を明るく、右を影の色で塗り分ける */
function fillShaded(ctx, centerX, y, width, height, light, shade) {
  ctx.fillStyle = light;
  ctx.fillRect(centerX - width / 2, y, width, height);
  ctx.fillStyle = shade;
  ctx.fillRect(centerX, y, width / 2, height);
}

/** STARTとGOALの旗。poleX はポールの中心で、ここを通ると始まりとゴールになる */
export function drawFlag(ctx, text, poleX, groundY) {
  const top = groundY - POLE.height;
  fillShaded(ctx, poleX, top, POLE.width, POLE.height, COLORS.pole, COLORS.poleShade);

  let baseY = groundY;
  for (const { width, height } of BASE_STEPS) {
    baseY -= height;
    fillShaded(ctx, poleX, baseY, width, height, COLORS.stone, COLORS.stoneShade);
    ctx.fillStyle = COLORS.stoneEdge;
    ctx.fillRect(poleX - width / 2, baseY, width, 2);
  }

  ctx.fillStyle = COLORS.knob;
  ctx.beginPath();
  ctx.arc(poleX, top - 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // 雲が左へ流れるので、旗も風に合わせて左へなびかせる
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const flagWidth = ctx.measureText(text).width + FLAG.padding * 2;
  const flagLeft = poleX - POLE.width / 2 - flagWidth;
  const flagTop = top + 5;
  ctx.fillStyle = COLORS.flag;
  ctx.fillRect(flagLeft, flagTop, flagWidth, FLAG.height);
  ctx.fillStyle = COLORS.flagText;
  ctx.fillText(text, flagLeft + flagWidth / 2, flagTop + FLAG.height / 2 + 1);
}

const CONFETTI_COUNT = 20;
const CONFETTI_SPREAD = 60;
const CONFETTI_STEPS = 60;

/** 旗のポールの先から散らす紙吹雪 */
export function createConfetti(poleX, groundY) {
  return Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
    x: poleX + (Math.random() - 0.5) * CONFETTI_SPREAD,
    y: groundY - POLE.height,
    vx: (Math.random() - 0.5) * 5,
    vy: -1 - Math.random() * 2,
    spin: Math.random() * Math.PI,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    life: CONFETTI_STEPS,
  }));
}

export function moveConfetti(confetti) {
  return confetti
    .map((piece) => ({
      ...piece,
      x: piece.x + piece.vx,
      y: piece.y + piece.vy,
      vx: piece.vx * 0.98,
      vy: piece.vy + 0.13,
      spin: piece.spin + 0.2,
      life: piece.life - 1,
    }))
    .filter((piece) => piece.life > 0);
}

export function drawConfetti(ctx, confetti) {
  for (const { x, y, spin, color, life } of confetti) {
    ctx.globalAlpha = Math.min(1, life / 20);
    ctx.fillStyle = color;
    ctx.fillRect(x - 2, y, 5, 3 * Math.abs(Math.cos(spin)) + 1);
  }
  ctx.globalAlpha = 1;
}

const COUNTDOWN_TEXTS = ['3', '2', '1', 'スタート！'];

export const countdownText = (step) => COUNTDOWN_TEXTS[Math.floor(step / STEPS_PER_SECOND)];

export const TEXT_SIZES = { countdown: 64, goal: 32 };

export function drawBigText(ctx, text, viewWidth, size) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size / 8;
  ctx.strokeStyle = '#1e3a8a';
  ctx.strokeText(text, viewWidth / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, viewWidth / 2, 150);
}
