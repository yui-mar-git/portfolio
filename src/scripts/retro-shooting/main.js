/**
 * ==========================================
 * レトロシューティング（インベーダー系）ロジック
 * ==========================================
 */

import seCursor from '../../assets/games/retro-shooting/audio/se/カーソル移動7.mp3';
import seConfirm from '../../assets/games/retro-shooting/audio/se/決定ボタンを押す2.mp3';
import seWaveStart from '../../assets/games/retro-shooting/audio/se/決定ボタンを押す33.mp3';
import seCancel from '../../assets/games/retro-shooting/audio/se/キャンセル1.mp3';
import seShot from '../../assets/games/retro-shooting/audio/se/ショット.mp3';
import seHit from '../../assets/games/retro-shooting/audio/se/ショット命中.mp3';
import seExplosion from '../../assets/games/retro-shooting/audio/se/クイズ不正解2.mp3';
import sePowerUp from '../../assets/games/retro-shooting/audio/se/パワーアップ.mp3';
import seDamage from '../../assets/games/retro-shooting/audio/se/ニュッ2.mp3';
import seJump from '../../assets/games/retro-shooting/audio/se/パパッ.mp3';
import seEnergyBall from '../../assets/games/retro-shooting/audio/se/気弾1.mp3';

import bgmMain from '../../assets/games/retro-shooting/audio/bgm/maou_game_town26.mp3';
import bgmAchieve from '../../assets/games/retro-shooting/audio/bgm/maou_game_town16.mp3';
import { STG_ACHIEVEMENTS } from '../../data/retro-shooting/achievements';
import {
  getWaveConfig,
  getEnemyFireConfig,
  getFastFireConfig,
  getFanFireConfig,
  getSpecialEnemy,
  getToughHp,
  ENEMY_SCORES,
  LIVES,
} from '../../data/retro-shooting/waves';
import { setupAchievementsUI } from '../common/achievements-ui.js';
import { DEFAULT_BGM_GAIN, DEFAULT_SE_GAIN } from '../common/volume.js';

const STORAGE_KEY = 'stg_high_score';
let highScore = 0;

function loadHighScore() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    highScore = Number.parseInt(saved, 10) || 0;
  }
}

function saveHighScore(score) {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem(STORAGE_KEY, highScore.toString());
    return true;
  }
  return false;
}

// Audio setup
let configSeVolume = DEFAULT_SE_GAIN;
let configBgmVolume = DEFAULT_BGM_GAIN;
let currentBgmAudio = null;

const SE_DB = {
  cursor: seCursor,
  confirm: seConfirm,
  waveStart: seWaveStart,
  cancel: seCancel,
  shot: seShot,
  hit: seHit,
  explosion: seExplosion,
  powerup: sePowerUp,
  damage: seDamage,
  jump: seJump,
  energyball: seEnergyBall,
};

function playSE(key) {
  if (!SE_DB[key]) {
    // 登録もれは音が鳴らないだけで気付きにくいため、開発中だけ知らせる
    if (import.meta.env.DEV) console.warn(`効果音「${key}」が登録されていません`);
    return;
  }
  const audio = new Audio(SE_DB[key]);
  audio.volume = configSeVolume;
  audio.play().catch(() => {});
}

function playBGM(bgmPath) {
  if (currentBgmAudio) currentBgmAudio.pause();
  currentBgmAudio = new Audio(bgmPath);
  currentBgmAudio.volume = configBgmVolume;
  currentBgmAudio.loop = true;
  currentBgmAudio.play().catch(() => {});
}

function stopBGM() {
  if (currentBgmAudio) currentBgmAudio.pause();
}

window.setSEVolume = function (vol) {
  configSeVolume = vol;
};
window.setBGMVolume = function (vol) {
  configBgmVolume = vol;
  if (currentBgmAudio) currentBgmAudio.volume = vol;
};

let currentWaveModalConfirmCallback = null;

function showWaveStartModal(wave, onConfirmCallback) {
  playSE('waveStart');

  const modal = document.getElementById('wave-start-modal');
  const title = document.getElementById('wave-announce-title');
  const desc = document.getElementById('wave-announce-desc');

  if (title) title.textContent = `WAVE ${wave}`;
  if (desc) {
    desc.textContent = '敵編隊接近中！殲滅せよ！';
  }

  if (modal) modal.style.display = 'flex';

  currentWaveModalConfirmCallback = () => {
    playSE('confirm');
    if (modal) modal.style.display = 'none';
    if (onConfirmCallback) onConfirmCallback();
  };
}

const btnWaveStart = document.getElementById('btn-wave-start');
if (btnWaveStart) {
  btnWaveStart.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentWaveModalConfirmCallback) {
      const cb = currentWaveModalConfirmCallback;
      currentWaveModalConfirmCallback = null;
      cb();
    }
  });
}

/** 当てられた頑丈な敵を白く光らせる時間（ミリ秒） */
const TOUGH_FLASH_MS = 60;
/** 頑丈な敵の盾に入るひび。当たるたびに1本ずつ増やす */
const TOUGH_CRACKS = [
  [28, 29, 24, 33, 28, 38],
  [11, 23, 11, 28, 6, 30],
  [41, 23, 41, 28, 46, 30],
];
/** 扇状に撃つ敵の、3つの砲口の位置 */
const FAN_MUZZLES = [
  [7, 33],
  [26, 40],
  [45, 33],
];
/** 砲口の光の半径。光の絵は、敵の絵よりこの分だけ外へ広い */
const FAN_LIGHT_RADIUS = 9;
/** 新しい敵の絵の中での、体の中心の高さ。生えている物の長さによらず、体を隊列にそろえる */
const INVADER_BODY_CENTER_Y = 16;

