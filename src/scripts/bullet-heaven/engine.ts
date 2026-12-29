import {
  ABILITY_STEPS,
  BOSS_TIME,
  BURST_LEVELS,
  ENDLESS_BOSS_INTERVAL,
  ENEMIES,
  ENEMY_BULLET,
  LANCE_LEVELS,
  MAX_UPGRADE_LEVEL,
  ORBIT_LEVELS,
  PLAYER,
  RIPPLE_LEVELS,
  SHOT_LEVELS,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WAVES,
  enemyHpScale,
  enemyTypes,
  expForLevel,
  upgradeIds,
} from '../../data/bullet-heaven/config';
import type { EnemyType, UpgradeId } from '../../data/bullet-heaven/config';

const LIMITS = {
  enemies: 900,
  bullets: 1200,
  enemyBullets: 400,
  gems: 700,
  particles: 400,
  texts: 60,
};

export type GameEvent =
  'shoot' | 'kill' | 'damage' | 'heal' | 'boss' | 'levelup' | 'clear' | 'over';
export type GameState = 'playing' | 'levelup' | 'clear' | 'over';

/** 選べる強化がなくなったときに出す選択肢 */
export type Choice = UpgradeId | 'recover';

/** 画面の端から、敵を出す位置までの余白 */
const SPAWN_MARGIN = 45;
/** これより離れた敵は消さずに、進む先へ置き直す（逃げ続けても敵が減らないようにするため） */
const RECYCLE_DISTANCE = 660;
const BULLET_RANGE = 540;

// 画面のまわりだけを区切り、近くの敵とだけ当たり判定をする
const CELL = 48;
const GRID_SIZE = 32;
const GRID_HALF = (CELL * GRID_SIZE) / 2;

const typeIndex = Object.fromEntries(enemyTypes.map((type, i) => [type, i])) as Record<
  EnemyType,
  number
>;
const BOSS = typeIndex.boss;
const SHOOTER = typeIndex.shooter;
const enemyConfigs = enemyTypes.map((type) => ENEMIES[type]);
const enemyRadius = Float32Array.from(enemyConfigs, (config) => config.radius);

const ORBIT_BALL_RADIUS = 9;
const ORBIT_HIT_INTERVAL = 0.35;

/**
 * 大量のものを動かしても処理が止まらないよう、最初に最大数ぶんの配列を確保して使い回す。
 * 消すときは、最後の要素を空いた場所へ移す（並び順は保たない）。
 */
class Pool<K extends string> {
  count = 0;
  readonly max: number;
  readonly data: Record<K, Float32Array>;
  private readonly columns: Float32Array[];

  constructor(max: number, keys: readonly K[]) {
    this.max = max;
    this.data = Object.fromEntries(keys.map((key) => [key, new Float32Array(max)])) as Record<
      K,
      Float32Array
    >;
    this.columns = Object.values(this.data);
  }

  add(): number {
    if (this.count >= this.max) return -1;
    const index = this.count++;
    for (const column of this.columns) column[index] = 0;
    return index;
  }

  remove(index: number) {
    const last = --this.count;
    if (index !== last) for (const column of this.columns) column[index] = column[last];
  }
}

const BULLET_SHOT = 0;
export const BULLET_BURST = 1;
const BULLET_LANCE = 2;
const bulletRadius = [6, 5, 8];

const GEM_EXP = 0;
export const GEM_HEAL = 1;

export class Engine {
  state: GameState = 'playing';
  time = 0;
  kills = 0;
  level = 1;
  exp = 0;
  expNeeded = expForLevel(1);
  endless = false;
  events: GameEvent[] = [];
  choices: Choice[] = [];
  upgrades = Object.fromEntries(upgradeIds.map((id) => [id, id === 'shot' ? 1 : 0])) as Record<
    UpgradeId,
    number
  >;

