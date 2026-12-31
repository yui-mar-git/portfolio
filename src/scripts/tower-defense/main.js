/**
 * ==========================================
 * タワーディフェンス・横スクロール・基礎ロジック
 * ==========================================
 */

import { TD_ACHIEVEMENTS } from '../../data/tower-defense/achievements';
import { bindModalButton, closeModal, openModal } from '../common/game-modals.js';
import { DEFAULT_BGM_GAIN, DEFAULT_SE_GAIN } from '../common/volume.js';
import { calculateUnitStats } from '../../data/tower-defense/units';
import { STAGE_CONFIGS, STAGE_ENEMY_BUFF } from '../../data/tower-defense/stages';
import { CLOUD_KEYS, SCENERY_COLORS, SCENERY_IMAGES } from '../../data/common/scenery';
import imgBaseTower from '../../assets/games/tower-defense/images/base-tower.svg?url&no-inline';
import imgFenceStakes from '../../assets/games/tower-defense/images/fence-stakes.svg?url&no-inline';
import imgMagicCircle from '../../assets/games/tower-defense/images/magic-circle.svg?url&no-inline';

const STORAGE_KEY = 'td_save_data';
let saveData = {
  gold: 0,
  clearedStage: 0,
  levels: { sword: 1, shield: 1, mage: 1, butouka: 1, base: 1 },
};

function loadSaveData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      saveData = { ...saveData, ...JSON.parse(saved) };
    } catch {
      // 壊れたセーブデータは無視して初期値を使う
    }
  }
  if (!saveData.levels) saveData.levels = { sword: 1, shield: 1, mage: 1, butouka: 1, base: 1 };
  const legacyBase = saveData.levels.base || 1;
  ['sword', 'shield', 'mage', 'butouka'].forEach((type) => {
    if (!saveData.levels[type]) saveData.levels[type] = 1;
  });
  ['baseHp', 'baseStats', 'baseCost', 'baseGold'].forEach((type) => {
    if (!saveData.levels[type]) saveData.levels[type] = legacyBase;
  });
  updateMapUI();
  updateUpgradeUI();
  updateDeckUI();
}

function saveGame() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  updateMapUI();
  updateUpgradeUI();
  updateDeckUI();
}

function getUnitData(type) {
  return calculateUnitStats(type, saveData.levels);
}

let コスト = 0;
const コストDisplay = document.getElementById('コスト-display');
const waveDisplay = document.getElementById('wave-display');
const goldDisplay = document.getElementById('gold-display');
const btnSpawnSword = document.getElementById('btn-spawn-sword');
const btnSpawnShield = document.getElementById('btn-spawn-shield');
const btnSpawnMage = document.getElementById('btn-spawn-mage');
const btnSpawnButouka = document.getElementById('btn-spawn-butouka');

function updateDeckUI() {
  ['sword', 'shield', 'mage', 'butouka'].forEach((type) => {
    const data = getUnitData(type);
    const hpEl = document.getElementById(`stat-${type}-hp`);
    const atkEl = document.getElementById(`stat-${type}-atk`);
    if (hpEl) hpEl.textContent = data.hp;
    if (atkEl) atkEl.textContent = data.attack;
  });
  if (goldDisplay) goldDisplay.textContent = saveData.gold;

  const btnSword = document.getElementById('btn-spawn-sword');
  const btnButouka = document.getElementById('btn-spawn-butouka');
  if (btnButouka) btnButouka.style.display = saveData.clearedStage >= 1 ? '' : 'none';
  if (btnSword) btnSword.style.display = saveData.clearedStage >= 2 ? '' : 'none';
}

function updateMapUI() {
  const btnRetire = document.getElementById('btn-retire');
  if (btnRetire) btnRetire.style.display = 'none';
  const mapGold = document.getElementById('map-gold');
  if (mapGold) mapGold.textContent = saveData.gold;

  const btnStage1 = document.getElementById('btn-stage1');
  const btnStage2 = document.getElementById('btn-stage2');
  const btnStage3 = document.getElementById('btn-stage3');

  if (btnStage1) {
    btnStage1.className = saveData.clearedStage >= 1 ? 'btn btn-primary' : 'btn btn-stage';
  }

  if (btnStage2) {
    const isUnlocked = saveData.clearedStage >= 1;
    const isCleared = saveData.clearedStage >= 2;
    if (isCleared) btnStage2.className = 'btn btn-primary';
    else if (isUnlocked) btnStage2.className = 'btn btn-stage';
    else btnStage2.className = 'btn btn-stage locked';
    btnStage2.disabled = !isUnlocked;
  }

  if (btnStage3) {
    const isUnlocked = saveData.clearedStage >= 2;
    const isCleared = saveData.clearedStage >= 3;
    if (isCleared) btnStage3.className = 'btn btn-primary';
    else if (isUnlocked) btnStage3.className = 'btn btn-stage';
    else btnStage3.className = 'btn btn-stage locked';
    btnStage3.disabled = !isUnlocked;
  }
}

function updateUpgradeUI() {
  const upgGold = document.getElementById('upgrade-gold-display');
  if (upgGold) upgGold.textContent = saveData.gold;

  ['sword', 'shield', 'mage', 'butouka'].forEach((type) => {
    const lv = saveData.levels[type];
    const cost = lv * 100;
    const data = getUnitData(type);

    const lvEl = document.getElementById(`lv-${type}`);
    const costEl = document.getElementById(`cost-${type}`);
    const hpEl = document.getElementById(`upg-hp-${type}`);
    const atkEl = document.getElementById(`upg-atk-${type}`);
    const spdEl = document.getElementById(`upg-spd-${type}`);
    const btnUpg = document.getElementById(`btn-upg-${type}`);

    if (lvEl) lvEl.textContent = lv;
    if (costEl) costEl.textContent = cost;
    if (hpEl) hpEl.textContent = data.hp;
    if (atkEl) atkEl.textContent = data.attack;
    if (spdEl) spdEl.textContent = data.speed;
    if (btnUpg) {
      btnUpg.disabled = saveData.gold < cost;
      btnUpg.onclick = () => {
        if (saveData.gold >= cost) {
          saveData.gold -= cost;
          saveData.levels[type]++;
          playSE('confirm');
          saveGame();
        }
      };
    }
  });

  // Base Upgrade
  ['baseHp', 'baseStats', 'baseCost', 'baseGold'].forEach((type) => {
    const baseLv = saveData.levels[type] || 1;
    const baseCost = Math.floor(500 * Math.pow(1.05, baseLv - 1));
    const kebab = type.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
    const upgLv = document.getElementById(`upg-lv-${kebab}`);
    const upgCost = document.getElementById(`cost-${kebab}`);
    const btnUpg = document.getElementById(`btn-upg-${kebab}`);

    if (upgLv) upgLv.textContent = baseLv;
    if (upgCost) upgCost.textContent = baseCost;
    if (btnUpg) {
      btnUpg.disabled = saveData.gold < baseCost;
      btnUpg.onclick = () => {
        if (saveData.gold >= baseCost) {
          saveData.gold -= baseCost;
          saveData.levels[type]++;
          playSE('confirm');
          saveGame();
          updateUpgradeUI();
        }
      };
    }
  });

  const upgButouka = document.getElementById('upg-container-butouka');
  const upgSword = document.getElementById('upg-container-sword');
  if (upgButouka) upgButouka.style.display = saveData.clearedStage >= 1 ? '' : 'none';
  if (upgSword) upgSword.style.display = saveData.clearedStage >= 2 ? '' : 'none';
}

// Audio setup
let configBgmVolume = DEFAULT_BGM_GAIN;
let configSeVolume = DEFAULT_SE_GAIN;
let currentBgmAudio = null;
let currentJingleAudio = null;