// Phaser依存コード全体を関数化し、Phaserロード済みの場合のみ実行する
function __initGame() {

class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }
  create() {
    this.cameras.main.setBackgroundColor('#0b0f19');
  }
}

class MainScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainScene' });
  }

  create() {
    this.cameras.main.setBackgroundColor('#0b0f19');

    // Generate dynamic vector textures
    this.createGameTextures();

    // Game Variables
    this.score = 0;
    this.lives = LIVES.start;
    this.currentWave = 1;
    this.isGameOver = false;
    this.isWavePaused = false;
    this.isInvulnerable = false;
    this.has3WayShot = false;
    this.lastFireTime = 0;
    this.lastEnemyFireTime = 0;
    this.timeSinceUfo = 0;
    this.invaderDir = 1; // 1: right, -1: left
    this.invaderSpeedX = 40;

    // Starfield Background
    this.stars = [];
    for (let i = 0; i < 70; i++) {
      const star = this.add.rectangle(
        Math.random() * 800,
        Math.random() * 600,
        Math.random() < 0.3 ? 3 : 2,
        Math.random() < 0.3 ? 3 : 2,
        0xffffff,
        Math.random() * 0.7 + 0.3,
      );
      star.speed = Math.random() * 60 + 20;
      this.stars.push(star);
    }

    // Physics Groups
    this.playerBullets = this.physics.add.group();
    this.enemyBullets = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.ufos = this.physics.add.group();
    this.items = this.physics.add.group();

    // Create Player Ship
    this.player = this.physics.add.image(400, 500, 'player_ship');
    this.player.setCollideWorldBounds(true);
    this.player.body.setAllowGravity(false);
    this.player.setDepth(100);

    // Keyboard Input
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);

    // Phaser のキー捕捉（preventDefault）はページ全体の keydown に効くため、
    // 操作中（WAVE 開始待ち・ゲームオーバー・一時停止以外）だけ有効にして、それ以外はページのスクロールを妨げない
    this.input.keyboard.disableGlobalCapture();
    const releaseCapture = () => this.input.keyboard.disableGlobalCapture();
    this.events.on('pause', releaseCapture);
    this.events.on('sleep', releaseCapture);
    this.events.once('shutdown', () => {
      releaseCapture();
      this.events.off('pause', releaseCapture);
      this.events.off('sleep', releaseCapture);
    });

    // Mouse / Pointer Input
    this.input.on('pointermove', (pointer) => {
      if (this.isGameOver) return;
      if (pointer.x >= 0 && pointer.x <= 800) {
        this.player.x = Phaser.Math.Clamp(pointer.x, 40, 760);
      }
    });

    this.input.on('pointerdown', (pointer) => {
      if (this.isGameOver) return;
      if (pointer.x >= 0 && pointer.x <= 800) {
        this.player.x = Phaser.Math.Clamp(pointer.x, 40, 760);
      }
    });

    // Overlaps & Collisions
    this.physics.add.overlap(
      this.playerBullets,
      this.enemies,
      this.handleBulletHitEnemy,
      null,
      this,
    );
    this.physics.add.overlap(this.playerBullets, this.ufos, this.handleBulletHitUfo, null, this);
    this.physics.add.overlap(
      this.player,
      this.enemyBullets,
      this.handlePlayerHitByBullet,
      null,
      this,
    );
    this.physics.add.overlap(this.player, this.enemies, this.handlePlayerHitByEnemy, null, this);
    this.physics.add.overlap(this.player, this.items, this.handlePlayerCollectItem, null, this);

    // Spawn First Wave
    this.spawnWave(this.currentWave);
    this.updateHUD();
  }

  createGameTextures() {
    // Player Ship (Vibrant Neon Cyan Space Fighter)
    if (!this.textures.exists('player_ship')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });

      // Engine Thruster Flame
      g.fillStyle(0xff8c00, 1);
      g.fillTriangle(17, 36, 27, 36, 22, 48);
      g.fillStyle(0xffeb3b, 1);
      g.fillTriangle(19, 36, 25, 36, 22, 44);

      // Ship Wings
      g.fillStyle(0x00d2ff, 1);
      g.beginPath();
      g.moveTo(22, 2);
      g.lineTo(42, 32);
      g.lineTo(32, 34);
      g.lineTo(22, 38);
      g.lineTo(12, 34);
      g.lineTo(2, 32);
      g.closePath();
      g.fillPath();

      // Wing White Outlines & Core Body
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(22, 6, 30, 28, 14, 28);
      g.fillStyle(0x00f2fe, 1);
      g.fillCircle(22, 18, 5);

      g.generateTexture('player_ship', 44, 50);
      g.destroy();
    }

    // Player Laser Bullet
    if (!this.textures.exists('laser_bullet')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x00f2fe, 1);
      g.fillRect(2, 0, 6, 18);
      g.fillStyle(0xffffff, 0.9);
      g.fillRect(3, 2, 4, 14);
      g.generateTexture('laser_bullet', 10, 18);
    }

    // Enemy Type A (Classic Purple/Neon Octo Invader)
    if (!this.textures.exists('enemy_type_a')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xa855f7, 1);
      g.fillRect(8, 0, 20, 24);
      g.fillRect(0, 6, 36, 12);
      g.fillRect(4, 18, 28, 8);
      // Tentacles
      g.fillRect(2, 26, 8, 6);
      g.fillRect(14, 26, 8, 6);
      g.fillRect(26, 26, 8, 6);
      // Eyes
      g.fillStyle(0xffffff, 1);
      g.fillRect(8, 8, 6, 6);
      g.fillRect(22, 8, 6, 6);
      g.fillStyle(0x000000, 1);
      g.fillRect(10, 10, 3, 3);
      g.fillRect(24, 10, 3, 3);

      g.generateTexture('enemy_type_a', 36, 32);
    }

    // Enemy Type B (Green Crab Invader)
    if (!this.textures.exists('enemy_type_b')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x22c55e, 1);
      g.fillRect(6, 0, 24, 24);
      g.fillRect(0, 8, 36, 10);
      g.fillRect(4, 18, 28, 8);
      // Claws
      g.fillRect(0, 0, 6, 8);
      g.fillRect(30, 0, 6, 8);
      // Eyes
      g.fillStyle(0xffffff, 1);
      g.fillRect(8, 6, 6, 6);
      g.fillRect(22, 6, 6, 6);
      g.fillStyle(0x000000, 1);
      g.fillRect(10, 8, 3, 3);
      g.fillRect(24, 8, 3, 3);

      g.generateTexture('enemy_type_b', 36, 32);
    }

    this.createSpecialEnemyTextures();

    // Enemy Bullet (Red Orb)
    if (!this.textures.exists('enemy_bullet')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xef4444, 1);
      g.fillCircle(6, 6, 6);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(6, 6, 3);
      g.generateTexture('enemy_bullet', 12, 12);
    }

    // Spark Effect
    if (!this.textures.exists('fx_spark')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffd700, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture('fx_spark', 8, 8);
      g.destroy();
    }

    // Saucer UFO (Rare Flying Enemy - Red/Gold)
    if (!this.textures.exists('saucer_ufo')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      // Dome
      g.fillStyle(0x00f2fe, 0.9);
      g.fillCircle(24, 10, 8);
      // Body
      g.fillStyle(0xef4444, 1);
      g.fillEllipse(24, 16, 46, 14);
      // Glow lights
      g.fillStyle(0xffeb3b, 1);
      g.fillCircle(12, 16, 3);
      g.fillCircle(24, 18, 3.5);
      g.fillCircle(36, 16, 3);

      g.generateTexture('saucer_ufo', 48, 26);
      g.destroy();
    }

    // Item Drops: Heal (Green Orb with Cross)
    if (!this.textures.exists('item_heal')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x22c55e, 1);
      g.fillCircle(14, 14, 13);
      g.fillStyle(0xffffff, 1);
      g.fillRect(11, 6, 6, 16);
      g.fillRect(6, 11, 16, 6);
      g.generateTexture('item_heal', 28, 28);
      g.destroy();
    }

    // Item Drops: Power Up (Gold Orb with Lightning)
    if (!this.textures.exists('item_power')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xeab308, 1);
      g.fillCircle(14, 14, 13);
      g.fillStyle(0xffffff, 1);
      g.beginPath();
      g.moveTo(16, 4);
      g.lineTo(8, 15);
      g.lineTo(14, 15);
      g.lineTo(12, 24);
      g.lineTo(20, 13);
      g.lineTo(14, 13);
      g.closePath();
      g.fillPath();
      g.generateTexture('item_power', 28, 28);
      g.destroy();
    }
  }

  createSpecialEnemyTextures() {
    if (this.textures.exists('enemy_fast')) return;
    const draw = (key, width, height, paint) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      paint(g);
      g.generateTexture(key, width, height);
      g.destroy();
    };
    const polygon = (g, color, points) => {
      g.fillStyle(color, 1);
      g.beginPath();
      g.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
      g.closePath();
      g.fillPath();
    };

    // 体と目は普通の敵と同じ形にそろえ、下に生えている物だけで攻撃の違いを見せる
    const paintBody = (g, color, left) => {
      g.fillStyle(color, 1);
      g.fillRect(left + 8, 0, 20, 24);
      g.fillRect(left, 6, 36, 12);
      g.fillRect(left + 4, 18, 28, 8);
      g.fillStyle(0xffffff, 1);
      g.fillRect(left + 8, 8, 6, 6);
      g.fillRect(left + 22, 8, 6, 6);
      g.fillStyle(0x000000, 1);
      g.fillRect(left + 10, 10, 3, 3);
      g.fillRect(left + 24, 10, 3, 3);
    };
    // 中心から見た角度の範囲（度。90 が真下）を、弧の形に塗る
    const paintArc = (g, color, { x, y, inner, outer, from, to }) => {
      const points = [];
      const add = (radius, degree) => {
        const radian = Phaser.Math.DegToRad(degree);
        points.push(x + Math.cos(radian) * radius, y + Math.sin(radian) * radius);
      };
      const steps = 18;
      for (let i = 0; i <= steps; i++) add(outer, from + ((to - from) * i) / steps);
      for (let i = steps; i >= 0; i--) add(inner, from + ((to - from) * i) / steps);
      polygon(g, color, points);
    };

    // 弾が速い敵: 右目のスコープと口元をつなげて覆う仮面から、中央の砲身が下へ伸びる
    draw('enemy_fast', 44, 42, (g) => {
      paintBody(g, 0xf97316, 4);
      // 仮面のふちは、左の頬の下から鼻を通って右目の上まで、ドットの段で上がる
      g.fillStyle(0xffffff, 1);
      g.fillRect(23, 4, 14, 3);
      g.fillRect(20, 7, 17, 8);
      g.fillRect(17, 15, 20, 3);
      g.fillRect(14, 18, 22, 3);
      g.fillRect(11, 21, 25, 3);
      g.fillRect(8, 24, 28, 2);
      g.fillRect(37, 7, 6, 8);
      g.fillRect(19, 26, 6, 16);
      g.fillStyle(0x000000, 1);
      g.fillRect(26, 7, 8, 8);
      g.fillStyle(0xf97316, 1);
      g.fillRect(29, 10, 3, 3);
    });
    // 色は普通の敵の弾と同じ赤にし、自機の弾と同じ縦長の形で見分ける
    draw('enemy_fast_bullet', 10, 18, (g) => {
      g.fillStyle(0xef4444, 1);
      g.fillRect(2, 0, 6, 18);
      g.fillStyle(0xffffff, 0.8);
      g.fillRect(3, 2, 4, 14);
    });

    // 頑丈な敵: 前に構えた曲がった盾。受けた弾の数だけ、黒いひびを入れた絵を用意する
    for (let damage = 0; damage <= TOUGH_CRACKS.length; damage++) {
      draw(`enemy_tough_${damage}`, 52, 38, (g) => {
        paintBody(g, 0x3b82f6, 8);
        paintArc(g, 0xffffff, { x: 26, y: 12, inner: 19, outer: 26, from: 15, to: 165 });
        g.lineStyle(2, 0x000000, 1);
        TOUGH_CRACKS.slice(0, damage).forEach((points) => {
          g.beginPath();
          g.moveTo(points[0], points[1]);
          for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
          g.strokePath();
        });
      });
    }

    // 扇状に撃つ敵: 3本の矢をつがえた弓。矢の先が砲口になる
    draw('enemy_fan', 52, 44, (g) => {
      const nock = { x: 26, y: 12 };
      const bow = { x: 26, y: -4 };
      paintArc(g, 0xf9a8d4, { ...bow, inner: 24, outer: 37, from: 60, to: 120 });
      paintArc(g, 0xffffff, { ...bow, inner: 35, outer: 38, from: 49, to: 131 });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 19, 3, 6);
      g.fillRect(49, 19, 3, 6);
      g.lineStyle(3, 0xffffff, 1);
      FAN_MUZZLES.forEach(([x, y]) => {
        g.lineBetween(nock.x, nock.y, x, y);
        const { x: dx, y: dy } = new Phaser.Math.Vector2(x - nock.x, y - nock.y).normalize();
        polygon(g, 0xffffff, [
          x + dx * 4,
          y + dy * 4,
          x - dx * 4 - dy * 5,
          y - dy * 4 + dx * 5,
          x - dx * 4 + dy * 5,
          y - dy * 4 - dx * 5,
        ]);
      });
      paintBody(g, 0xec4899, 8);
    });

    // ためている間だけ砲口に重ねる光
    draw('enemy_fan_charge', 70, 62, (g) => {
      FAN_MUZZLES.forEach(([x, y]) => {
        g.fillStyle(0xfde047, 0.35);
        g.fillCircle(x + FAN_LIGHT_RADIUS, y + FAN_LIGHT_RADIUS, FAN_LIGHT_RADIUS);
        g.fillStyle(0xfde047, 1);
        g.fillCircle(x + FAN_LIGHT_RADIUS, y + FAN_LIGHT_RADIUS, 5);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + FAN_LIGHT_RADIUS, y + FAN_LIGHT_RADIUS, 2.5);
      });
    });
  }

  createInvader(x, y, normalKey, specialKey) {
    const key = specialKey ?? normalKey;
    const invader = this.enemies.create(x, y, key === 'enemy_tough' ? 'enemy_tough_0' : key);
    invader.body.setAllowGravity(false);
    if (specialKey) invader.setOrigin(0.5, INVADER_BODY_CENTER_Y / invader.height);
    invader.points = ENEMY_SCORES[key];
    invader.kind = key;
    invader.hp = key === 'enemy_tough' ? getToughHp(this.currentWave) : 1;
    if (key === 'enemy_fan') {
      invader.chargeLight = this.add.image(x, y, 'enemy_fan_charge').setDepth(1).setVisible(false);
      invader.chargeLight.setOrigin(0.5, (INVADER_BODY_CENTER_Y + FAN_LIGHT_RADIUS) / invader.chargeLight.height);
      invader.once('destroy', () => invader.chargeLight.destroy());
    }
  }

  spawnEnemyBullet(x, y, texture, velocityX, velocityY) {
    const bullet = this.enemyBullets.create(x, y, texture);
    bullet.body.setAllowGravity(false);
    bullet.body.setVelocity(velocityX, velocityY);
  }

  /** 弾が速い敵と扇状に撃つ敵の攻撃。一時停止中に進まないよう、時刻ではなく経過時間で数える */
  updateSpecialEnemies(activeEnemies, delta) {
    const fastEnemies = activeEnemies.filter((e) => e.kind === 'enemy_fast');
    const fast = getFastFireConfig(this.currentWave);
    this.fastFireElapsed += delta;
    if (fastEnemies.length > 0 && this.fastFireElapsed > fast.interval) {
      this.fastFireElapsed = 0;
      const shooter = fastEnemies[this.fastShotCount % fastEnemies.length];
      this.fastShotCount += 1;
      this.spawnEnemyBullet(shooter.x, shooter.y + 30, 'enemy_fast_bullet', 0, fast.bulletSpeed);
    }

    const fanEnemies = activeEnemies.filter((e) => e.kind === 'enemy_fan');
    const fan = getFanFireConfig(this.currentWave);
    this.fanFireElapsed += delta;
    if (fanEnemies.length > 0 && this.fanFireElapsed > fan.interval) {
      this.fanFireElapsed = 0;
      Phaser.Utils.Array.GetRandom(fanEnemies).chargeLeft = fan.charge;
    }
    fanEnemies.forEach((enemy) => {
      if (!enemy.chargeLeft) return;
      enemy.chargeLeft = Math.max(0, enemy.chargeLeft - delta);
      enemy.chargeLight.setPosition(enemy.x, enemy.y).setVisible(enemy.chargeLeft > 0);
      enemy.chargeLight.setAlpha(1 - (0.7 * enemy.chargeLeft) / fan.charge);
      if (enemy.chargeLeft > 0) return;
      fan.angles.forEach((angle) => {
        const radian = Phaser.Math.DegToRad(angle);
        this.spawnEnemyBullet(
          enemy.x,
          enemy.y + 15,
          'enemy_bullet',
          Math.sin(radian) * fan.bulletSpeed,
          Math.cos(radian) * fan.bulletSpeed,
        );
      });
    });
  }

  spawnWave(wave) {
    this.enemies.clear(true, true);
    this.playerBullets.clear(true, true);
    this.enemyBullets.clear(true, true);
    this.items.clear(true, true);

    this.invaderDir = 1;
    this.fastFireElapsed = 0;
    this.fastShotCount = 0;
    const fan = getFanFireConfig(wave);
    this.fanFireElapsed = fan.interval - fan.firstDelay;

    const config = getWaveConfig(wave);
    this.invaderSpeedX = config.invaderSpeedX;

    const startX = (800 - config.cols * config.spacingX) / 2 + 25;

    for (let r = 0; r < config.rows; r++) {
      const textureKey = r % 2 === 0 ? 'enemy_type_a' : 'enemy_type_b';

      for (let c = 0; c < config.cols; c++) {
        this.createInvader(
          startX + c * config.spacingX,
          config.startY + r * config.spacingY,
          textureKey,
          getSpecialEnemy(wave, r, c),
        );
      }
    }

    // WAVE開始時のポーズ＆アナウンス演出
    this.isWavePaused = true;
    this.physics.pause();
    showWaveStartModal(wave, () => {
      this.physics.resume();
      this.isWavePaused = false;
      if (this.time) {
        this.lastFireTime = this.time.now;
        this.lastEnemyFireTime = this.time.now;
      }
    });
  }

  update(time, delta) {
    if (this.isGameOver || this.isWavePaused) {
      this.input.keyboard.disableGlobalCapture();
      return;
    }
    this.input.keyboard.enableGlobalCapture();

    // Scroll Starfield
    const deltaSec = delta / 1000;
    this.stars.forEach((star) => {
      star.y += star.speed * deltaSec;
      if (star.y > 600) {
        star.y = 0;
        star.x = Math.random() * 800;
      }
    });

    // Player Keyboard Controls
    if (this.cursors.left.isDown || this.keyA.isDown) {
      this.player.x -= 300 * deltaSec;
    } else if (this.cursors.right.isDown || this.keyD.isDown) {
      this.player.x += 300 * deltaSec;
    }
    this.player.x = Phaser.Math.Clamp(this.player.x, 40, 760);

    // Auto Fire Player Laser (Single or 3WAY)
    if (time - this.lastFireTime > 180) {
      this.lastFireTime = time;
      if (this.has3WayShot) {
        // Center bullet
        const b1 = this.playerBullets.create(this.player.x, this.player.y - 20, 'laser_bullet');
        b1.body.setAllowGravity(false);
        b1.body.setVelocityY(-650);

        // Left diagonal bullet
        const b2 = this.playerBullets.create(
          this.player.x - 12,
          this.player.y - 15,
          'laser_bullet',
        );
        b2.body.setAllowGravity(false);
        b2.body.setVelocity(-180, -620);

        // Right diagonal bullet
        const b3 = this.playerBullets.create(
          this.player.x + 12,
          this.player.y - 15,
          'laser_bullet',
        );
        b3.body.setAllowGravity(false);
        b3.body.setVelocity(180, -620);
      } else {
        const bullet = this.playerBullets.create(this.player.x, this.player.y - 20, 'laser_bullet');
        bullet.body.setAllowGravity(false);
        bullet.body.setVelocityY(-650);
      }
      playSE('shot');
    }

    // Clean Out-of-Bounds Player Bullets
    this.playerBullets.getChildren().forEach((b) => {
      if (b.y < -20 || b.x < -20 || b.x > 820) b.destroy();
    });

    // Clean Out-of-Bounds Enemy Bullets & Items
    this.enemyBullets.getChildren().forEach((eb) => {
      if (eb.y > 620 || eb.x < -20 || eb.x > 820) eb.destroy();
    });

    this.items.getChildren().forEach((item) => {
      if (item.y > 630) item.destroy();
    });

    // UFO Spawn & Movement Logic (Every 15s)
    // WAVE ごとに数え直すと、早く全滅させる人ほど UFO に会えないため、WAVE をまたいで数える
    this.timeSinceUfo += delta;
    if (this.timeSinceUfo > 15000) {
      this.timeSinceUfo = 0;
      if (this.ufos.countActive() === 0) {
        const spawnFromRight = Math.random() < 0.5;
        const startX = spawnFromRight ? 840 : -40;
        const velX = spawnFromRight ? -220 : 220;
        const ufo = this.ufos.create(startX, 50, 'saucer_ufo');
        ufo.body.setAllowGravity(false);
        ufo.body.setVelocityX(velX);
        playSE('energyball');
      }
    }

    // Clean Out-of-Bounds UFO
    this.ufos.getChildren().forEach((ufo) => {
      if (ufo.x < -60 || ufo.x > 860) ufo.destroy();
    });

    // Invader Formation Movement
    const activeEnemies = this.enemies.getChildren().filter((e) => e.active);
    if (activeEnemies.length > 0) {
      let moveDown = false;
      const moveDistance = this.invaderSpeedX * deltaSec * this.invaderDir;

      // Check edge hit
      activeEnemies.forEach((e) => {
        e.x += moveDistance;
        if (e.x > 760 && this.invaderDir > 0) {
          moveDown = true;
        } else if (e.x < 40 && this.invaderDir < 0) {
          moveDown = true;
        }
      });

      if (moveDown) {
        this.invaderDir *= -1;
        activeEnemies.forEach((e) => {
          e.y += 18;
          // Game Over if invaders breach bottom line
          if (e.y >= 500) {
            this.triggerGameOver();
          }
        });
      }

      // Enemy Firing Logic
      const { interval, bulletSpeed, shotCount } = getEnemyFireConfig(this.currentWave);
      if (time - this.lastEnemyFireTime > interval) {
        this.lastEnemyFireTime = time;
        const shooters = activeEnemies.filter(
          (e) => e.kind !== 'enemy_fast' && e.kind !== 'enemy_fan',
        );
        Phaser.Utils.Array.Shuffle(shooters)
          .slice(0, shotCount)
          .forEach((shooter) => {
            this.spawnEnemyBullet(shooter.x, shooter.y + 15, 'enemy_bullet', 0, bulletSpeed);
          });
      }
      this.updateSpecialEnemies(activeEnemies, delta);
    } else {
      // Wave Cleared!
      this.currentWave += 1;
      this.spawnWave(this.currentWave);
      this.updateHUD();
    }
  }

  handleBulletHitEnemy(bullet, enemy) {
    if (!bullet.active || !enemy.active) return;
    bullet.destroy();

    enemy.hp -= 1;
    if (enemy.hp > 0) {
      const damage = getToughHp(this.currentWave) - enemy.hp;
      enemy.setTexture(`enemy_tough_${damage}`).setTintFill(0xffffff);
      this.time.delayedCall(TOUGH_FLASH_MS, () => {
        if (enemy.active) enemy.clearTint();
      });
      playSE('hit');
      return;
    }

    // Create Explosion Particles
    for (let i = 0; i < 8; i++) {
      const spark = this.add.image(
        enemy.x + (Math.random() * 20 - 10),
        enemy.y + (Math.random() * 20 - 10),
        'fx_spark',
      );
      spark.setAlpha(0.9);
      this.tweens.add({
        targets: spark,
        x: spark.x + (Math.random() * 40 - 20),
        y: spark.y + (Math.random() * 40 - 20),
        alpha: 0,
        scale: 0.2,
        duration: 300,
        onComplete: () => spark.destroy(),
      });
    }

    this.score += enemy.points || 50;
    enemy.destroy();
    playSE('hit');

    // 5% Chance to drop item from regular invader
    if (Math.random() < 0.05) {
      this.spawnItemDrop(enemy.x, enemy.y);
    }

    this.updateHUD();
  }

  handleBulletHitUfo(bullet, ufo) {
    if (!bullet.active || !ufo.active) return;
    bullet.destroy();

    // Sparks
    for (let i = 0; i < 12; i++) {
      const spark = this.add.image(
        ufo.x + (Math.random() * 30 - 15),
        ufo.y + (Math.random() * 20 - 10),
        'fx_spark',
      );
      spark.setAlpha(1);
      this.tweens.add({
        targets: spark,
        x: spark.x + (Math.random() * 60 - 30),
        y: spark.y + (Math.random() * 60 - 30),
        alpha: 0,
        scale: 0.1,
        duration: 400,
        onComplete: () => spark.destroy(),
      });
    }

    this.score += ENEMY_SCORES.saucer_ufo;
    ufo.destroy();
    playSE('explosion');

    // 100% Chance to drop item from rare UFO!
    this.spawnItemDrop(ufo.x, ufo.y);
    this.updateHUD();
  }

  spawnItemDrop(x, y) {
    const isHeal = Math.random() < 0.4;
    const itemKey = isHeal ? 'item_heal' : 'item_power';
    const item = this.items.create(x, y, itemKey);
    item.body.setAllowGravity(false);
    item.body.setVelocityY(110);
    item.itemType = isHeal ? 'heal' : 'power';

    // Item floating animation
    this.tweens.add({
      targets: item,
      scaleX: 1.15,
      scaleY: 1.15,
      duration: 350,
      yoyo: true,
      repeat: -1,
    });
  }

  handlePlayerCollectItem(player, item) {
    if (!item.active || this.isGameOver) return;

    // Item collect sparkle effect
    for (let i = 0; i < 10; i++) {
      const spark = this.add.image(item.x, item.y, 'fx_spark');
      this.tweens.add({
        targets: spark,
        x: item.x + (Math.random() * 50 - 25),
        y: item.y + (Math.random() * 50 - 25),
        alpha: 0,
        scale: 0.1,
        duration: 350,
        onComplete: () => spark.destroy(),
      });
    }

    if (item.itemType === 'heal') {
      this.lives = Math.min(LIVES.max, this.lives + 1);
      playSE('powerup');
    } else if (item.itemType === 'power') {
      this.has3WayShot = true;
      playSE('powerup');
    }

    item.destroy();
    this.updateHUD();
  }

  handlePlayerHitByBullet(player, bullet) {
    if (this.isInvulnerable || this.isGameOver) return;
    bullet.destroy();
    this.takeDamage();
  }

  handlePlayerHitByEnemy() {
    if (this.isInvulnerable || this.isGameOver) return;
    this.takeDamage();
  }

  takeDamage() {
    this.lives -= 1;
    this.updateHUD();
    playSE('damage');
    this.cameras.main.flash(200, 255, 0, 0);

    if (this.lives <= 0) {
      this.triggerGameOver();
    } else {
      // Temporary Invulnerability Flash
      this.isInvulnerable = true;
      this.tweens.add({
        targets: this.player,
        alpha: 0.3,
        duration: 100,
        yoyo: true,
        repeat: 8,
        onComplete: () => {
          this.player.setAlpha(1);
          this.isInvulnerable = false;
        },
      });
    }
  }

  triggerGameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.physics.pause();
    stopBGM();

    const isNewHigh = saveHighScore(this.score);
    playSE('explosion');

    const resultScreen = document.getElementById('result-screen');
    const finalScore = document.getElementById('final-score');
    const finalHighScore = document.getElementById('final-high-score');
    const newRecordTag = document.getElementById('new-record-tag');

    if (finalScore) finalScore.textContent = this.score;
    if (finalHighScore) finalHighScore.textContent = highScore;
    if (newRecordTag) newRecordTag.style.display = isNewHigh ? 'block' : 'none';
    if (resultScreen) resultScreen.style.display = 'flex';
  }

  updateHUD() {
    const scoreDisplay = document.getElementById('score-display');
    const highScoreDisplay = document.getElementById('high-score-display');
    const waveDisplay = document.getElementById('wave-display');
    const livesDisplay = document.getElementById('lives-display');

    if (scoreDisplay) scoreDisplay.textContent = this.score;
    if (highScoreDisplay) highScoreDisplay.textContent = highScore;
    if (waveDisplay) waveDisplay.textContent = this.currentWave;
    if (livesDisplay) {
      livesDisplay.textContent = '❤️'.repeat(Math.max(0, this.lives));
    }
  }
}

  const config = {
    type: window.Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    physics: { default: 'arcade', arcade: { debug: false } },
    scene: [BootScene, MainScene],
  };

  if (window.stgGameInstance) {
    window.stgGameInstance.destroy(true);
  }
  window.stgGameInstance = new window.Phaser.Game(config);