  player = { x: 0, y: 0, hp: PLAYER.hp, maxHp: PLAYER.hp, invincible: 0, dirX: 0, dirY: -1 };
  ripple = { active: false, x: 0, y: 0, radius: 0, maxRadius: 0, id: 0 };
  orbitAngle = 0;
  bossIndex = -1;
  bossMaxHp = 1;

  readonly enemies = new Pool(LIMITS.enemies, [
    'x',
    'y',
    'hp',
    'type',
    'flash',
    'pushX',
    'pushY',
    'orbitAt',
    'rippleId',
    'shootAt',
    'uid',
    'phase',
  ]);
  readonly bullets = new Pool(LIMITS.bullets, [
    'x',
    'y',
    'vx',
    'vy',
    'damage',
    'pierce',
    'kind',
    'lastHit',
  ]);
  readonly enemyBullets = new Pool(LIMITS.enemyBullets, ['x', 'y', 'vx', 'vy', 'life']);
  readonly gems = new Pool(LIMITS.gems, ['x', 'y', 'value', 'kind', 'pulled']);
  readonly particles = new Pool(LIMITS.particles, ['x', 'y', 'vx', 'vy', 'life', 'type']);
  readonly texts = new Pool(LIMITS.texts, ['x', 'y', 'value', 'life']);

  private readonly random: () => number;
  private readonly cellHead = new Int32Array(GRID_SIZE * GRID_SIZE);
  private readonly cellNext = new Int32Array(LIMITS.enemies);
  private readonly timers = { shot: 0, ripple: 1, burst: 1, lance: 0.5, spawn: 0 };
  private nextUid = 1;
  private nextBossAt = BOSS_TIME;
  private bossCount = 0;
  private bossVolley = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  step(dt: number, inputX: number, inputY: number) {
    if (this.state !== 'playing') return;
    this.time += dt;
    this.movePlayer(dt, inputX, inputY);
    this.spawnEnemies(dt);
    this.buildGrid();
    this.moveEnemies(dt);
    this.fireWeapons(dt);
    this.moveBullets(dt);
    this.updateOrbit(dt);
    this.updateRipple(dt);
    this.moveEnemyBullets(dt);
    this.moveGems(dt);
    this.updateEffects(dt);
    this.removeDefeated();
    if (this.state === 'playing' && this.exp >= this.expNeeded) this.levelUp();
  }

  choose(choice: Choice) {
    if (this.state !== 'levelup') return;
    const { player } = this;
    if (choice === 'recover') {
      player.hp = Math.min(player.maxHp, player.hp + 40);
    } else {
      this.upgrades[choice]++;
      if (choice === 'vitality') {
        player.maxHp += ABILITY_STEPS.maxHp;
        player.hp = Math.min(player.maxHp, player.hp + 40);
      }
    }
    this.state = 'playing';
    if (this.exp >= this.expNeeded) this.levelUp();
  }

  continueEndless() {
    if (this.state !== 'clear') return;
    this.endless = true;
    this.nextBossAt = this.time + ENDLESS_BOSS_INTERVAL;
    this.state = 'playing';
  }

  get orbitLevel() {
    return this.upgrades.orbit > 0 ? ORBIT_LEVELS[this.upgrades.orbit - 1] : null;
  }

  get bossHpRate() {
    return this.bossIndex < 0
      ? 0
      : Math.max(0, this.enemies.data.hp[this.bossIndex] / this.bossMaxHp);
  }

  private get damageRate() {
    return 1 + this.upgrades.power * ABILITY_STEPS.power;
  }

  private get intervalRate() {
    return 1 - this.upgrades.haste * ABILITY_STEPS.haste;
  }

  private movePlayer(dt: number, inputX: number, inputY: number) {
    const { player } = this;
    const length = Math.hypot(inputX, inputY);
    if (length > 0.05) {
      const rate = Math.min(1, length) / length;
      const speed = PLAYER.speed * (1 + this.upgrades.speed * ABILITY_STEPS.speed);
      player.x += inputX * rate * speed * dt;
      player.y += inputY * rate * speed * dt;
      player.dirX = inputX / length;
      player.dirY = inputY / length;
    }
    player.invincible = Math.max(0, player.invincible - dt);
  }

