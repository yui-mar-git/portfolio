/** コースの並べ方。ステージは決まった配置から、エンドレスはその場で作る */

import { PLATFORM_LEVELS } from '../../data/run-action/stages';
import {
  BLOCK,
  JUMP_STEPS,
  PLAYER,
  createBlock,
  createEnemy,
  createObstacle,
  createPlatform,
  createStar,
  createWorld,
  jump,
  movePlayer,
  moveWorld,
  scrollSpeedAt,
} from './world.js';

/** ゴールのあと、走り抜ける演出のために続ける地面の長さ */
const GROUND_AFTER_GOAL = 2500;

export function buildStage(layout, groundY) {
  const world = createWorld();
  const isHole = (x) =>
    layout.holes.some((hole) => x >= hole.x && x < hole.x + hole.blocks * BLOCK.width);
  for (let x = 0; x < layout.goalX + GROUND_AFTER_GOAL; x += BLOCK.width) {
    if (!isHole(x)) world.blocks.push(createBlock(x, groundY));
  }
  world.obstacles = layout.obstacles.map((x) => createObstacle(x, groundY));
  world.enemies = layout.enemies.map((enemy) => createEnemy(enemy, groundY));
  world.platforms = layout.platforms.map(({ x, width, h }) => createPlatform(x, width, h, groundY));
  world.coins = layout.coins.map(({ x, h }) => ({ x, y: groundY - h }));
  world.star = createStar(layout.star, groundY);
  return world;
}

/** 検査で敵と障害物を大きめに見積もる幅。ぎりぎりでしか抜けられない並びを除く */
const CHECK_MARGIN = 2;
/** 検査で跳ぶかどうかを選ぶ間隔。細かくしすぎると計算が増える */
const CHECK_JUMP_INTERVAL = 2;

/**
 * 何も買っていない人の1回のジャンプで、range の始まりから終わりまで地面づたいに抜けられるか。
 * ありえる動きを同時に進め、最後に地面にいる動きが1つでも残れば抜けられる
 */
export function canPass(sourceWorld, range, startStep, groundY) {
  const world = structuredClone(sourceWorld);
  const playerRight = PLAYER.x + PLAYER.width;
  let { start, end } = range;
  let states = null;

  for (let step = startStep + 1; end > playerRight; step++) {
    const speed = scrollSpeedAt(step);
    moveWorld(world, speed, step);
    start -= speed;
    end -= speed;
    if (start > playerRight) continue;

    states ??= [
      { ...PLAYER, y: groundY - PLAYER.height, vy: 0, jumpCount: 0, onGround: true, skip: [] },
    ];
    // 走る人の近くだけを調べる
    const isNear = (item) => item.x < playerRight + 10 && item.x + item.width > PLAYER.x - 10;
    const near = {
      blocks: world.blocks.filter(isNear),
      platforms: world.platforms.filter(isNear),
      obstacles: world.obstacles.filter(isNear),
      enemies: world.enemies.filter(isNear),
      fireballs: world.fireballs.filter(isNear),
    };

    const nextStates = new Map();
    const advance = (state) => {
      const result = movePlayer(state, near, { margin: CHECK_MARGIN, skip: state.skip });
      if (result === 'hit' || state.y > groundY) return;
      if (result) state.skip = [...state.skip, result];
      nextStates.set(`${state.y.toFixed(1)}/${state.vy.toFixed(1)}/${state.skip.length}`, state);
    };
    for (const state of states) {
      if (state.onGround && step % CHECK_JUMP_INTERVAL === 0) {
        const jumping = { ...state };
        jump(jumping);
        advance(jumping);
      }
      advance({ ...state });
    }
    if (nextStates.size === 0) return false;
    states = [...nextStates.values()];
  }
  return states.some((state) => state.onGround && state.y + state.height === groundY);
}

/** 1区画を走る長さ（動きの計算の回数）。速くなるほど区画も長くし、時間をそろえる */
const CHUNK_STEPS = 168;
/** 区画の始まりと終わりに、何も置かないブロックの数 */
const CHUNK_EDGE_BLOCKS = 2;
const MAX_TRIES = 6;
const SPAWN_DISTANCE = 220;
const PLATFORM_CHANCE = 0.45;
const COIN_GAP = 40;

const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