const game = window.stgGameInstance;

// Load High Score
loadHighScore();

// Global Navigation
let currentScreen = 'start';
function updateGlobalBackButton() {
  const backBtn = document.getElementById('global-back-btn');
  if (backBtn) {
    backBtn.style.display = currentScreen === 'start' ? 'none' : 'flex';
  }
}
updateGlobalBackButton();

const startScreen = document.getElementById('start-screen');
const resultScreen = document.getElementById('result-screen');

// Global Back Button Click
const globalBackBtn = document.getElementById('global-back-btn');
if (globalBackBtn) {
  globalBackBtn.addEventListener('click', () => {
    playSE('cancel');
    if (currentScreen === 'game') {
      stopBGM();
      if (resultScreen) resultScreen.style.display = 'none';
      if (startScreen) startScreen.style.display = 'flex';
      currentScreen = 'start';
      updateGlobalBackButton();
      if (game) {
        game.scene.stop('MainScene');
        game.scene.start('BootScene');
      }
    }
  });
}

// Start Game
const startBtn = document.getElementById('start-btn');
if (startBtn) {
  startBtn.addEventListener('click', () => {
    playSE('confirm');
    if (startScreen) startScreen.style.display = 'none';
    if (resultScreen) resultScreen.style.display = 'none';
    currentScreen = 'game';
    updateGlobalBackButton();
    playBGM(bgmMain);

    game.scene.stop('BootScene');
    game.scene.start('MainScene');
  });
}