  private currentWave() {
    let wave = WAVES[0];
    for (const candidate of WAVES) if (this.time >= candidate.from) wave = candidate;
    return wave;
  }

  private spawnEnemies(dt: number) {
    if (this.time >= this.nextBossAt && this.bossIndex < 0) {
      this.nextBossAt = Infinity;
      this.spawnBoss();
    }

    const wave = this.currentWave();
    const endlessBonus = this.endless ? (this.time - BOSS_TIME) * 1.2 : 0;
    const target = Math.min(LIMITS.enemies - 20, wave.target + endlessBonus);
    this.timers.spawn -= dt;
    if (this.timers.spawn > 0 || this.enemies.count >= target) return;
    this.timers.spawn = 0.25;

    const batch = Math.ceil(Math.min(target - this.enemies.count, target / 14));
    const entries = Object.entries(wave.weights) as [EnemyType, number][];
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    for (let i = 0; i < batch; i++) {
      let roll = this.random() * total;
      const picked = entries.find(([, weight]) => (roll -= weight) < 0) ?? entries[0];
      this.addEnemy(typeIndex[picked[0]], ENEMIES[picked[0]].hp * enemyHpScale(this.time));
    }
  }

  private spawnBoss() {
    this.bossCount++;
    this.bossMaxHp = ENEMIES.boss.hp * this.bossCount ** 1.6;
    this.addEnemy(BOSS, this.bossMaxHp);
    this.events.push('boss');
  }

  private addEnemy(type: number, hp: number) {
    const index = this.enemies.add();
    if (index < 0) return;
    const e = this.enemies.data;
    this.placeAround(index, this.random() * Math.PI * 2);
    e.type[index] = type;
    e.hp[index] = hp;
    e.uid[index] = this.nextUid++;
    e.phase[index] = this.random() * Math.PI * 2;
    e.shootAt[index] = this.time + 1 + this.random() * 2;
  }

  private placeAround(index: number, angle: number) {
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const toEdge = Math.min(VIEW_WIDTH / 2 / Math.abs(dirX), VIEW_HEIGHT / 2 / Math.abs(dirY));
    const distance = toEdge + SPAWN_MARGIN + this.random() * 60;
    this.enemies.data.x[index] = this.player.x + dirX * distance;
    this.enemies.data.y[index] = this.player.y + dirY * distance;
  }