import seCursor from '../../assets/games/tower-defense/audio/se/カーソル移動7.mp3';
import seConfirm from '../../assets/games/tower-defense/audio/se/決定ボタンを押す2.mp3';
import seCancel from '../../assets/games/tower-defense/audio/se/キャンセル1.mp3';
import seInvalid from '../../assets/games/tower-defense/audio/se/ビープ音4.mp3';
import seStrike from '../../assets/games/tower-defense/audio/se/剣で斬る2.mp3';
import seSmite from '../../assets/games/tower-defense/audio/se/打撃6.mp3';
import sePunch from '../../assets/games/tower-defense/audio/se/小パンチ.mp3';
import seMagic from '../../assets/games/tower-defense/audio/se/風魔法1.mp3';
import seEnergyBall from '../../assets/games/tower-defense/audio/se/気弾1.mp3';
import seVictory from '../../assets/games/tower-defense/audio/se/maou_game_jingle01.mp3';
import seDefeat from '../../assets/games/tower-defense/audio/se/maou_game_jingle08.mp3';
import seWaveNext from '../../assets/games/tower-defense/audio/se/決定ボタンを押す33.mp3';
import seHeal from '../../assets/games/tower-defense/audio/se/回復魔法1.mp3';

import bgmWave1 from '../../assets/games/tower-defense/audio/bgm/maou_game_field05.mp3';
import bgmWave2 from '../../assets/games/tower-defense/audio/bgm/maou_game_field11.mp3';
import bgmWave3 from '../../assets/games/tower-defense/audio/bgm/maou_game_boss02.mp3';
import bgmAchieve from '../../assets/games/tower-defense/audio/bgm/maou_game_town16.mp3';

const SE_DB = {
  cursor: seCursor,
  confirm: seConfirm,
  cancel: seCancel,
  invalid: seInvalid,
  strike: seStrike,
  smite: seSmite,
  punch: sePunch,
  magic: seMagic,
  energyball: seEnergyBall,
  victory: seVictory,
  defeat: seDefeat,
  wave_next: seWaveNext,
  heal: seHeal,
};

const BGM_DB = {
  wave1: bgmWave1,
  wave2: bgmWave2,
  wave3: bgmWave3,
  achieve: bgmAchieve,
};

function playSE(key) {
  if (!SE_DB[key]) return;
  const audio = new Audio(SE_DB[key]);
  audio.volume = configSeVolume;
  if (key === 'victory' || key === 'defeat') {
    if (currentJingleAudio) {
      currentJingleAudio.pause();
      currentJingleAudio.currentTime = 0;
    }
    currentJingleAudio = audio;
  }
  audio.play().catch((e) => console.log('SE play failed:', e));
  return audio;
}

function playBGM(bgmId) {
  if (currentBgmAudio) currentBgmAudio.pause();
  if (!bgmId || !BGM_DB[bgmId]) return;
  currentBgmAudio = new Audio(BGM_DB[bgmId]);
  currentBgmAudio.volume = configBgmVolume;
  currentBgmAudio.loop = true;
  currentBgmAudio.play().catch((e) => console.log('BGM Play blocked:', e));
}

function stopBGM() {
  if (currentBgmAudio) currentBgmAudio.pause();
}

window.playSE = playSE;
window.setSEVolume = function (vol) {
  configSeVolume = vol;
};
window.setBGMVolume = function (vol) {
  configBgmVolume = vol;
  if (currentBgmAudio) currentBgmAudio.volume = vol;
};

let activeStage = 1;

/** ユニットの足元と、空と地面の境目の高さ */
const BASE_GROUND_Y = 380;
const HORIZON_Y = 330;
/** 塔の左端。左の4分の1を画面の外に出し、門の中心をユニットの出てくる位置に合わせる */
const BASE_TOWER_X = -50;
/** 攻撃の演出の重なり順。味方と敵（20）より手前に出す */
const ATTACK_EFFECT_DEPTH = 21;
/** 魔法使いの玉の速さ（1秒に進む長さ）。2倍速でも、当たるまでの軌道を目で追える速さにする */
const MAGIC_ORB_SPEED = 360;
/** 味方が止まる位置。戦士たちは柵の手前、魔法使いは玉が敵の領域に届く後ろ */
const STOP_X = { front: 555, mage: 425 };

/** 敵の領域の左の境目。奥（上）から手前（下）へ斜めに下りる */
const ENEMY_AREA = { topX: 570, bottomX: 730, topY: HORIZON_Y, bottomY: 600 };
const ENEMY_AREA_ALPHA = 0.22;
const enemyAreaEdgeX = (y) =>
  ENEMY_AREA.topX +
  ((ENEMY_AREA.bottomX - ENEMY_AREA.topX) * (y - ENEMY_AREA.topY)) /
    (ENEMY_AREA.bottomY - ENEMY_AREA.topY);

/** 境目に並べる柵。敵の通る高さ（BASE_GROUND_Y）を広く空け、奥を小さく手前を大きくする。手前は倍速ボタンの下から並べる */
const FENCE_STAKES = [
  { y: 350, scale: 0.6 },
  { y: 482, scale: 0.85 },
  { y: 548, scale: 1.15 },
];
/** 柵の絵の下端で横木が通る位置（左端が0、右端が1）。境目の線に横木を重ねるのに使う */
const FENCE_BEAM_X = 0.842;
/** 味方と敵（20）に対する、奥の柵と手前の柵の重なり順 */
const FENCE_DEPTH = { back: 4, front: 22 };
/** 魔法陣が出きるまでの時間（ミリ秒） */
const MAGIC_CIRCLE_FADE = 250;
/** 魔法使いの絵の中での足元の位置（左上が0、右下が1）。杖を持つ分、体が絵の中央より右にある */
const MAGE_FEET = { x: 0.576, y: 0.96 };

/** ステージごとの時間帯（昼・夕・夜） */
const STAGE_SCENES = {
  1: {
    skyColor: '#8fc3d9',
    groundColor: 0x5c9660,
    towerTint: 0xffffff,
    colors: SCENERY_COLORS.day,
    light: { key: 'sunHigh', x: 610, y: 125 },
  },
  2: {
    skyColor: '#d9946f',
    groundColor: 0x80694a,
    towerTint: 0xffe2cc,
    colors: SCENERY_COLORS.evening,
    light: { key: 'sunSetting', x: 440, y: 262 },
  },
  3: {
    skyColor: '#2f3b66',
    groundColor: 0x3c5048,
    towerTint: 0xb4bfe0,
    colors: SCENERY_COLORS.night,
    light: { key: 'moon', x: 610, y: 130 },
    hasStars: true,
  },
};

const CLOUD_COUNT = 5;
/** 雲の高さの範囲と、1秒に進む距離の範囲 */
const CLOUD_Y = [80, 190];
const CLOUD_SPEED = [6, 20];

import imgUnitSword from '../../assets/games/tower-defense/images/unit/figure_rpg_character_yuusya.png';
import imgUnitShield from '../../assets/games/tower-defense/images/unit/figure_rpg_character_kenshi.png';
import imgUnitMage from '../../assets/games/tower-defense/images/unit/figure_rpg_character_mahoutsukai.png';
import imgUnitButouka from '../../assets/games/tower-defense/images/unit/figure_rpg_character_butouka.png';
import imgEnemySlime from '../../assets/games/tower-defense/images/enemy/fantasy_game_character_slime.png';
import imgEnemyGoblin from '../../assets/games/tower-defense/images/enemy/fantasy_goblin.png';
import imgEnemyOgre from '../../assets/games/tower-defense/images/enemy/fantasy_ogre.png';
import imgEnemyOrc from '../../assets/games/tower-defense/images/enemy/fantasy_orc.png';