// Retry Game
const btnRetry = document.getElementById('btn-retry');
if (btnRetry) {
  btnRetry.addEventListener('click', () => {
    playSE('confirm');
    if (resultScreen) resultScreen.style.display = 'none';
    currentScreen = 'game';
    updateGlobalBackButton();
    playBGM(bgmMain);

    game.scene.stop('BootScene');
    game.scene.start('MainScene');
  });
}

// Title Button
const btnToStart = document.getElementById('btn-to-start');
if (btnToStart) {
  btnToStart.addEventListener('click', () => {
    playSE('confirm');
    if (resultScreen) resultScreen.style.display = 'none';
    if (startScreen) startScreen.style.display = 'flex';
    currentScreen = 'start';
    updateGlobalBackButton();
    stopBGM();

    game.scene.stop('MainScene');
    game.scene.start('BootScene');
  });
}

// Config Modal Handlers (Pause & Resume Game Scene)
const configBtns = [
  document.getElementById('config-btn'),
  document.getElementById('start-config-btn'),
];
configBtns.forEach((btn) => {
  if (btn) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      document.getElementById('config-modal')?.classList.add('active');
      document.getElementById('modal-overlay')?.classList.add('active');
      if (typeof game !== 'undefined') {
        const scene = game.scene.getScene('MainScene');
        if (scene && scene.scene.isActive()) scene.scene.pause();
      }
    });
  }
});

