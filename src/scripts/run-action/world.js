/**
 * 走る人とコースの動き。画面を持たない計算だけなので、
 * ゲーム本体と、コースを抜けられるかの検査（course.js）の両方で同じものを使う。
 * 座標は画面と同じ向き（右と下が正）で、step は動きの計算の回数（1秒に60回）
 */

export const STEPS_PER_SECOND = 60;
const GRAVITY = 0.55;
export const JUMP_POWER = -10.5;
/** ハイジャンプで長押ししている間の、重力の割合 */
const HIGH_JUMP_GRAVITY = 0.55;
/** 敵を踏んだときに跳ね返る強さ */
const STOMP_POWER = JUMP_POWER * 0.85;
/** 1回のジャンプで空中にいる長さ（動きの計算の回数） */
export const JUMP_STEPS = (2 * -JUMP_POWER) / GRAVITY;

const BASE_SPEED = 5;
/** 1秒ごとに速くなる量 */
const SPEED_UP = 0.1;
export const scrollSpeedAt = (step, maxSpeed = Infinity) =>
  Math.min(maxSpeed, BASE_SPEED + (step / STEPS_PER_SECOND) * SPEED_UP);

export const PLAYER = { x: 60, width: 28, height: 34 };
export const BLOCK = { width: 60, height: 40 };
const PLATFORM_HEIGHT = 12;
const OBSTACLE = { width: 22, height: 18 };
const ENEMY = { width: 28, height: 26 };
const STAR_RADIUS = 14;

const PATROL_SPEED = 0.8;
const PATROL_RANGE = 60;
const FLY_SWING = 20;

/** 火を吐く敵。この位置まで近づいたら、口を光らせてから火の玉を吐く */
const FIRE_START_X = 700;
const FIRE_CYCLE_STEPS = 120;
export const FIRE_CHARGE_STEPS = 30;
const FIREBALL = { size: 18, speed: 2 };

export function createWorld() {
  return {
    blocks: [],
    platforms: [],
    obstacles: [],
    enemies: [],
    fireballs: [],
    coins: [],
    star: null,
  };
}

export const createBlock = (x, groundY) => ({ x, y: groundY, ...BLOCK });
export const createObstacle = (x, groundY) => ({ x, y: groundY - OBSTACLE.height, ...OBSTACLE });
export const createPlatform = (x, width, h, groundY) => ({
  x,
  y: groundY - h,
  width,
  height: PLATFORM_HEIGHT,
});
export const createStar = ({ x, h }, groundY) => ({
  x,
  y: groundY - h,
  radius: STAR_RADIUS,
  /** 取ったあと。コースには跡だけが残る */
  isTaken: false,
});

/** h は、ground では使わず、flying では頭の高さ、fire では乗っている足場の高さ */
export function createEnemy({ type, x, h = 65, swing = FLY_SWING, phase = 0 }, groundY) {
  const top = { ground: ENEMY.height, flying: h, fire: h + ENEMY.height }[type];
  return {
    type,
    state: 'alive',
    x,
    y: groundY - top,
    ...ENEMY,
    baseX: x,
    baseY: groundY - top,
    swing,
    phase,
    age: 0,
    patrolDir: -1,
    fireStep: 0,
    defeatTimer: 0,
  };
}

/** 行きつ戻りつする敵の、もとの位置からのずれ */
function patrolOffset(age) {
  const cycle = (age * PATROL_SPEED) % (PATROL_RANGE * 2);
  return cycle < PATROL_RANGE ? -cycle : cycle - PATROL_RANGE * 2;
}