// Phaser依存コード全体を関数化し、Phaserロード済みの場合のみ実行する
function __initGame() {

class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }
  create() {
    // マップ画面など、ゲーム外の時はこの空のシーンを回しておく
    this.cameras.main.setBackgroundColor('#1a1a2e');
  }
}

const COOLDOWN_RING_RADIUS = 9;
const COOLDOWN_RING_MARGIN = 6;

class MainScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainScene' });
  }

  preload() {
    this.load.image('unit_sword', imgUnitSword.src);
    this.load.image('unit_shield', imgUnitShield.src);
    this.load.image('unit_mage', imgUnitMage.src);
    this.load.image('unit_butouka', imgUnitButouka.src);

    this.load.image('enemy_slime', imgEnemySlime.src);
    this.load.image('enemy_goblin', imgEnemyGoblin.src);
    this.load.image('enemy_ogre', imgEnemyOgre.src);
    this.load.image('enemy_orc', imgEnemyOrc.src);

    this.load.svg('base_tower', imgBaseTower);
    this.load.svg('fence_stakes', imgFenceStakes);
    this.load.svg('magic_circle', imgMagicCircle);
    Object.entries(SCENERY_IMAGES).forEach(([key, url]) => this.load.svg(key, url));
  }

  create() {
    const { skyColor, groundColor } = STAGE_SCENES[activeStage];
    this.cameras.main.setBackgroundColor(skyColor);

    // Y shifted up by 50px (515 -> 465). Height increased so the ground still hits the bottom edge (600+).
    const ground = this.add.rectangle(400, 465, 800, 270, groundColor);
    ground.setDepth(1);

    this.createScenery();

    const baseTower = this.add.image(BASE_TOWER_X, BASE_GROUND_Y, 'base_tower');
    baseTower.setOrigin(0, 1);
    baseTower.setTint(STAGE_SCENES[activeStage].towerTint);
    baseTower.setDepth(3);

    // Generate projectile texture if not exists
    if (!this.textures.exists('magic_orb')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x88ccff, 1);
      g.fillCircle(10, 10, 10);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(10, 10, 5);
      g.generateTexture('magic_orb', 20, 20);

      const gSlashD = this.make.graphics({ x: 0, y: 0, add: false });
      gSlashD.lineStyle(4, 0xffffff, 1);
      gSlashD.beginPath();
      gSlashD.moveTo(0, 0);
      gSlashD.lineTo(30, 30);
      gSlashD.strokePath();
      gSlashD.generateTexture('fx_slash', 30, 30);

      const gBurst = this.make.graphics({ x: 0, y: 0, add: false });
      gBurst.fillStyle(0xffaa00, 1);
      gBurst.fillCircle(10, 10, 10);
      gBurst.fillStyle(0xffffff, 0.9);
      gBurst.fillCircle(10, 10, 5);
      gBurst.generateTexture('fx_burst', 20, 20);

      const gSlashL = this.make.graphics({ x: 0, y: 0, add: false });
      gSlashL.lineStyle(8, 0x00ffff, 1);
      gSlashL.beginPath();
      gSlashL.moveTo(0, 10);
      gSlashL.lineTo(100, 10);
      gSlashL.strokePath();
      gSlashL.generateTexture('fx_slash_long', 100, 20);
    }

    this.allies = this.physics.add.group();
    this.enemies = this.physics.add.group();
    this.projectiles = this.physics.add.group();

    this.physics.add.overlap(this.projectiles, this.enemies, this.handleProjectileHit, null, this);

    const baseCostLv = saveData.levels?.baseCost || 1;
    const costBuff = 1 + (baseCostLv - 1) * 0.05;
    const baseHpLv = saveData.levels?.baseHp || 1;

    this.currentWave = 1;
    this.maxWaves = STAGE_CONFIGS[activeStage].waves.length;
    this.enemiesSpawned = 0;
    this.enemiesToSpawn = 10;
    コスト = Math.floor(100 * costBuff);
    this.isGameOver = false;
    this.isFogClearing = false;
    this.battleTime = 0;

    this.maxBaseHp = 3 + (baseHpLv - 1);
    this.currentBaseHp = this.maxBaseHp;
    this.maxUnits = 10 + (saveData.clearedStage || 0) * 2;

    this.meterGraphics = this.add.graphics();
    this.meterGraphics.setDepth(100);

    this.fogGraphics = this.add.graphics();
    this.fogGraphics.setDepth(2);
    this.drawEnemyFog(ENEMY_AREA_ALPHA);
    this.createFence();

    const btnSpeed = document.getElementById('btn-speed-toggle');
    if (btnSpeed) {
      btnSpeed.style.display = 'inline-flex';
      btnSpeed.onclick = () => {
        if (this.isFogClearing || this.isGameOver) return;
        if (this.gameSpeedMultiplier === 1) {
          this.setGameSpeed(2);
        } else if (this.gameSpeedMultiplier === 2) {
          this.setGameSpeed(4);
        } else {
          this.setGameSpeed(1);
        }
        playSE('cursor');
      };
    }
    this.setGameSpeed(1);

    this.time.addEvent({
      delay: 1000,
      callback: () => {
        if (this.isGameOver) return;
        コスト += Math.floor(10 * costBuff);
        this.updateUI();
      },
      loop: true,
    });

    this.spawnTimer = this.time.addEvent({
      delay: 3000,
      callback: this.spawnEnemy,
      callbackScope: this,
      loop: true,
    });

    const spawnAlly = (type) => {
      if (this.isGameOver) return;
      const unit = getUnitData(type);
      const currentCost = this.getCurrentUnitCost(type);
      if (コスト >= currentCost) {
        コスト -= currentCost;
        this.createAlly(unit);
        playSE('confirm');
        this.updateUI();
      } else {
        playSE('invalid');
      }
    };

    if (btnSpawnSword) btnSpawnSword.onclick = () => spawnAlly('sword');
    if (btnSpawnShield) btnSpawnShield.onclick = () => spawnAlly('shield');
    if (btnSpawnMage) btnSpawnMage.onclick = () => spawnAlly('mage');
    if (btnSpawnButouka) btnSpawnButouka.onclick = () => spawnAlly('butouka');

    this.updateUI();
    this.startWave(1, false);
    this.scene.pause();
  }

  startWave(wave, showCutin = true) {
    this.currentWave = wave;
    this.enemiesSpawned = 0;
    this.isWaveTransitioning = false;

    let bgm = 'wave1';
    if (activeStage === 2) {
      bgm = wave === 1 ? 'wave1' : 'wave2';
    } else if (activeStage === 3) {
      bgm = wave === 1 ? 'wave1' : wave === 2 ? 'wave2' : 'wave3';
    }

    const { enemyCount, spawnDelay } = STAGE_CONFIGS[activeStage].waves[wave - 1];
    this.enemiesToSpawn = enemyCount;
    this.spawnTimer.delay = spawnDelay;

    if (waveDisplay) waveDisplay.textContent = `${this.currentWave} / ${this.maxWaves}`;

    if (showCutin) {
      playSE('wave_next');
      this.scene.pause();
      const cutinContainer = document.getElementById('wave-cutin');
      const cutinText = document.getElementById('wave-cutin-text');
      if (cutinContainer && cutinText) {
        cutinContainer.classList.remove('slide-out');
        cutinContainer.style.display = 'flex';
        void cutinContainer.offsetWidth; // Force reflow
        cutinContainer.classList.add('active');
        cutinText.textContent = `WAVE ${wave}`;
        this.nextBgm = bgm;
      } else {
        playBGM(bgm);
        this.scene.resume();
      }
    }
  }

  /** 奥から順に、星・太陽や月・雲・山・丘・木を重ねる。どれも地面（重なり順 1）より奥に置く */
  createScenery() {
    const { colors, light, hasStars } = STAGE_SCENES[activeStage];

    if (hasStars) this.add.image(0, 60, 'stars').setOrigin(0, 0).setDepth(0.1);
    this.add.image(light.x, light.y, light.key).setDepth(0.2);

    this.clouds = Array.from({ length: CLOUD_COUNT }, () => {
      const cloud = this.add.image(0, 0, CLOUD_KEYS[0]).setOrigin(0, 0.5).setDepth(0.3);
      cloud.setTint(colors.cloud);
      this.resetCloud(cloud, Phaser.Math.Between(0, this.scale.width));
      return cloud;
    });

    [
      ['mountains', colors.mountains],
      ['hills', colors.hills],
      ['trees', colors.trees],
    ].forEach(([key, tint], index) => {
      this.add
        .image(0, HORIZON_Y + 1, key)
        .setOrigin(0, 1)
        .setTint(tint)
        .setDepth(0.4 + index / 10);
    });
  }

  createFence() {
    this.fence = FENCE_STAKES.map(({ y, scale }) => {
      const depth = y < BASE_GROUND_Y ? FENCE_DEPTH.back : FENCE_DEPTH.front;
      const addStakes = () =>
        this.add
          .image(enemyAreaEdgeX(y), y, 'fence_stakes')
          .setOrigin(FENCE_BEAM_X, 1)
          .setScale(scale)
          .setDepth(depth + y / 1000);
      const stakes = addStakes().setTint(STAGE_SCENES[activeStage].towerTint);
      // 色は少しずつ白くできないため、白く塗った同じ絵を重ねて濃くしていく
      const glow = addStakes().setTintFill(0xffffff).setAlpha(0);
      return { stakes, glow };
    });
  }

  resetCloud(cloud, x) {
    cloud.setTexture(Phaser.Utils.Array.GetRandom(CLOUD_KEYS));
    cloud.setScale(Phaser.Math.FloatBetween(0.6, 1.1));
    cloud.setAlpha(Phaser.Math.FloatBetween(0.55, 0.85));
    cloud.setPosition(x, Phaser.Math.Between(...CLOUD_Y));
    cloud.speed = Phaser.Math.Between(...CLOUD_SPEED);
  }

  /** 雲を右から左へ流し、左に出たら形と速さを変えて右から出し直す */
  updateClouds(delta) {
    this.clouds.forEach((cloud) => {
      cloud.x -= (cloud.speed * delta) / 1000;
      if (cloud.x + cloud.displayWidth < 0) {
        this.resetCloud(cloud, this.scale.width + Phaser.Math.Between(0, 120));
      }
    });
  }

  update(time, delta) {
    this.updateClouds(delta);
    if (this.isGameOver) return;

    // update の time は早送りしても進み方が変わらないため、攻撃の間隔は早送りの分も進めた時間で測る
    this.battleTime += delta * this.gameSpeedMultiplier;

    this.allies.getChildren().forEach((ally) => {
      let targets = [];
      let minDistance = Infinity;
      let targetEnemy = null;

      this.enemies.getChildren().forEach((enemy) => {
        if (!enemy.active) return;
        const dist = enemy.x - ally.x;
        if (dist > 0 && dist <= ally.unitData.range) {
          targets.push(enemy);
          if (dist < minDistance) {
            minDistance = dist;
            targetEnemy = enemy;
          }
        }
      });

      if (targetEnemy) {
        if (ally.state !== 'attack') {
          ally.state = 'attack';
          ally.lastAttackTime = this.battleTime; // 敵を捉えた瞬間に0%からリングチャージ開始
        }
        ally.body.setVelocityX(0);
        if (ally.unitData.texture === 'unit_sword') {
          this.performAttack(ally, targets, this.battleTime, 'ally');
        } else {
          this.performAttack(ally, targetEnemy, this.battleTime, 'ally');
        }
      } else {
        ally.lastAttackTime = null; // 射程外離脱でチャージリセット
        const stopX = ally.unitData.texture === 'unit_mage' ? STOP_X.mage : STOP_X.front;
        if (ally.x >= stopX) {
          ally.state = 'idle';
          ally.body.setVelocityX(0);
        } else {
          ally.state = 'walk';
          ally.body.setVelocityX(ally.unitData.speed);
        }
      }
      if (ally.magicCircle) this.updateMagicCircle(ally, delta);
    });

    this.enemies.getChildren().forEach((enemy) => {
      let targetAlly = null;
      let minDistance = Infinity;
      let targets = [];
      this.allies.getChildren().forEach((ally) => {
        if (!ally.active) return;
        const dist = enemy.x - ally.x;
        if (dist > 0 && dist <= 60) {
          targets.push(ally);
          if (dist < minDistance) {
            minDistance = dist;
            targetAlly = ally;
          }
        }
      });

      if (targetAlly) {
        if (enemy.state !== 'attack') {
          enemy.state = 'attack';
          enemy.lastAttackTime = this.battleTime; // 味方を捉えた瞬間に0%からリングチャージ開始
        }
        enemy.body.setVelocityX(0);
        if (enemy.texture.key === 'enemy_ogre' || enemy.texture.key === 'enemy_orc') {
          this.performAttack(enemy, targets, this.battleTime, 'enemy');
        } else {
          this.performAttack(enemy, targetAlly, this.battleTime, 'enemy');
        }
      } else {
        enemy.lastAttackTime = null; // 射程外離脱でチャージリセット
        enemy.state = 'walk';
        enemy.body.setVelocityX(-enemy.speed);
      }
    });

    this.allies.getChildren().forEach((ally) => {
      if (ally.x > 850) ally.destroy();
    });

    this.projectiles.getChildren().forEach((proj) => {
      if (proj.x > 850) proj.destroy();
    });

    this.enemies.getChildren().forEach((enemy) => {
      if (enemy.x < 0) {
        enemy.destroy();
        this.currentBaseHp -= 1;
        playSE('smite');
        this.updateUI();
        if (this.currentBaseHp <= 0) {
          this.triggerGameOver(false);
        } else {
          this.checkWaveProgress();
        }
      }
    });

    if (this.meterGraphics) {
      this.meterGraphics.clear();

      // 味方の攻撃クールダウン（頭上に配置：青リング）
      this.allies.getChildren().forEach((ally) => {
        if (!ally.active) return;
        if (ally.state === 'attack' && ally.lastAttackTime) {
          const cooldown = ally.unitData ? ally.unitData.cooldown : 1000;
          const elapsed = this.battleTime - ally.lastAttackTime;
          const progress = Math.min(1, Math.max(0, elapsed / cooldown));
          if (progress < 1) {
            this.drawCooldownRing(ally.x, this.getGaugeY(ally), progress, 0x00bfff);
          }
        }
      });

      // 敵の攻撃クールダウン（頭上に配置：赤リング）
      this.enemies.getChildren().forEach((enemy) => {
        if (!enemy.active) return;
        if (enemy.state === 'attack' && enemy.lastAttackTime) {
          const cooldown = enemy.cooldown || 1500;
          const elapsed = this.battleTime - enemy.lastAttackTime;
          const progress = Math.min(1, Math.max(0, elapsed / cooldown));
          if (progress < 1) {
            this.drawCooldownRing(enemy.x, this.getGaugeY(enemy), progress, 0xff4d4d);
          }
        }
      });
    }
  }

  /** 立ち止まっている間だけ、足元の魔法陣を出す */
  updateMagicCircle(ally, delta) {
    const { magicCircle } = ally;
    const change = (delta * this.gameSpeedMultiplier) / MAGIC_CIRCLE_FADE;
    magicCircle.setPosition(
      ally.x + (MAGE_FEET.x - ally.originX) * ally.displayWidth,
      ally.y + (MAGE_FEET.y - ally.originY) * ally.displayHeight,
    );
    magicCircle.setAlpha(
      Phaser.Math.Clamp(magicCircle.alpha + (ally.state === 'walk' ? -change : change), 0, 1),
    );
  }

  drawEnemyFog(alphaScale = 1.0, whiteRatio = 0.0) {
    if (!this.fogGraphics) return;
    this.fogGraphics.clear();
    if (alphaScale <= 0) return;

    const { topX, bottomX, topY, bottomY } = ENEMY_AREA;

    // 白色発光（浄化）と通常の暗い赤紫色の補間
    let fillColor = 0x4a1230;
    if (whiteRatio > 0) {
      const r = Math.floor(0x4a + (0xff - 0x4a) * whiteRatio);
      const g = Math.floor(0x12 + (0xff - 0x12) * whiteRatio);
      const b = Math.floor(0x30 + (0xff - 0x30) * whiteRatio);
      fillColor = (r << 16) | (g << 8) | b;
    }

    this.fogGraphics.fillStyle(fillColor, Math.min(0.9, alphaScale));
    this.fogGraphics.beginPath();
    this.fogGraphics.moveTo(topX, topY);
    this.fogGraphics.lineTo(800, topY);
    this.fogGraphics.lineTo(800, bottomY);
    this.fogGraphics.lineTo(bottomX, bottomY);
    this.fogGraphics.closePath();
    this.fogGraphics.fillPath();
  }

  // スプライトは setOrigin(0.5, 1)（足元基準）なので、頭頂 = y - displayHeight。
  // リング半径＋線幅＋余白ぶん上に置き、アイコンと重ならないようにする。
  getGaugeY(sprite) {
    const top = sprite.y - sprite.displayHeight * (sprite.originY ?? 1);
    return top - COOLDOWN_RING_RADIUS - COOLDOWN_RING_MARGIN;
  }

  drawCooldownRing(x, y, progress, colorHex) {
    if (!this.meterGraphics) return;
    const radius = COOLDOWN_RING_RADIUS;
    const startAngle = Phaser.Math.DegToRad(-90);
    const endAngle = startAngle + Phaser.Math.DegToRad(360 * progress);

    // 背景ダークリング
    this.meterGraphics.lineStyle(3, 0x000000, 0.6);
    this.meterGraphics.strokeCircle(x, y, radius);

    // 時計回り進行アーク
    if (progress > 0) {
      this.meterGraphics.lineStyle(3, colorHex, 0.95);
      this.meterGraphics.beginPath();
      this.meterGraphics.arc(x, y, radius, startAngle, endAngle, false);
      this.meterGraphics.strokePath();
    }
  }

  updateUI() {
    if (コストDisplay) コストDisplay.textContent = Math.floor(コスト);
    const baseHpDisplay = document.getElementById('base-hp-display');
    if (baseHpDisplay) baseHpDisplay.textContent = `${this.currentBaseHp} / ${this.maxBaseHp}`;
    if (goldDisplay) goldDisplay.textContent = saveData.gold;

    const activeUnits = this.allies
      ? this.allies.getChildren().filter((ally) => ally.active).length
      : 0;
    const maxUnits = this.maxUnits || 10;
    const unitCountDisplay = document.getElementById('unit-count-display');
    if (unitCountDisplay) unitCountDisplay.textContent = `${activeUnits} / ${maxUnits}`;

    ['sword', 'shield', 'mage', 'butouka'].forEach((type) => {
      const btnEl = document.getElementById(`btn-spawn-${type}`);
      const costEl = document.getElementById(`deck-cost-${type}`);
      const currentCost = this.getCurrentUnitCost(type);
      if (costEl) costEl.textContent = currentCost;
      if (btnEl) btnEl.disabled = コスト < currentCost || activeUnits >= maxUnits;
    });
  }

  getCurrentUnitCost(type) {
    const baseUnit = getUnitData(type);
    let activeCount = 0;
    if (this.allies) {
      this.allies.getChildren().forEach((ally) => {
        if (ally.active && ally.unitData && ally.unitData.originalType === type) {
          activeCount++;
        }
      });
    }
    const multiplier = 1 + activeCount * 0.2; // +20% cost per active unit
    return Math.floor(baseUnit.cost * multiplier);
  }

  createAlly(unitData) {
    const ally = this.add.image(50, 380, unitData.texture);
    ally.setOrigin(0.5, 1);
    ally.setDepth(20);
    ally.displayHeight = unitData.height || 80;
    ally.scaleX = ally.scaleY;
    this.physics.add.existing(ally);
    ally.unitData = unitData;
    ally.hp = unitData.hp;
    ally.lastAttackTime = 0;
    ally.state = 'walk';
    if (unitData.texture === 'unit_mage') {
      ally.magicCircle = this.add.image(ally.x, ally.y, 'magic_circle').setDepth(5).setAlpha(0);
      ally.once('destroy', () => ally.magicCircle.destroy());
    }
    this.allies.add(ally);
  }

  spawnEnemy() {
    if (this.isGameOver) return;
    if (this.enemiesSpawned >= this.enemiesToSpawn) return;

    const isFinalWave = this.currentWave === this.maxWaves;
    const spawnBossNow = isFinalWave && this.enemiesSpawned === this.enemiesToSpawn - 1;

    const stageCfg = STAGE_CONFIGS[activeStage] || STAGE_CONFIGS[1];
    const enemyBase = stageCfg.getEnemyForSpawn(this.currentWave, spawnBossNow);

    let hp = enemyBase.hp;
    let attack = enemyBase.attack;
    let speed = enemyBase.speed;
    let height = enemyBase.height;
    let cooldown = enemyBase.cooldown;
    let textureKey = enemyBase.textureKey;
    let attackSE = enemyBase.attackSE;
    let isBoss = enemyBase.isBoss;

    if (!isBoss) {
      const stageBuff = 1 + (activeStage - 1) * STAGE_ENEMY_BUFF;
      hp = Math.floor(hp * stageBuff);
      attack = Math.floor(attack * stageBuff);
    }

    const enemy = this.add.image(850, 380, textureKey);
    enemy.setOrigin(0.5, 1);
    enemy.setDepth(20);
    if (textureKey === 'enemy_slime') enemy.y += 10;
    enemy.displayHeight = height;
    enemy.scaleX = enemy.scaleY;
    this.physics.add.existing(enemy);
    enemy.hp = hp;
    enemy.attackPower = attack;
    enemy.speed = speed;
    enemy.cooldown = cooldown;
    enemy.lastAttackTime = 0;
    enemy.state = 'walk';
    enemy.attackSE = attackSE;

    this.enemies.add(enemy);
    this.enemiesSpawned++;
  }

  performAttack(attacker, defenderOrDefenders, time, type) {
    const cooldown = type === 'ally' ? attacker.unitData.cooldown : attacker.cooldown || 1500;
    const attackPower = type === 'ally' ? attacker.unitData.attack : attacker.attackPower;

    // リングが1周（100% / time - lastAttackTime >= cooldown）した瞬間に攻撃発動
    if (!attacker.lastAttackTime) attacker.lastAttackTime = time;

    if (time - attacker.lastAttackTime >= cooldown) {
      attacker.lastAttackTime = time; // 次のチャージサイクルを開始
      playSE(attacker.attackSE || (attacker.unitData && attacker.unitData.attackSE) || 'punch');

      let targets = Array.isArray(defenderOrDefenders)
        ? defenderOrDefenders
        : [defenderOrDefenders];

      if (type === 'ally') {
        const tex = attacker.unitData.texture;
        if (tex === 'unit_mage') {
          const proj = this.projectiles.create(attacker.x, attacker.y - 40, 'magic_orb');
          proj.setDepth(ATTACK_EFFECT_DEPTH);
          proj.body.setVelocityX(MAGIC_ORB_SPEED);
          proj.body.setAllowGravity(false);
          proj.attackPower = attackPower;
          proj.hitEnemies = new Set();
          return;
        } else if (tex === 'unit_sword') {
          const fx = this.add.image(attacker.x + 50, attacker.y - 40, 'fx_slash_long');
          fx.setDepth(ATTACK_EFFECT_DEPTH);
          this.tweens.add({
            targets: fx,
            alpha: 0,
            scaleX: 1.5,
            duration: 200,
            onComplete: () => fx.destroy(),
          });
        } else if (tex === 'unit_shield') {
          const fx = this.add.image(attacker.x + 30, attacker.y - 40, 'fx_slash');
          fx.setDepth(ATTACK_EFFECT_DEPTH);
          this.tweens.add({
            targets: fx,
            alpha: 0,
            scale: 1.2,
            duration: 150,
            onComplete: () => fx.destroy(),
          });
        } else if (tex === 'unit_butouka') {
          for (let i = 0; i < 3; i++) {
            this.time.delayedCall(i * 50, () => {
              if (!attacker.active) return;
              const fx = this.add.image(
                attacker.x + 20 + Math.random() * 20,
                attacker.y - 20 - Math.random() * 30,
                'fx_burst',
              );
              fx.setDepth(ATTACK_EFFECT_DEPTH);
              this.tweens.add({
                targets: fx,
                alpha: 0,
                scale: 1.5,
                duration: 100,
                onComplete: () => fx.destroy(),
              });
            });
          }
        }
      }

      targets.forEach((defender) => {
        if (!defender || !defender.active) return;
        defender.hp -= attackPower;

        if (type === 'ally') {
          defender.setTintFill(0xffffff); // Enemy flashes white
        } else {
          defender.setTintFill(0xff0000); // Ally flashes red
        }

        this.time.delayedCall(100, () => {
          if (defender.active) defender.clearTint();
        });

        if (defender.hp <= 0) {
          defender.destroy();
          if (type === 'ally') {
            const costBuff = 1 + ((saveData.levels?.baseCost || 1) - 1) * 0.05;
            コスト += Math.floor(20 * costBuff);
            const goldBuff = (saveData.levels?.baseGold || 1) - 1;
            saveData.gold += 10 + goldBuff * 2;
            saveGame();
            this.updateUI();
            this.checkWaveProgress();
          } else {
            // 味方が倒されたのでコストUIなどを更新する
            this.updateUI();
          }
        }
      });
    }
  }

  handleProjectileHit(projectile, enemy) {
    if (!enemy.active) return;
    if (projectile.hitEnemies.has(enemy)) return;

    projectile.hitEnemies.add(enemy);
    enemy.hp -= projectile.attackPower;

    enemy.setTintFill(0xffffff);
    this.time.delayedCall(100, () => {
      if (enemy.active) enemy.clearTint();
    });

    if (enemy.hp <= 0) {
      enemy.destroy();
      const costBuff = 1 + ((saveData.levels?.baseCost || 1) - 1) * 0.05;
      コスト += Math.floor(20 * costBuff);
      const goldBuff = (saveData.levels?.baseGold || 1) - 1;
      saveData.gold += 10 + goldBuff * 2;
      saveGame();
      this.updateUI();
      this.checkWaveProgress();
    }
  }

  checkWaveProgress() {
    if (this.isWaveTransitioning) return;
    if (this.enemiesSpawned >= this.enemiesToSpawn && this.enemies.countActive() === 0) {
      this.isWaveTransitioning = true;
      if (this.currentWave < this.maxWaves) {
        this.time.delayedCall(3000, () => {
          if (this.isGameOver) return;
          this.isWaveTransitioning = false;
          this.startWave(this.currentWave + 1, true);
        });
      } else {
        // 最終WAVE撃破時: 倍速を解除して等速(1倍)に戻す ➔ 一拍(600ms)静寂 ➔ 白く発光(600ms) ➔ 回復魔法1 SEと共にさらさら粒子消滅(1050ms) ➔ ファンファーレ ＆ リザルト
        this.isFogClearing = true;
        this.setGameSpeed(1); // WAVE終了後は等速(1倍)に戻す
        this.time.delayedCall(600, () => {
          if (this.isGameOver) return;

          // フェーズ1: 徐々に白く発光 (600ms)
          const phase1 = { white: 0.0, alpha: ENEMY_AREA_ALPHA };
          this.tweens.add({
            targets: phase1,
            white: 1.0,
            alpha: 0.65,
            duration: 600,
            onUpdate: () => {
              this.drawEnemyFog(phase1.alpha, phase1.white);
              this.fence.forEach(({ glow }) => glow.setAlpha(phase1.white));
            },
            onComplete: () => {
              // 白い絵の下に元の柵が残ると、薄くなるときに透けて見える
              this.fence.forEach(({ stakes }) => stakes.setVisible(false));
              playSE('heal'); // 第2段階（粒子がさらさらと崩れて上へ消え去る時）に「回復魔法1.mp3」を再生！

              // フェーズ2: 四角枠自体は固定したままフェードアウト＋さらさらと上へ崩れ散る光粒子の大量発生 (1050ms)
              for (let i = 0; i < 35; i++) {
                this.time.delayedCall(i * 30, () => {
                  if (!this.fogGraphics) return;
                  const px = 560 + Math.random() * 220;
                  const py = 350 + Math.random() * 220;
                  const spark = this.add.image(px, py, 'magic_orb');
                  spark.setScale(0.4 + Math.random() * 0.7);
                  spark.setAlpha(0.95);
                  spark.setDepth(15);
                  spark.setTint(0xffffff);
                  this.tweens.add({
                    targets: spark,
                    x: px + (Math.random() * 30 - 15),
                    y: py - 80 - Math.random() * 60,
                    alpha: 0,
                    scale: 0.05,
                    duration: 500 + Math.random() * 400,
                    onComplete: () => spark.destroy(),
                  });
                });
              }

              this.tweens.add({
                targets: this.fence.map(({ glow }) => glow),
                alpha: 0,
                duration: 1050,
              });
              const phase2 = { alpha: 0.65 };
              this.tweens.add({
                targets: phase2,
                alpha: 0,
                duration: 1050,
                onUpdate: () => {
                  this.drawEnemyFog(phase2.alpha, 1.0);
                },
                onComplete: () => {
                  this.drawEnemyFog(0, 0);
                  this.triggerGameOver(true);
                },
              });
            },
          });
        });
      }
    }
  }

  triggerGameOver(isWin) {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.setGameSpeed(1); // 戦闘終了後は1倍速に自動リセット
    const btnSpeed = document.getElementById('btn-speed-toggle');
    if (btnSpeed) btnSpeed.style.display = 'none';
    this.scene.pause();
    stopBGM();

    const resultScreen = document.getElementById('result-screen');
    const title = resultScreen.querySelector('h2');
    const msg = document.getElementById('result-message');

    if (isWin) {
      title.textContent = 'STAGE CLEAR!!';
      title.className = 'result-win';
      playSE('victory');

      const isFirstClear = activeStage > (saveData.clearedStage || 0);
      let reward = activeStage * 200;
      saveData.gold += reward;
      saveData.clearedStage = Math.max(saveData.clearedStage, activeStage);
      saveGame();

      if (isFirstClear) {
        msg.innerHTML = `${reward} G 獲得！<br><span style="color:#ffd43b;font-weight:bold;font-size:0.9rem;display:inline-block;margin-top:4px;">★初回クリア特典：最大出撃数が +2 増加！</span>`;
      } else {
        msg.textContent = `${reward} G 獲得！`;
      }
    } else {
      title.textContent = 'ゲームオーバー';
      title.className = 'result-lose';
      playSE('defeat');
      msg.textContent = `防衛に失敗しました...`;
    }
    resultScreen.style.display = 'flex';
  }

  setGameSpeed(multiplier) {
    this.gameSpeedMultiplier = multiplier;
    this.time.timeScale = multiplier;
    this.tweens.timeScale = multiplier;
    this.physics.world.timeScale = 1 / multiplier;

    const btnSpeed = document.getElementById('btn-speed-toggle');
    const speedIcon = document.getElementById('speed-icon');
    const speedText = document.getElementById('speed-text');
    if (btnSpeed && speedIcon && speedText) {
      btnSpeed.classList.remove('speed-2x', 'speed-4x');
      if (multiplier === 1) {
        speedIcon.textContent = '▶';
        speedText.textContent = '1倍速';
      } else if (multiplier === 2) {
        btnSpeed.classList.add('speed-2x');
        speedIcon.textContent = '▶▶';
        speedText.textContent = '2倍速';
      } else if (multiplier === 4) {
        btnSpeed.classList.add('speed-4x');
        speedIcon.textContent = '▶▶▶';
        speedText.textContent = '4倍速';
      }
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

  if (window.tdGameInstance) {
    window.tdGameInstance.destroy(true);
  }
  window.tdGameInstance = new window.Phaser.Game(config);
const game = window.tdGameInstance;

// Initial Load
loadSaveData();

// Screen State
let currentScreen = 'start'; // 'start', 'map', 'upgrade', 'game'
function updateGlobalBackButton() {
  const backBtn = document.getElementById('global-back-btn');
  if (backBtn) {
    backBtn.style.display = currentScreen === 'start' ? 'none' : 'flex';
  }
  const btnSpeed = document.getElementById('btn-speed-toggle');
  if (btnSpeed) {
    btnSpeed.style.display = currentScreen === 'game' ? 'inline-flex' : 'none';
  }
}

// DOM Elements
const startScreen = document.getElementById('start-screen');
const mapScreen = document.getElementById('map-screen');
const upgradeScreen = document.getElementById('upgrade-screen');
const resultScreen = document.getElementById('result-screen');

// Global Back Button
document.getElementById('global-back-btn').addEventListener('click', () => {
  playSE('cancel');
  if (currentScreen === 'map') {
    mapScreen.style.display = 'none';
    startScreen.style.display = 'flex';
    currentScreen = 'start';
    updateGlobalBackButton();
  } else if (currentScreen === 'upgrade') {
    upgradeScreen.style.display = 'none';
    mapScreen.style.display = 'flex';
    currentScreen = 'map';
    updateMapUI();
    updateGlobalBackButton();
  } else if (currentScreen === 'game') {
    const scene = game.scene.getScene('MainScene');
    if (scene) scene.scene.pause();
    document.getElementById('retire-modal').style.display = 'flex';
  }
});

// Start -> Map
document.getElementById('start-btn').addEventListener('click', () => {
  playSE('confirm');
  startScreen.style.display = 'none';
  mapScreen.style.display = 'flex';
  currentScreen = 'map';
  updateGlobalBackButton();
  updateMapUI();
});

// Reset Save Data
const resetConfirmModal = document.getElementById('reset-confirm-modal');
document.getElementById('reset-save-btn').addEventListener('click', () => {
  playSE('cursor');
  if (resetConfirmModal) resetConfirmModal.style.display = 'flex';
});

document.getElementById('btn-reset-cancel').addEventListener('click', () => {
  playSE('cancel');
  if (resetConfirmModal) resetConfirmModal.style.display = 'none';
});

document.getElementById('btn-reset-execute').addEventListener('click', () => {
  playSE('confirm');
  localStorage.removeItem(STORAGE_KEY);
  saveData = {
    gold: 0,
    clearedStage: 0,
    levels: { sword: 1, shield: 1, mage: 1, butouka: 1, base: 1 },
  };
  location.reload();
});

let currentTdAchieveTab = 'all';

function openTdAchieveDetail(item) {
  const modal = document.getElementById('achieve-detail-modal');
  const badge = document.getElementById('achieve-detail-badge');
  const title = document.getElementById('achieve-detail-title');
  const cond = document.getElementById('achieve-detail-cond');
  const desc = document.getElementById('achieve-detail-desc');
  if (!modal) return;

  const unlocked = item.isUnlocked(saveData);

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

function renderTdAchievements() {
  const cardGrid = document.getElementById('achievements-card-grid');
  const summaryBox = document.getElementById('achievements-summary-box');
  if (!cardGrid) return;

  const totalCount = TD_ACHIEVEMENTS.length;
  const unlockedCount = TD_ACHIEVEMENTS.filter(a => a.isUnlocked(saveData)).length;

  if (summaryBox) {
    summaryBox.innerHTML = `達成度: <strong>${unlockedCount} / ${totalCount}</strong> (${Math.round((unlockedCount / totalCount) * 100)}%) | 所持金: <strong>${saveData.gold || 0} G</strong>`;
  }

  const filtered = TD_ACHIEVEMENTS.filter(a => currentTdAchieveTab === 'all' || a.cat === currentTdAchieveTab);

  cardGrid.innerHTML = filtered.map(a => {
    const unlocked = a.isUnlocked(saveData);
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
      const targetItem = TD_ACHIEVEMENTS.find(item => item.id === id);
      if (targetItem) openTdAchieveDetail(targetItem);
    });
  });
}

const achievementsBtn = document.getElementById('achievements-btn');
const achievementsScreen = document.getElementById('achievements-screen');
const btnAchievementsClose = document.getElementById('btn-achievements-close');
const btnBackAchievements = document.getElementById('btn-back-achievements');
const btnAchieveDetailClose = document.getElementById('btn-achieve-detail-close');

if (achievementsBtn) {
  achievementsBtn.addEventListener('click', () => {
    playSE('confirm');
    playBGM('achieve');
    renderTdAchievements();
    if (achievementsScreen) achievementsScreen.style.display = 'flex';
  });
}

document.querySelectorAll('#achieve-tab-bar .achieve-tab').forEach(tabBtn => {
  tabBtn.addEventListener('click', (e) => {
    playSE('confirm');
    document.querySelectorAll('#achieve-tab-bar .achieve-tab').forEach(b => b.classList.remove('active'));
    e.currentTarget.classList.add('active');
    currentTdAchieveTab = e.currentTarget.dataset.tab;
    renderTdAchievements();
  });
});

if (btnAchieveDetailClose) {
  btnAchieveDetailClose.addEventListener('click', () => {
    playSE('cancel');
    const modal = document.getElementById('achieve-detail-modal');
    if (modal) modal.style.display = 'none';
  });
}

function closeAchievementsScreen() {
  playSE('cancel');
  stopBGM();
  if (achievementsScreen) achievementsScreen.style.display = 'none';
}

if (btnAchievementsClose) btnAchievementsClose.addEventListener('click', closeAchievementsScreen);
if (btnBackAchievements) btnBackAchievements.addEventListener('click', closeAchievementsScreen);

// Map -> Upgrade
document.getElementById('btn-to-upgrade').addEventListener('click', () => {
  playSE('confirm');
  mapScreen.style.display = 'none';
  upgradeScreen.style.display = 'flex';
  currentScreen = 'upgrade';
  updateGlobalBackButton();
  updateUpgradeUI();
});

// Start Stage
function startGame(stageNumber) {
  playSE('confirm');
  activeStage = stageNumber;
  currentScreen = 'game';
  updateGlobalBackButton();
  mapScreen.style.display = 'none';

  // 画像の読み込みが 100ms 以上かかると create() 前に startWave が走り（spawnTimer 未定義で例外）、
  // そのまま一時停止状態で止まっていたため、固定の待ち時間ではなく create 完了イベントを待つ。
  // 読み込み済みの場合は start() 内で同期的に create されるので、リスナーは start() より前に登録する。
  const scene = game.scene.getScene('MainScene');
  if (scene) scene.events.once('create', () => scene.startWave(1, true));
  game.scene.start('MainScene');
}
document.getElementById('btn-stage1').addEventListener('click', () => startGame(1));
document.getElementById('btn-stage2').addEventListener('click', () => startGame(2));
document.getElementById('btn-stage3').addEventListener('click', () => startGame(3));

const bry = document.getElementById('btn-retire-yes');
if (bry)
  bry.addEventListener('click', () => {
    playSE('confirm');
    document.getElementById('retire-modal').style.display = 'none';
    document.getElementById('modal-overlay')?.classList.remove('active');
    returnToMapFromGame();
  });

const brn = document.getElementById('btn-retire-no');
if (brn)
  brn.addEventListener('click', () => {
    playSE('cursor');
    document.getElementById('retire-modal').style.display = 'none';
    document.getElementById('modal-overlay')?.classList.remove('active');
    const scene = game.scene.getScene('MainScene');
    if (scene) scene.scene.resume();
  });

const btnWaveOk = document.getElementById('btn-wave-ok');
if (btnWaveOk) {
  btnWaveOk.addEventListener('click', () => {
    playSE('confirm');
    const cutinContainer = document.getElementById('wave-cutin');
    if (cutinContainer) {
      cutinContainer.classList.add('slide-out');
      setTimeout(() => {
        cutinContainer.classList.remove('active');
        cutinContainer.classList.remove('slide-out');
        cutinContainer.style.display = 'none';

        const scene = game.scene.getScene('MainScene');
        if (scene) {
          if (scene.nextBgm) playBGM(scene.nextBgm);
          scene.scene.resume();
        }
      }, 400); // Wait for transition
    }
  });
}

function returnToMapFromGame() {
  document.getElementById('result-screen').style.display = 'none';
  mapScreen.style.display = 'flex';
  currentScreen = 'map';
  updateGlobalBackButton();
  stopBGM();
  if (typeof game !== 'undefined') {
    game.scene.stop('MainScene');
    game.scene.start('BootScene');
  }
  updateMapUI();
}

// Result screen buttons
document.getElementById('btn-retry').addEventListener('click', () => {
  playSE('confirm');
  if (currentJingleAudio) {
    currentJingleAudio.pause();
    currentJingleAudio.currentTime = 0;
  }
  resultScreen.style.display = 'none';
  startGame(activeStage);
});

document.getElementById('btn-title').addEventListener('click', () => {
  playSE('cancel');
  if (currentJingleAudio) {
    currentJingleAudio.pause();
    currentJingleAudio.currentTime = 0;
  }
  returnToMapFromGame();
});

document.getElementById('btn-share').addEventListener('click', () => {
  const gameTitle = document.querySelector('#start-screen .title-main').textContent;
  const text = encodeURIComponent(`${gameTitle}で遊びました！\n#ミニゲーム #ポートフォリオ`);
  const url = encodeURIComponent(window.location.href);
  window.open('https://twitter.com/intent/tweet?text=' + text + '&url=' + url, '_blank');
});

// Modals config
const _cfgBtns = document.querySelectorAll('.icon-config');
_cfgBtns.forEach((btn) => {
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
  btn.addEventListener('mousedown', (e) => e.stopPropagation());
  btn.addEventListener('touchstart', (e) => e.stopPropagation());
});
const _closeCfgBtn = document.getElementById('close-config-btn-x');
if (_closeCfgBtn) {
  _closeCfgBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('cursor');
    document.getElementById('config-modal')?.classList.remove('active');
    document.getElementById('modal-overlay')?.classList.remove('active');
    if (typeof game !== 'undefined') {
      const scene = game.scene.getScene('MainScene');
      if (scene && scene.scene.isPaused()) scene.scene.resume();
    }
  });
  _closeCfgBtn.addEventListener('mousedown', (e) => e.stopPropagation());
  _closeCfgBtn.addEventListener('touchstart', (e) => e.stopPropagation());
}