const closeCfgBtn = document.getElementById('close-config-btn-x');
if (closeCfgBtn) {
  closeCfgBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('cursor');
    document.getElementById('config-modal')?.classList.remove('active');
    document.getElementById('modal-overlay')?.classList.remove('active');
    if (typeof game !== 'undefined') {
      const scene = game.scene.getScene('MainScene');
      if (scene && scene.scene.isPaused()) scene.scene.resume();
    }
  });
}

let currentStgAchieveTab = 'all';

function openStgAchieveDetail(item) {
  const modal = document.getElementById('achieve-detail-modal');
  const badge = document.getElementById('achieve-detail-badge');
  const title = document.getElementById('achieve-detail-title');
  const cond = document.getElementById('achieve-detail-cond');
  const desc = document.getElementById('achieve-detail-desc');
  if (!modal) return;

  const unlocked = item.isUnlocked(highScore);

  if (badge) {
    badge.textContent = unlocked ? '達成済み' : '未達成';
    badge.className = `achieve-detail-badge ${unlocked ? 'unlocked' : 'locked'}`;
  }
  if (title) title.textContent = unlocked ? item.title : '？？？';
  if (cond) cond.textContent = item.cond;
  if (desc) desc.textContent = unlocked ? item.desc : '？？？';

  playSE('confirm');
  modal.style.display = 'flex';
}