/** コースを1回分だけ動かす。火の玉を吐いたときに onFire を呼ぶ */
export function moveWorld(world, speed, step, onFire) {
  [world.blocks, world.platforms, world.obstacles, world.coins].forEach((list) => {
    list.forEach((item) => {
      item.x -= speed;
    });
  });
  if (world.star) world.star.x -= speed;

  world.enemies.forEach((enemy) => {
    enemy.baseX -= speed;
    if (enemy.state !== 'alive') {
      enemy.x -= speed;
      enemy.defeatTimer += 1;
      return;
    }
    enemy.x = enemy.baseX;
    if (enemy.type === 'ground') {
      const before = patrolOffset(enemy.age);
      enemy.age += 1;
      const offset = patrolOffset(enemy.age);
      enemy.patrolDir = offset < before ? -1 : 1;
      enemy.x += offset;
    } else if (enemy.type === 'flying') {
      enemy.y = enemy.baseY + Math.sin((step + enemy.phase) * 0.08) * enemy.swing;
    } else if (enemy.x <= FIRE_START_X) {
      enemy.fireStep = (enemy.fireStep % FIRE_CYCLE_STEPS) + 1;
      if (enemy.fireStep === FIRE_CHARGE_STEPS && enemy.x > PLAYER.x + PLAYER.width) {
        world.fireballs.push(createFireball(world, enemy));
        onFire?.();
      }
    }
  });

  world.fireballs.forEach((ball) => {
    ball.x -= speed + FIREBALL.speed;
    ball.minX -= speed;
  });
  world.fireballs = world.fireballs.filter((ball) => ball.x > ball.minX);
}

/** 火の玉は足場の上だけを飛び、足場の左端で消える。下の道には届かない */
function createFireball(world, enemy) {
  const bottom = enemy.y + enemy.height;
  const platform = world.platforms.find(
    (p) => Math.abs(p.y - bottom) < 1 && enemy.x >= p.x && enemy.x <= p.x + p.width,
  );
  return {
    x: enemy.x - FIREBALL.size,
    y: enemy.y + (enemy.height - FIREBALL.size) / 2,
    width: FIREBALL.size,
    height: FIREBALL.size,
    minX: platform ? platform.x : enemy.x - FIRE_START_X,
  };
}

/** 絵の端のかすりは当たりにしないよう、両方を inset の分だけ小さくして比べる */
export function isTouching(a, b, insetX, insetY) {
  return (
    a.x + insetX < b.x + b.width - insetX &&
    a.x + a.width - insetX > b.x + insetX &&
    a.y + insetY < b.y + b.height - insetY &&
    a.y + a.height - insetY > b.y + insetY
  );
}

const overlapsX = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x;

export function jump(player) {
  player.vy = JUMP_POWER;
  player.jumpCount += 1;
  player.onGround = false;
}

/**
 * 走る人を1回分だけ動かし、当たりを調べる。
 * ぶつかったら 'hit'、敵を踏んだら踏んだ敵、どちらでもなければ null を返す。
 * margin は、検査のときに敵や障害物を大きめに見積もる幅
 */
export function movePlayer(player, world, { isFloating = false, margin = 0, skip = [] } = {}) {
  player.vy += player.vy < 0 && isFloating ? GRAVITY * HIGH_JUMP_GRAVITY : GRAVITY;
  player.y += player.vy;
  player.onGround = false;

  const land = (top) => {
    player.y = top - player.height;
    player.vy = 0;
    player.jumpCount = 0;
    player.onGround = true;
  };

  for (const block of world.blocks) {
    const bottom = player.y + player.height;
    if (!overlapsX(player, block) || bottom <= block.y || player.y >= block.y + block.height) {
      continue;
    }
    if (player.vy >= 0 && bottom - player.vy <= block.y + 12) land(block.y);
    else if (block.y < bottom - 8) return 'hit';
  }

  // 浮いた足場は、上から下りたときだけ乗る。下と横からはすり抜ける
  if (player.vy > 0) {
    for (const platform of world.platforms) {
      const bottom = player.y + player.height;
      const wasAbove = bottom - player.vy <= platform.y + 1;
      if (overlapsX(player, platform) && wasAbove && bottom >= platform.y) land(platform.y);
    }
  }

  for (const enemy of world.enemies) {
    if (enemy.state !== 'alive' || skip.includes(enemy)) continue;
    if (!isTouching(player, enemy, 3 - margin, 2)) continue;
    if (player.vy > 0 && player.y + player.height - player.vy <= enemy.y + 22) {
      // 検査では、大きめに見積もった分だけで踏めたことにしない
      if (margin > 0 && !isTouching(player, enemy, 3, 2)) return 'hit';
      player.vy = STOMP_POWER;
      player.jumpCount = 1;
      player.onGround = false;
      player.y = enemy.y - player.height;
      return enemy;
    }
    return 'hit';
  }

  if (world.obstacles.some((obstacle) => isTouching(player, obstacle, 4 - margin, 3))) return 'hit';
  if (world.fireballs.some((ball) => isTouching(player, ball, 3 - margin, 3))) return 'hit';
  return null;
}