const _modalOverlay = document.getElementById('modal-overlay');
if (_modalOverlay) {
  _modalOverlay.addEventListener('click', () => {
    // 画面外クリック（オーバーレイクリック）で閉じた際もゲームを再開する
    if (typeof game !== 'undefined') {
      const scene = game.scene.getScene('MainScene');
      if (scene && scene.scene.isPaused()) {
        scene.scene.resume();
      }
    }
  });
}

bindModalButton('credits-btn', () => {
  playSE('cursor');
  document.getElementById('config-modal')?.classList.remove('active');
  openModal('credits-modal');
});
bindModalButton('close-credits-btn', () => {
  playSE('cursor');
  closeModal('credits-modal');
});

const howtoBtn = document.getElementById('howto-btn');
const closeHowtoBtn = document.getElementById('close-howto-btn');
if (howtoBtn) {
  howtoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('cursor');
    document.getElementById('howto-modal')?.classList.add('active');
    document.getElementById('modal-overlay')?.classList.add('active');
    if (typeof game !== 'undefined') {
      const scene = game.scene.getScene('MainScene');
      if (scene && scene.scene.isActive()) scene.scene.pause();
    }
  });
}

if (closeHowtoBtn) {
  closeHowtoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('cursor');
    document.getElementById('howto-modal')?.classList.remove('active');
    document.getElementById('modal-overlay')?.classList.remove('active');
    if (typeof game !== 'undefined') {
      const scene = game.scene.getScene('MainScene');
      if (scene && scene.scene.isPaused()) scene.scene.resume();
    }
  });
}