  private cellAt(x: number, y: number) {
    const cx = Math.floor((x - this.player.x + GRID_HALF) / CELL);
    const cy = Math.floor((y - this.player.y + GRID_HALF) / CELL);
    if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) return -1;
    return cy * GRID_SIZE + cx;
  }

  private buildGrid() {
    this.cellHead.fill(-1);
    this.bossIndex = -1;
    const { x, y, type } = this.enemies.data;
    for (let i = 0; i < this.enemies.count; i++) {
      // ボスはマスより大きいため、マスには入れず個別に判定する
      if (type[i] === BOSS) {
        this.bossIndex = i;
        continue;
      }
      const cell = this.cellAt(x[i], y[i]);
      if (cell < 0) continue;
      this.cellNext[i] = this.cellHead[cell];
      this.cellHead[cell] = i;
    }
  }

  /** 円に触れている敵を順に渡す。callback が true を返したら打ち切る */
  private forEachHit(
    x: number,
    y: number,
    radius: number,
    callback: (i: number) => boolean | void,
  ) {
    const e = this.enemies.data;
    const touches = (i: number) => {
      if (e.hp[i] <= 0) return false;
      const reach = radius + enemyRadius[e.type[i]];
      const dx = e.x[i] - x;
      const dy = e.y[i] - y;
      return dx * dx + dy * dy < reach * reach;
    };
    if (this.bossIndex >= 0 && touches(this.bossIndex) && callback(this.bossIndex)) return;
    const center = this.cellAt(x, y);
    if (center < 0) return;
    const cx = center % GRID_SIZE;
    const cy = Math.floor(center / GRID_SIZE);
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(GRID_SIZE - 1, cy + 1); gy++) {
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(GRID_SIZE - 1, cx + 1); gx++) {
        for (let i = this.cellHead[gy * GRID_SIZE + gx]; i >= 0; i = this.cellNext[i]) {
          if (touches(i) && callback(i)) return;
        }
      }
    }
  }

  private moveEnemies(dt: number) {
    const e = this.enemies.data;
    const { player } = this;
    const pushDecay = Math.exp(-8 * dt);
    for (let i = 0; i < this.enemies.count; i++) {
      const type = e.type[i];
      const config = enemyConfigs[type];
      let dx = player.x - e.x[i];
      let dy = player.y - e.y[i];
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > RECYCLE_DISTANCE) {
        const heading = Math.atan2(player.dirY, player.dirX);
        this.placeAround(i, heading + (this.random() - 0.5) * 2.4);
        continue;
      }
      dx /= distance;
      dy /= distance;

      let speed = config.speed;
      if (type === SHOOTER && distance < 210) speed *= -0.4;
      e.x[i] += dx * speed * dt + e.pushX[i] * dt;
      e.y[i] += dy * speed * dt + e.pushY[i] * dt;
      e.pushX[i] *= pushDecay;
      e.pushY[i] *= pushDecay;
      if (e.flash[i] > 0) e.flash[i] -= dt;
      if (type !== BOSS) this.separate(i, config.radius);

      if (e.shootAt[i] <= this.time && distance < 380) this.enemyShoot(i, type, dx, dy);
      if (distance < config.radius + PLAYER.radius) this.hurtPlayer(config.damage);
    }
  }

  /** 敵どうしが1点に重ならないよう、同じマスの数体とだけ押し合う */
  private separate(i: number, radius: number) {
    const e = this.enemies.data;
    const cell = this.cellAt(e.x[i], e.y[i]);
    if (cell < 0) return;
    let checked = 0;
    for (let j = this.cellHead[cell]; j >= 0 && checked < 6; j = this.cellNext[j]) {
      if (j === i) continue;
      checked++;
      const dx = e.x[i] - e.x[j];
      const dy = e.y[i] - e.y[j];
      const reach = (radius + enemyRadius[e.type[j]]) * 0.85;
      const squared = dx * dx + dy * dy;
      if (squared >= reach * reach || squared === 0) continue;
      const distance = Math.sqrt(squared);
      const move = ((reach - distance) / distance) * 0.12;
      e.x[i] += dx * move;
      e.y[i] += dy * move;
    }
  }

  private enemyShoot(i: number, type: number, dx: number, dy: number) {
    const e = this.enemies.data;
    if (type === SHOOTER) {
      e.shootAt[i] = this.time + 3.2;
      this.addEnemyBullet(e.x[i], e.y[i], dx, dy);
    } else if (type === BOSS) {
      e.shootAt[i] = this.time + 1.6;
      const count = 14;
      const offset = this.bossVolley++ * 0.22;
      for (let n = 0; n < count; n++) {
        const angle = offset + (n / count) * Math.PI * 2;
        this.addEnemyBullet(e.x[i], e.y[i], Math.cos(angle), Math.sin(angle));
      }
    }
  }

  private addEnemyBullet(x: number, y: number, dx: number, dy: number) {
    const index = this.enemyBullets.add();
    if (index < 0) return;
    const b = this.enemyBullets.data;
    b.x[index] = x;
    b.y[index] = y;
    b.vx[index] = dx * ENEMY_BULLET.speed;
    b.vy[index] = dy * ENEMY_BULLET.speed;
    b.life[index] = ENEMY_BULLET.life;
  }

  private hurtPlayer(damage: number) {
    const { player } = this;
    if (player.invincible > 0 || this.state !== 'playing') return;
    player.hp -= damage;
    player.invincible = PLAYER.invincibleTime;
    this.events.push('damage');
    if (player.hp <= 0) {
      player.hp = 0;
      this.state = 'over';
      this.events.push('over');
    }
  }

  private fireWeapons(dt: number) {
    const { timers, upgrades, player } = this;
    timers.shot -= dt;
    timers.burst -= dt;
    timers.lance -= dt;
    timers.ripple -= dt;

    if (upgrades.shot > 0 && timers.shot <= 0) {
      const weapon = SHOT_LEVELS[upgrades.shot - 1];
      const target = this.nearestEnemy();
      if (target >= 0) {
        timers.shot = weapon.interval * this.intervalRate;
        const e = this.enemies.data;
        const angle = Math.atan2(e.y[target] - player.y, e.x[target] - player.x);
        for (let n = 0; n < weapon.count; n++) {
          const spread = (n - (weapon.count - 1) / 2) * 0.14;
          this.addBullet(BULLET_SHOT, angle + spread, 380, weapon.damage, weapon.pierce);
        }
        this.events.push('shoot');
      }
    }

    if (upgrades.burst > 0 && timers.burst <= 0) {
      const weapon = BURST_LEVELS[upgrades.burst - 1];
      timers.burst = weapon.interval * this.intervalRate;
      const offset = this.random() * Math.PI;
      for (let n = 0; n < weapon.count; n++) {
        const angle = offset + (n / weapon.count) * Math.PI * 2;
        this.addBullet(BULLET_BURST, angle, 260, weapon.damage, 2);
      }
    }

    if (upgrades.lance > 0 && timers.lance <= 0) {
      const weapon = LANCE_LEVELS[upgrades.lance - 1];
      timers.lance = weapon.interval * this.intervalRate;
      const angle = Math.atan2(player.dirY, player.dirX);
      for (let n = 0; n < weapon.count; n++) {
        const spread = (n - (weapon.count - 1) / 2) * 0.2;
        this.addBullet(BULLET_LANCE, angle + spread, 460, weapon.damage, weapon.pierce);
      }
    }

    if (upgrades.ripple > 0 && timers.ripple <= 0) {
      const weapon = RIPPLE_LEVELS[upgrades.ripple - 1];
      timers.ripple = weapon.interval * this.intervalRate;
      this.ripple = {
        active: true,
        x: player.x,
        y: player.y,
        radius: 0,
        maxRadius: weapon.radius,
        id: this.ripple.id + 1,
      };
    }
  }

  private nearestEnemy() {
    const { x, y, hp } = this.enemies.data;
    let nearest = -1;
    let best = 400 * 400;
    for (let i = 0; i < this.enemies.count; i++) {
      if (hp[i] <= 0) continue;
      const dx = x[i] - this.player.x;
      const dy = y[i] - this.player.y;
      const squared = dx * dx + dy * dy;
      if (squared < best) {
        best = squared;
        nearest = i;
      }
    }
    return nearest;
  }

  private addBullet(kind: number, angle: number, speed: number, damage: number, pierce: number) {
    const index = this.bullets.add();
    if (index < 0) return;
    const b = this.bullets.data;
    b.x[index] = this.player.x;
    b.y[index] = this.player.y;
    b.vx[index] = Math.cos(angle) * speed;
    b.vy[index] = Math.sin(angle) * speed;
    b.damage[index] = damage;
    b.pierce[index] = pierce;
    b.kind[index] = kind;
  }

  private moveBullets(dt: number) {
    const b = this.bullets.data;
    const e = this.enemies.data;
    for (let i = this.bullets.count - 1; i >= 0; i--) {
      b.x[i] += b.vx[i] * dt;
      b.y[i] += b.vy[i] * dt;
      const dx = b.x[i] - this.player.x;
      const dy = b.y[i] - this.player.y;
      if (dx * dx + dy * dy > BULLET_RANGE * BULLET_RANGE) {
        this.bullets.remove(i);
        continue;
      }
      this.forEachHit(b.x[i], b.y[i], bulletRadius[b.kind[i]], (target) => {
        if (b.lastHit[i] === e.uid[target]) return false;
        b.lastHit[i] = e.uid[target];
        this.damageEnemy(target, b.damage[i], b.vx[i], b.vy[i]);
        return --b.pierce[i] <= 0;
      });
      if (b.pierce[i] <= 0) this.bullets.remove(i);
    }
  }

  private updateOrbit(dt: number) {
    this.orbitAngle += dt * 2.8;
    const weapon = this.orbitLevel;
    if (!weapon) return;
    const e = this.enemies.data;
    for (let n = 0; n < weapon.count; n++) {
      const angle = this.orbitAngle + (n / weapon.count) * Math.PI * 2;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      this.forEachHit(
        this.player.x + dirX * weapon.radius,
        this.player.y + dirY * weapon.radius,
        ORBIT_BALL_RADIUS,
        (target) => {
          if (e.orbitAt[target] > this.time) return;
          e.orbitAt[target] = this.time + ORBIT_HIT_INTERVAL * this.intervalRate;
          this.damageEnemy(target, weapon.damage, dirX, dirY);
        },
      );
    }
  }

  private updateRipple(dt: number) {
    const { ripple } = this;
    if (!ripple.active) return;
    ripple.radius += (ripple.maxRadius / 0.35) * dt;
    const damage = RIPPLE_LEVELS[this.upgrades.ripple - 1].damage;
    const e = this.enemies.data;
    for (let i = 0; i < this.enemies.count; i++) {
      if (e.rippleId[i] === ripple.id || e.hp[i] <= 0) continue;
      const dx = e.x[i] - ripple.x;
      const dy = e.y[i] - ripple.y;
      const reach = ripple.radius + enemyRadius[e.type[i]];
      if (dx * dx + dy * dy > reach * reach) continue;
      e.rippleId[i] = ripple.id;
      this.damageEnemy(i, damage, dx, dy);
    }
    if (ripple.radius >= ripple.maxRadius) ripple.active = false;
  }

  private damageEnemy(i: number, baseDamage: number, dirX: number, dirY: number) {
    const e = this.enemies.data;
    if (e.hp[i] <= 0) return;
    const damage = baseDamage * this.damageRate;
    e.hp[i] -= damage;
    e.flash[i] = 0.09;
    if (e.type[i] !== BOSS) {
      const length = Math.hypot(dirX, dirY) || 1;
      const push = e.type[i] === typeIndex.heavy ? 40 : 110;
      e.pushX[i] = (dirX / length) * push;
      e.pushY[i] = (dirY / length) * push;
    }

    const text = this.texts.add();
    if (text >= 0) {
      const t = this.texts.data;
      t.x[text] = e.x[i] + (this.random() - 0.5) * 12;
      t.y[text] = e.y[i] - enemyRadius[e.type[i]];
      t.value[text] = Math.round(damage);
      t.life[text] = 0.45;
    }
    if (e.hp[i] <= 0) this.defeat(i);
  }

  private defeat(i: number) {
    const e = this.enemies.data;
    this.kills++;
    this.events.push('kill');
    this.addParticles(e.x[i], e.y[i], e.type[i]);
    if (e.type[i] === BOSS) {
      if (this.endless) {
        this.nextBossAt = this.time + ENDLESS_BOSS_INTERVAL;
      } else {
        this.state = 'clear';
        this.enemyBullets.count = 0;
        this.events.push('clear');
      }
      return;
    }
    this.dropGem(e.x[i], e.y[i], enemyConfigs[e.type[i]].exp, GEM_EXP);
    if (this.random() < 0.005) this.dropGem(e.x[i] + 10, e.y[i], 20, GEM_HEAL);
  }

  private dropGem(x: number, y: number, value: number, kind: number) {
    const g = this.gems.data;
    const index = this.gems.add();
    if (index < 0) {
      // 置ききれないぶんは、すでにある経験値にまとめる
      const target = Math.floor(this.random() * this.gems.count);
      if (kind === GEM_EXP && g.kind[target] === GEM_EXP) g.value[target] += value;
      return;
    }
    g.x[index] = x;
    g.y[index] = y;
    g.value[index] = value;
    g.kind[index] = kind;
  }

  private moveGems(dt: number) {
    const g = this.gems.data;
    const { player } = this;
    const magnet = PLAYER.magnet * (1 + this.upgrades.magnet * ABILITY_STEPS.magnet);
    for (let i = this.gems.count - 1; i >= 0; i--) {
      const dx = player.x - g.x[i];
      const dy = player.y - g.y[i];
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < magnet) g.pulled[i] = 1;
      if (!g.pulled[i]) continue;
      if (distance < 16) {
        if (g.kind[i] === GEM_HEAL) {
          player.hp = Math.min(player.maxHp, player.hp + g.value[i]);
          this.events.push('heal');
        } else {
          this.exp += g.value[i];
        }
        this.gems.remove(i);
        continue;
      }
      g.x[i] += (dx / distance) * 380 * dt;
      g.y[i] += (dy / distance) * 380 * dt;
    }
  }

  private moveEnemyBullets(dt: number) {
    const b = this.enemyBullets.data;
    const reach = ENEMY_BULLET.radius + PLAYER.radius - 3;
    for (let i = this.enemyBullets.count - 1; i >= 0; i--) {
      b.x[i] += b.vx[i] * dt;
      b.y[i] += b.vy[i] * dt;
      b.life[i] -= dt;
      const dx = b.x[i] - this.player.x;
      const dy = b.y[i] - this.player.y;
      const hit = dx * dx + dy * dy < reach * reach;
      if (hit) this.hurtPlayer(ENEMY_BULLET.damage);
      if (hit || b.life[i] <= 0) this.enemyBullets.remove(i);
    }
  }

  private addParticles(x: number, y: number, type: number) {
    const count = type === BOSS ? 40 : 4;
    const p = this.particles.data;
    for (let n = 0; n < count; n++) {
      const index = this.particles.add();
      if (index < 0) return;
      const angle = this.random() * Math.PI * 2;
      const speed = 50 + this.random() * 90;
      p.x[index] = x;
      p.y[index] = y;
      p.vx[index] = Math.cos(angle) * speed;
      p.vy[index] = Math.sin(angle) * speed;
      p.life[index] = 0.35;
      p.type[index] = type;
    }
  }

  private updateEffects(dt: number) {
    const p = this.particles.data;
    for (let i = this.particles.count - 1; i >= 0; i--) {
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.life[i] -= dt;
      if (p.life[i] <= 0) this.particles.remove(i);
    }
    const t = this.texts.data;
    for (let i = this.texts.count - 1; i >= 0; i--) {
      t.y[i] -= 34 * dt;
      t.life[i] -= dt;
      if (t.life[i] <= 0) this.texts.remove(i);
    }
  }

  private removeDefeated() {
    const { hp } = this.enemies.data;
    for (let i = this.enemies.count - 1; i >= 0; i--) if (hp[i] <= 0) this.enemies.remove(i);
    // 消すと並びが変わるため、ボスの位置を取り直す
    this.bossIndex = this.enemies.data.type.subarray(0, this.enemies.count).indexOf(BOSS);
  }

  private levelUp() {
    this.exp -= this.expNeeded;
    this.level++;
    this.expNeeded = expForLevel(this.level);
    const candidates: Choice[] = upgradeIds.filter((id) => this.upgrades[id] < MAX_UPGRADE_LEVEL);
    this.choices = [];
    while (this.choices.length < 3 && candidates.length > 0) {
      const [picked] = candidates.splice(Math.floor(this.random() * candidates.length), 1);
      this.choices.push(picked);
    }
    if (this.choices.length === 0) this.choices.push('recover');
    this.state = 'levelup';
    this.events.push('levelup');
  }
}