/** 寄り道の足場。火を吐く敵は必ず2段目に置く */
function addPlatforms(world, start, length, speed, groundY) {
  const { second, third } = PLATFORM_LEVELS;
  const scale = speed / 5;
  const addCoins = (platform) => {
    for (
      let x = platform.x + COIN_GAP;
      x < platform.x + platform.width - 20;
      x += COIN_GAP * scale
    ) {
      world.coins.push({ x, y: platform.y - 25 });
    }
  };
  const hasFire = Math.random() < 0.35;
  const hasThird = hasFire || Math.random() < 0.4;
  const lower = createPlatform(
    start + length * (0.12 + Math.random() * 0.13),
    (hasFire ? 360 : 260) * scale,
    second,
    groundY,
  );
  world.platforms.push(lower);
  if (hasFire) {
    const x = lower.x + lower.width - BLOCK.width;
    world.enemies.push(createEnemy({ type: 'fire', x, h: second }, groundY));
  } else {
    addCoins(lower);
  }
  if (hasThird) {
    const upperX = lower.x + lower.width + 90 * scale;
    const upper = createPlatform(upperX, 200 * scale, third, groundY);
    world.platforms.push(upper);
    addCoins(upper);
  }
}

function createChunk(start, blockCount, speed, groundY) {
  const world = createWorld();
  // 穴が続いても、今の速さの1回のジャンプで届く幅までにする
  const maxHoleBlocks = Math.floor((speed * JUMP_STEPS) / BLOCK.width) - 1;
  let groundLeft = CHUNK_EDGE_BLOCKS;
  let lastSpawnX = start - SPAWN_DISTANCE / 2;

  for (let i = 0; i < blockCount; i++) {
    const x = start + i * BLOCK.width;
    const isEdge = i < CHUNK_EDGE_BLOCKS || i >= blockCount - CHUNK_EDGE_BLOCKS;
    if (!isEdge && groundLeft <= 0 && maxHoleBlocks > 0 && Math.random() < 0.12) {
      const wide = randomInt(2, 3) + (Math.random() < 0.35 ? randomInt(2, 3) : 0);
      const rest = blockCount - CHUNK_EDGE_BLOCKS - i;
      const holeBlocks = Math.min(wide, maxHoleBlocks, rest);
      i += holeBlocks - 1;
      groundLeft = 3;
      lastSpawnX = x + (holeBlocks - 1) * BLOCK.width;
      continue;
    }
    groundLeft -= 1;
    world.blocks.push(createBlock(x, groundY));
    if (Math.random() < 0.38) {
      world.coins.push({ x: x + BLOCK.width / 2, y: groundY - (Math.random() < 0.4 ? 60 : 20) });
    }
    if (isEdge || x - lastSpawnX < SPAWN_DISTANCE) continue;

    const kind = Math.random();
    if (kind < 0.35) {
      world.enemies.push(createEnemy({ type: 'ground', x: x + 10 }, groundY));
    } else if (kind < 0.65) {
      const phase = Math.random() * 100;
      const h = 55 + Math.random() * 45;
      world.enemies.push(createEnemy({ type: 'flying', x: x + 10, h, phase }, groundY));
    } else if (kind < 0.85) {
      world.obstacles.push(createObstacle(x + 19, groundY));
    } else {
      continue;
    }
    lastSpawnX = x;
  }
  return world;
}

/** 抜けられない並びに残った敵か障害物を、1つ減らす。穴だけになったら穴を埋める */
function simplify(world, start, blockCount, groundY) {
  const list = world.enemies.length > 0 ? world.enemies : world.obstacles;
  if (list.length > 0) {
    list.splice(randomInt(0, list.length - 1), 1);
    return;
  }
  world.blocks = Array.from({ length: blockCount }, (_, i) =>
    createBlock(start + i * BLOCK.width, groundY),
  );
}

/**
 * エンドレスの次の区画を作る。並べる前に、1回のジャンプで抜けられるかを必ず調べ、
 * だめな並びは作り直す。start は区画の左端の画面上の位置
 */
export function createEndlessChunk(start, step, groundY) {
  const speed = scrollSpeedAt(step);
  const blockCount = Math.ceil((CHUNK_STEPS * speed) / BLOCK.width);
  const length = blockCount * BLOCK.width;
  const range = { start, end: start + length };

  let world = null;
  for (let i = 0; i < MAX_TRIES; i++) {
    world = createChunk(start, blockCount, speed, groundY);
    if (Math.random() < PLATFORM_CHANCE) addPlatforms(world, start, length, speed, groundY);
    if (canPass(world, range, step, groundY)) return { world, end: range.end };
  }
  while (!canPass(world, range, step, groundY)) simplify(world, start, blockCount, groundY);
  return { world, end: range.end };
}