document.addEventListener('click', (e) => {
  const tabBtnUnit = e.target.closest('#tab-btn-unit');
  const tabBtnBase = e.target.closest('#tab-btn-base');

  if (tabBtnUnit) {
    playSE('cursor');
    tabBtnUnit.classList.add('btn-primary');
    tabBtnUnit.classList.remove('btn-secondary');
    const tabBtnBaseEl = document.getElementById('tab-btn-base');
    tabBtnBaseEl.classList.add('btn-secondary');
    tabBtnBaseEl.classList.remove('btn-primary');
    document.getElementById('tab-content-unit').style.display = 'flex';
    document.getElementById('tab-content-base').style.display = 'none';
    return;
  } else if (tabBtnBase) {
    playSE('cursor');
    tabBtnBase.classList.add('btn-primary');
    tabBtnBase.classList.remove('btn-secondary');
    const tabBtnUnitEl = document.getElementById('tab-btn-unit');
    tabBtnUnitEl.classList.add('btn-secondary');
    tabBtnUnitEl.classList.remove('btn-primary');
    document.getElementById('tab-content-base').style.display = 'flex';
    document.getElementById('tab-content-unit').style.display = 'none';
    return;
  }

  const btn = e.target.closest('.btn, .icon-config, .unit-card');
  if (btn) {
    const id = btn.id;
    if (
      id &&
      id !== 'start-btn' &&
      id !== 'btn-retry' &&
      id !== 'btn-title' &&
      id !== 'btn-back-map' &&
      !id.startsWith('btn-stage') &&
      !id.startsWith('btn-to-upgrade')
    ) {
      playSE('cursor');
    }
  }
});


} // end __initGame

if (typeof window !== 'undefined' && typeof window.Phaser !== 'undefined') {
  __initGame();
}