function renderStgAchievements() {
  const cardGrid = document.getElementById('achievements-card-grid');
  const summaryBox = document.getElementById('achievements-summary-box');
  if (!cardGrid) return;

  const totalCount = STG_ACHIEVEMENTS.length;
  const unlockedCount = STG_ACHIEVEMENTS.filter(a => a.isUnlocked(highScore)).length;

  if (summaryBox) {
    summaryBox.innerHTML = `達成度: <strong>${unlockedCount} / ${totalCount}</strong> (${Math.round((unlockedCount / totalCount) * 100)}%) | 最高ハイスコア: <strong>${highScore} PTS</strong>`;
  }

  const filtered = STG_ACHIEVEMENTS.filter(a => currentStgAchieveTab === 'all' || a.cat === currentStgAchieveTab);

  cardGrid.innerHTML = filtered.map(a => {
    const unlocked = a.isUnlocked(highScore);
    return `
      <div class="achieve-card ${unlocked ? 'unlocked' : 'locked'}" data-id="${a.id}">
        <div class="achieve-card-badge">${unlocked ? '達成済み' : '未達成'}</div>
        <div class="achieve-card-title">${unlocked ? a.title : '？？？'}</div>
      </div>
    `;
  }).join('');

  cardGrid.querySelectorAll('.achieve-card').forEach(cardEl => {
    cardEl.addEventListener('click', () => {
      const id = cardEl.dataset.id;
      const targetItem = STG_ACHIEVEMENTS.find(item => item.id === id);
      if (targetItem) openStgAchieveDetail(targetItem);
    });
  });
}

setupAchievementsUI({
  tabBarId: 'stg-achieve-tab-bar',
  playSE,
  onOpen: () => {
    playBGM(bgmAchieve);
    renderStgAchievements();
  },
  onTabChange: (tab) => {
    currentStgAchieveTab = tab;
    renderStgAchievements();
  },
  onClose: stopBGM,
  clearSaveData: () => localStorage.removeItem(STORAGE_KEY),
});

} // end __initGame

if (typeof window !== 'undefined' && typeof window.Phaser !== 'undefined') {
  __initGame();
}
