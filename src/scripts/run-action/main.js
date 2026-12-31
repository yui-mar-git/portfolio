import seJump from '../../assets/games/run-action/audio/se/パパッ.mp3';
import seCollision from '../../assets/games/run-action/audio/se/ニュッ2.mp3';
import seCursor from '../../assets/games/run-action/audio/se/カーソル移動7.mp3';
import seConfirm from '../../assets/games/run-action/audio/se/決定ボタンを押す2.mp3';
import seCancel from '../../assets/games/run-action/audio/se/キャンセル1.mp3';
import seStageClear from '../../assets/games/run-action/audio/se/maou_game_jingle01.mp3';
import seCountdown from '../../assets/games/run-action/audio/se/カウントダウン電子音.mp3';
import seGoal from '../../assets/games/run-action/audio/se/ラッパのファンファーレ.mp3';
import seStar from '../../assets/games/run-action/audio/se/きらーん1.mp3';
import seCoin from '../../assets/games/run-action/audio/se/決定ボタンを押す51.mp3';
import seFire from '../../assets/games/run-action/audio/se/火炎魔法1.mp3';

import bgmField from '../../assets/games/run-action/audio/bgm/maou_game_field01.mp3';
import bgmRun from '../../assets/games/run-action/audio/bgm/maou_bgm_cyber37.mp3';
import bgmAchieve from '../../assets/games/run-action/audio/bgm/maou_game_town16.mp3';

import { RUN_ACHIEVEMENTS } from '../../data/run-action/achievements';
import { ITEM_DB } from '../../data/run-action/items';
import { STAGE_CONFIG, STAGE_LAYOUTS } from '../../data/run-action/stages';
import { createScenery } from './scenery.js';
import { buildStage, createEndlessChunk } from './course.js';
import {
  TEXT_SIZES,
  countdownText,
  createConfetti,
  drawBigText,
  drawConfetti,
  drawFireballs,
  drawFireEnemy,
  drawFlag,
  drawPlatforms,
  drawStar,
  moveConfetti,
} from './draw-course.js';
import {
  achievedGoals,
  addClearedGoals,
  findStage,
  goalConditionsHtml,
  goalListHtml,
  isReleased,
  recordGoals,
  stageButtonHtml,
  starIconHtml,
} from './goals.js';
import {
  BLOCK,
  PLAYER,
  STEPS_PER_SECOND,
  createBlock,
  createWorld,
  isTouching,
  jump,
  movePlayer,
  moveWorld,
  scrollSpeedAt,
} from './world.js';
import { setupAchievementsUI } from '../common/achievements-ui.js';
import { DEFAULT_BGM_GAIN, DEFAULT_SE_GAIN } from '../common/volume.js';
import {
  bindModalButton,
  closeModal,
  isModalOpen,
  openModal,
} from '../common/game-modals.js';

(function () {
  let configBgmVolume = DEFAULT_BGM_GAIN;
  let configSeVolume = DEFAULT_SE_GAIN;

  const SE_DB = {
    jump: seJump,
    collision: seCollision,
    cursor: seCursor,
    confirm: seConfirm,
    cancel: seCancel,
    stage_clear: seStageClear,
    countdown: seCountdown,
    goal: seGoal,
    fire: seFire,
    star: seStar,
    coin: seCoin,
  };

  /** 続けて鳴る音を、ほかの音より控えめにする倍率 */
  const SE_GAIN = { coin: 0.6 };

  const BGM_DB = {
    field: bgmField,
    run: bgmRun,
    achieve: bgmAchieve,
  };

  let currentBgmAudio = null;
  let currentBgmId = null;

  /** 星の音。取ってから読み込むと遅れて鳴るので、走り始めに読み込んでおく */
  let starAudio = null;

  function prepareStarSE() {
    starAudio = new Audio(SE_DB.star);
    starAudio.preload = 'auto';
  }

  function playSE(seId) {
    if (!SE_DB[seId]) return null;
    const se = seId === 'star' && starAudio ? starAudio : new Audio(SE_DB[seId]);
    se.volume = configSeVolume * (SE_GAIN[seId] ?? 1);
    se.play().catch((e) => console.log('SE play failed:', e));
    return se;
  }

  // カウントの音は長いので、一時停止やリタイアに合わせて止められるようにする
  let countdownAudio = null;

  function stopCountdown() {
    countdownAudio?.pause();
    countdownAudio = null;
  }

  function playBGM(bgmId) {
    if (currentBgmId === bgmId && currentBgmAudio && !currentBgmAudio.paused) {
      return;
    }
    stopBGM();
    if (!BGM_DB[bgmId]) return;
    currentBgmId = bgmId;
    currentBgmAudio = new Audio(BGM_DB[bgmId]);
    currentBgmAudio.volume = configBgmVolume;
    currentBgmAudio.loop = true;
    currentBgmAudio.play().catch((e) => console.log('BGM Play blocked:', e));
  }

  function stopBGM() {
    if (currentBgmAudio) {
      currentBgmAudio.pause();
      currentBgmAudio.currentTime = 0;
      currentBgmAudio = null;
    }
    currentBgmId = null;
  }

  window.playSE = playSE;
  window.playBGM = playBGM;
  window.stopBGM = stopBGM;
  window.setSEVolume = function (vol) {
    configSeVolume = vol;
  };
  window.setBGMVolume = function (vol) {
    configBgmVolume = vol;
    if (currentBgmAudio) {
      currentBgmAudio.volume = vol;
    }
  };

  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const wrapper = document.getElementById('game-container');

  // UI Elements
  const startScreen = document.getElementById('start-screen');
  const resultScreen = document.getElementById('result-screen');
  const stageModeScreen = document.getElementById('stage-mode-screen');
  const shopScreen = document.getElementById('shop-screen');

  function showScreen(el) {
    if (!el) return;
    el.classList.remove('screen-hidden');
    el.style.display = 'flex';
  }

  function hideScreen(el) {
    if (!el) return;
    el.classList.add('screen-hidden');
    el.style.display = 'none';
  }
  const timeElement = document.getElementById('survival-time');
  const highscoreElement = document.getElementById('highscore');
  const finalTimeElement = document.getElementById('final-time');
  const gameHud = document.getElementById('game-hud');
  const startBtn = document.getElementById('start-btn'); // エンドレス
  const stageBtn = document.getElementById('stage-btn'); // ステージ選択
  const shopBtn = document.getElementById('shop-btn'); // ショップ
  const retryBtn = document.getElementById('retry-btn');
  const titleBtn = document.getElementById('title-btn');
  const shareBtn = document.getElementById('share-btn');
  const howtoBtn = document.getElementById('howto-btn');
  const closeHowtoBtn = document.getElementById('close-howto-btn-x');
  const howtoModal = document.getElementById('howto-modal');
  const closeConfigBtn = document.getElementById('close-config-btn-x');
  const configModal = document.getElementById('config-modal');
  const modalOverlay = document.getElementById('modal-overlay');

  const stageBackBtn = document.getElementById('stage-back-btn');
  const stageListEl = document.getElementById('stage-list');
  const stageCoinsVal = document.getElementById('stage-coins-val');

  const shopBackBtn = document.getElementById('shop-back-btn');
  const shopCoinsVal = document.getElementById('shop-coins-val');
  const shopItemsGridEl = document.getElementById('shop-items-grid');

  const itemSettingModal = document.getElementById('item-setting-modal');
  const closeItemSettingBtn = document.getElementById('close-item-setting-btn-x');

  const startCoinsVal = document.getElementById('start-coins-val');
  const hudCoinsEl = document.getElementById('hud-coins');
  const hudStarEl = document.getElementById('hud-star');
  const resultGoalsEl = document.getElementById('result-goals');

  // Save Data Management
  let saveData = {
    coins: 0,
    unlockedStages: 1,
    ownedItems: [],
    /** ステージの番号ごとの、達成した目標 */
    goals: {},
  };

  function loadSaveData() {
    try {
      const raw = localStorage.getItem('runaction_save_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        saveData = { ...saveData, ...parsed };
        addClearedGoals(saveData);
      }
    } catch (e) {
      console.warn('Failed to load saveData:', e);
    }
    updateCoinsDisplay();
  }

  function saveSaveData() {
    try {
      localStorage.setItem('runaction_save_v2', JSON.stringify(saveData));
    } catch (e) {
      console.warn('Failed to save saveData:', e);
    }
    updateCoinsDisplay();
  }

  function updateCoinsDisplay() {
    if (startCoinsVal) startCoinsVal.textContent = saveData.coins;
    if (stageCoinsVal) stageCoinsVal.textContent = saveData.coins;
    if (shopCoinsVal) shopCoinsVal.textContent = saveData.coins;
    if (hudCoinsEl) hudCoinsEl.textContent = pickedCoins;
    if (hudStarEl) hudStarEl.innerHTML = starIconHtml(hasStar);
  }



  // State
  let gameState = 'start'; // start, playing, gameover, stageclear
  let currentMode = 'endless'; // endless, stage
  let currentStageId = 1;
  let survivalTime = 0;
  let sessionCoins = 0;
  /** 拾ったコインの枚数。「コイン2倍」でも増えないので、目標はこちらで数える */
  let pickedCoins = 0;
  let hasStar = false;
  let isPaused = false;
  /** 走り始めてからの、動きの計算の回数 */
  let step = 0;
  let animFrameCounter = 0;

  // ゴール演出用ステート & 入力保持ステート
  let isGoalSequence = false;
  let fadeAlpha = 0;
  let isInputHolding = false;
  let confetti = [];

  let highScore = Number.parseFloat(localStorage.getItem('runaction_highscore')) || 0;
  if (highscoreElement) highscoreElement.textContent = highScore.toFixed(1);
  const startHighscoreElement = document.getElementById('start-highscore-val');
  if (startHighscoreElement) startHighscoreElement.textContent = highScore.toFixed(1);

  loadSaveData();

  function pauseGame() {
    if (gameState !== 'playing' || isPaused) return;
    isPaused = true;
    countdownAudio?.pause();
  }

  function resumeGame() {
    if (gameState !== 'playing' || !isPaused) return;
    isPaused = false;
    if (step < COUNTDOWN_STEPS) countdownAudio?.play().catch(() => {});
  }

  // Canvas Resize
  function resizeCanvas() {
    canvas.width = wrapper.clientWidth;
    canvas.height = wrapper.clientHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  /** カウントの間、何も置かずに平らにしておく道の長さ。ステージの配置もこれにそろえている */
  const FLAT_START = 1320;
  /** 「3、2、1」の長さ。この直後の「スタート！」で、STARTの旗を通り抜ける */
  const START_STEP = 3 * STEPS_PER_SECOND;
  /** BGMを流し始めるとき。曲の頭に約0.5秒の無音があるので、「スタート！」から1拍（1秒）あけて聞こえる */
  const BGM_START_STEP = START_STEP + 0.5 * STEPS_PER_SECOND;
  /** カウントの音が鳴り終わるまでの長さ */
  const COUNTDOWN_STEPS = 4.5 * STEPS_PER_SECOND;
  /** ゴールしたあと、右へ走り抜ける速さ */
  const GOAL_RUN_SPEED = 4.5;
  const MAGNET_RADIUS = 140;
  const MAGNET_SPEED = 7;
  const COIN_SIZE = 20;
  const DEFEAT_STEPS = 25;

  // Game Objects
  const player = {
    ...PLAYER,
    y: 0,
    vy: 0,
    jumpCount: 0,
    onGround: false,
    state: 'RUNNING',
  };

  let world = createWorld();
  const scenery = createScenery();
  /** ゴールの旗のポールの位置。エンドレスでは null */
  let goalX = null;
  /** STARTの旗のポールの位置。走っていないときは null */
  let startX = null;
  /** エンドレスで、次の区画を置く位置 */
  let nextChunkX = 0;

  const groundLine = () => canvas.height - BLOCK.height;
  const hasItem = (id) => saveData.ownedItems.includes(id);

  function maxJumps() {
    if (hasItem('infinite_jump')) return Infinity;
    return hasItem('double_jump') ? 2 : 1;
  }

  // --- Main Game Loop ---
  function update() {
    if (gameState !== 'playing' || isPaused) return;

    animFrameCounter++;
    if (isGoalSequence) {
      updateGoalRun();
      return;
    }

    step++;
    survivalTime = step / STEPS_PER_SECOND;
    const maxSpeed = currentMode === 'stage' ? findStage(currentStageId).maxSpeed : Infinity;
    const scrollSpeed = scrollSpeedAt(step, maxSpeed);

    moveWorld(world, scrollSpeed, step, () => playSE('fire'));
    scenery.update(scrollSpeed, canvas.width);
    startX -= scrollSpeed;
    if (goalX !== null) goalX -= scrollSpeed;
    if (step === BGM_START_STEP) startRunBGM();
    nextChunkX -= scrollSpeed;
    if (timeElement) {
      timeElement.textContent =
        goalX === null ? survivalTime.toFixed(1) : Math.max(0, Math.round(goalX - player.x));
    }

    const isFloating = hasItem('high_jump') && isInputHolding;
    const result = movePlayer(player, world, { isFloating });
    updatePlayerState();
    if (result === 'hit' || player.y > canvas.height + 50) {
      playSE('collision');
      gameOver();
      return;
    }
    if (result) {
      playSE('jump');
      result.state = 'defeated';
    }

    collectItems();
    removePassedItems();

    if (goalX !== null && goalX <= player.x + player.width / 2) {
      startGoalSequence();
      return;
    }
    if (currentMode === 'endless') addEndlessChunks();
  }

  /** 「スタート！」の瞬間に、走る人の真ん中が通る位置 */
  function startFlagX() {
    let x = PLAYER.x + PLAYER.width / 2;
    for (let i = 1; i <= START_STEP; i++) x += scrollSpeedAt(i);
    return x;
  }

  // 押した瞬間に鳴らし始めないと止められるブラウザがあるので、カウントの間は音を消して流しておく
  function prepareRunBGM() {
    playBGM('run');
    if (currentBgmAudio) currentBgmAudio.muted = true;
  }

  function startRunBGM() {
    if (!currentBgmAudio) return;
    currentBgmAudio.currentTime = 0;
    currentBgmAudio.muted = false;
  }

  function updatePlayerState() {
    if (player.onGround) player.state = 'RUNNING';
    else player.state = player.vy < 0 ? 'JUMPING' : 'FALLING';
  }

  function collectItems() {
    const isMagnetActive = hasItem('magnet_coin');
    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;
    const isPicked = ({ x, y }, size) =>
      isTouching(
        player,
        { x: x - size / 2, y: y - size / 2, width: size, height: size },
        0,
        0,
      );

    world.coins = world.coins.filter((coin) => {
      const distance = Math.hypot(centerX - coin.x, centerY - coin.y);
      if (isMagnetActive && distance > 0 && distance < MAGNET_RADIUS) {
        coin.x += ((centerX - coin.x) / distance) * MAGNET_SPEED;
        coin.y += ((centerY - coin.y) / distance) * MAGNET_SPEED;
      }
      if (!isPicked(coin, COIN_SIZE)) return true;

      playSE('coin');
      const value = hasItem('double_coins') ? 2 : 1;
      pickedCoins += 1;
      sessionCoins += value;
      // ステージのコインは、ゴールしたときにまとめて手に入る
      if (currentMode === 'endless') {
        saveData.coins += value;
        saveSaveData();
      } else {
        updateCoinsDisplay();
      }
      return false;
    });

    const { star } = world;
    if (star && !star.isTaken && isPicked(star, star.radius * 2)) {
      playSE('star');
      star.isTaken = true;
      hasStar = true;
      updateCoinsDisplay();
    }
  }

  function removePassedItems() {
    const isAhead = (item) => item.x + item.width > 0;
    ['blocks', 'platforms', 'obstacles', 'fireballs'].forEach((key) => {
      world[key] = world[key].filter(isAhead);
    });
    world.enemies = world.enemies.filter((e) => isAhead(e) && e.defeatTimer <= DEFEAT_STEPS);
    world.coins = world.coins.filter((coin) => coin.x > -COIN_SIZE);
  }

  function startGoalSequence() {
    isGoalSequence = true;
    playSE('goal');
    confetti = createConfetti(goalX, groundLine());
  }

  /** ゴールしたら景色を止め、右へ走り抜けてから暗くして、結果の画面へ進む */
  function updateGoalRun() {
    player.x += GOAL_RUN_SPEED;
    movePlayer(player, { ...world, platforms: [], obstacles: [], enemies: [], fireballs: [] });
    updatePlayerState();
    confetti = moveConfetti(confetti);
    if (player.x <= canvas.width) return;
    fadeAlpha += 0.04;
    if (fadeAlpha >= 1) {
      isGoalSequence = false;
      stageClear();
    }
  }

  function addEndlessChunks() {
    while (nextChunkX < canvas.width + BLOCK.width) {
      const chunk = createEndlessChunk(nextChunkX, step, groundLine());
      ['blocks', 'platforms', 'obstacles', 'enemies', 'coins'].forEach((key) => {
        world[key].push(...chunk.world[key]);
      });
      nextChunkX = chunk.end;
    }
  }

  // --- 描画処理 ---

  // 1. 図形描画による回転コイン (黄金の円 + スライド回転アニメ)
  function drawCoins(ctx, coinsList) {
    for (const c of coinsList) {
      ctx.save();
      ctx.translate(c.x, c.y);

      // 横幅を Math.cos で伸縮させて立体回転を演出 (速度を落として滑らか化)
      const scaleX = Math.abs(Math.cos(animFrameCounter * 0.035 + c.x));
      ctx.scale(Math.max(0.15, scaleX), 1);

      // 外枠黄金リング
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 内側輝きリング
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // 中央のワンポイント模様
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-1.5, -3.5, 3, 7);

      ctx.restore();
    }
  }

  function drawPlayer(ctx, p) {
    ctx.save();
    ctx.translate(p.x + p.width / 2, p.y + p.height / 2);

    if (p.state === 'GAMEOVER') {
      ctx.rotate(-0.38);
    } else {
      ctx.rotate(0.18);
    }

    const armAngle = Math.sin(animFrameCounter * 0.35) * 0.5;
    const legAngle = Math.sin(animFrameCounter * 0.35) * 0.55;

    // ① 足元の影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, p.height / 2 + 1, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // ② 全身青スーツ (青 #2563eb)
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    if (p.state === 'RUNNING') {
      ctx.beginPath();
      ctx.moveTo(-3, 4);
      ctx.lineTo(-3 - Math.sin(legAngle) * 8, p.height / 2 - 2);
      ctx.moveTo(3, 4);
      ctx.lineTo(3 + Math.sin(legAngle) * 8, p.height / 2 - 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-3, 4); ctx.lineTo(-6, p.height / 2 - 4);
      ctx.moveTo(3, 4);  ctx.lineTo(6, p.height / 2 - 4);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.roundRect(-7, -6, 14, 12, 4);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -11, 7.5, 0, Math.PI * 2);
    ctx.fill();

    if (p.state === 'RUNNING') {
      const armX1 = -2 - Math.cos(armAngle) * 8;
      const armY1 = 4;
      ctx.beginPath();
      ctx.moveTo(-2, -3); ctx.lineTo(armX1, armY1);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(armX1 - 1, armY1 + 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (p.state === 'GAMEOVER') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1, -13); ctx.lineTo(5, -9);
      ctx.moveTo(5, -13); ctx.lineTo(1, -9);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(1, -13, 7, 4, 1.5);
      ctx.fill();
    }

    ctx.strokeStyle = '#2563eb';
    if (p.state === 'RUNNING') {
      const armX2 = 2 + Math.cos(armAngle) * 8;
      const armY2 = 4;
      ctx.beginPath();
      ctx.moveTo(2, -3); ctx.lineTo(armX2, armY2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(armX2 + 1, armY2 + 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(2, -3); ctx.lineTo(7, -7);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawEnemies(ctx, enemiesList) {
    for (const e of enemiesList) {
      if (e.type === 'fire') {
        drawFireEnemy(ctx, e);
        continue;
      }
      ctx.save();
      ctx.translate(e.x + e.width / 2, e.y + e.height / 2);

      const dir = e.type === 'flying' ? -1 : (e.patrolDir || -1);

      if (e.type === 'ground') {
        const isDefeated = e.state === 'defeated';

        if (isDefeated) {
          ctx.scale(1.2, 0.45);
        }

        // Layer 1 [下レイヤー]: 赤い楕円の尻尾
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        const tailX = -dir * 12;
        ctx.ellipse(tailX, 2, 6, 3.5, tailDirAngle(dir), 0, Math.PI * 2);
        ctx.fill();

        // Layer 2 [メインボディ]
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.ellipse(0, -2, e.width / 2 - 2, e.height / 2 - 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // 三角耳
        ctx.beginPath();
        ctx.moveTo(-6, -8); ctx.lineTo(-10, -14); ctx.lineTo(-2, -9);
        ctx.moveTo(2, -8);  ctx.lineTo(10, -14);  ctx.lineTo(6, -9);
        ctx.fill();

        if (!isDefeated) {
          ctx.strokeStyle = '#8b5cf6';
          ctx.lineWidth = 3.5;
          ctx.lineCap = 'round';
          const legStep = Math.sin(animFrameCounter * 0.35) * 5;
          ctx.beginPath();
          ctx.moveTo(-5, 6); ctx.lineTo(-5 - legStep, 13);
          ctx.moveTo(5, 6);  ctx.lineTo(5 + legStep, 13);
          ctx.stroke();
        }

        // Layer 3 [顔パーツ]
        const faceOffsetX = dir * 3;

        if (isDefeated) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7 + faceOffsetX, -4); ctx.lineTo(-3 + faceOffsetX, 0);
          ctx.moveTo(-3 + faceOffsetX, -4); ctx.lineTo(-7 + faceOffsetX, 0);
          ctx.moveTo(3 + faceOffsetX, -4);  ctx.lineTo(7 + faceOffsetX, 0);
          ctx.moveTo(7 + faceOffsetX, -4);  ctx.lineTo(3 + faceOffsetX, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-4 + faceOffsetX, 4); ctx.lineTo(4 + faceOffsetX, 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-6 + faceOffsetX, -5, 3.5, 4);
          ctx.fillRect(3 + faceOffsetX, -5, 3.5, 4);

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4 + faceOffsetX, 2);
          ctx.lineTo(4 + faceOffsetX, 2);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          const fangX = faceOffsetX - dir * 3;
          ctx.fillRect(fangX, 3, 1.5, 2);
        }

      } else if (e.type === 'flying') {
        const isDefeated = e.state === 'defeated';

        if (isDefeated) {
          ctx.rotate(-0.45);
          if (Math.floor(e.defeatTimer / 3) % 2 === 0) {
            ctx.globalAlpha = 0.35;
          }
        }

        // Layer 1 [下レイヤー]: 紫のコウモリ型三角形の羽
        const wingFlap = isDefeated ? 0 : Math.sin(animFrameCounter * 0.4) * 6;
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(-15, -9 + wingFlap);
        ctx.lineTo(-10, 2);
        ctx.lineTo(-4, 4);
        ctx.moveTo(4, -2);
        ctx.lineTo(15, -9 + wingFlap);
        ctx.lineTo(10, 2);
        ctx.lineTo(4, 4);
        ctx.fill();

        // Layer 1 [下レイヤー]: 赤い尻尾
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const tailX = -dir * 6;
        ctx.moveTo(0, 5);
        ctx.lineTo(tailX, 12);
        ctx.lineTo(tailX + (-dir * 4), 10);
        ctx.stroke();

        // Layer 2 [メインボディ]
        ctx.fillStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.arc(0, 0, e.width / 2 - 2, 0, Math.PI * 2);
        ctx.fill();

        // Layer 3 [前レイヤー]: 白い角
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-5, -7); ctx.lineTo(-8, -14); ctx.lineTo(-2, -9);
        ctx.moveTo(5, -7);  ctx.lineTo(8, -14);  ctx.lineTo(2, -9);
        ctx.fill();

        // Layer 4 [顔パーツ]
        const faceOffsetX = dir * 3;

        if (isDefeated) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6 + faceOffsetX, -3); ctx.lineTo(-2 + faceOffsetX, 1);
          ctx.moveTo(-2 + faceOffsetX, -3); ctx.lineTo(-6 + faceOffsetX, 1);
          ctx.moveTo(2 + faceOffsetX, -3);  ctx.lineTo(6 + faceOffsetX, 1);
          ctx.moveTo(6 + faceOffsetX, -3);  ctx.lineTo(2 + faceOffsetX, 1);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-4 + faceOffsetX, 4); ctx.lineTo(4 + faceOffsetX, 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-6 + faceOffsetX, -4, 3.5, 4);
          ctx.fillRect(3 + faceOffsetX, -4, 3.5, 4);

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-4 + faceOffsetX, 2);
          ctx.lineTo(4 + faceOffsetX, 2);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          const fangX = faceOffsetX - dir * 3;
          ctx.fillRect(fangX, 3, 1.5, 2);
        }
      }

      ctx.restore();
    }
  }

  function tailDirAngle(dir) {
    return dir > 0 ? -0.2 : 0.2;
  }

  function drawObstacles(ctx, obsList) {
    for (const obs of obsList) {
      ctx.save();
      ctx.translate(obs.x, obs.y);

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(obs.width / 2, 0);
      ctx.lineTo(obs.width, obs.height);
      ctx.lineTo(0, obs.height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, obs.height - 4, obs.width - 6, 2.5);

      ctx.restore();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Scenery
    scenery.draw(ctx, canvas.width, groundLine());

    // 2. Draw Blocks (Ground)
    for (const block of world.blocks) {
      const gGrad = ctx.createLinearGradient(0, block.y, 0, block.y + block.height);
      gGrad.addColorStop(0, '#10b981');
      gGrad.addColorStop(1, '#047857');
      ctx.fillStyle = gGrad;
      ctx.fillRect(block.x, block.y, block.width, block.height);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(block.x, block.y, block.width, 3);
    }

    drawPlatforms(ctx, world.platforms);

    // 3. Draw Start & Goal Flags
    if (startX !== null) drawFlag(ctx, 'START', startX, groundLine());
    if (goalX !== null) drawFlag(ctx, 'GOAL', goalX, groundLine());

    // 4. Draw Coins & Star
    drawCoins(ctx, world.coins);
    drawStar(ctx, world.star);

    // 5. Draw Obstacles
    drawObstacles(ctx, world.obstacles);

    // 6. Draw Enemies
    drawEnemies(ctx, world.enemies);
    drawFireballs(ctx, world.fireballs);

    // 7. Draw Player
    drawPlayer(ctx, player);
    drawConfetti(ctx, confetti);

    if (gameState === 'playing') {
      const text = isGoalSequence ? 'ゴール！' : countdownText(step);
      const size = isGoalSequence ? TEXT_SIZES.goal : TEXT_SIZES.countdown;
      if (text) drawBigText(ctx, text, canvas.width, size);
    }

    // 8. Draw Fade Out overlay
    if (fadeAlpha > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, fadeAlpha)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  // 1秒間の描画回数は画面によって違うため、進む回数は時間で決める（1秒に60回）
  const STEP_MS = 1000 / STEPS_PER_SECOND;
  const MAX_STEPS_PER_FRAME = 5;
  // 60Hz の画面では描画の間隔がわずかに揺れるので、その分を見込まないと進まないコマができる
  const FRAME_JITTER_MS = 3;
  let previousFrameTime = null;
  let unprocessedTime = 0;

  function loop(frameTime) {
    const elapsed = previousFrameTime === null ? STEP_MS : frameTime - previousFrameTime;
    previousFrameTime = frameTime;
    // タブを離れていた間などの長い空白は、まとめて進めない
    unprocessedTime = Math.min(unprocessedTime + elapsed, STEP_MS * MAX_STEPS_PER_FRAME);

    while (unprocessedTime >= STEP_MS - FRAME_JITTER_MS) {
      update();
      unprocessedTime -= STEP_MS;
    }
    draw();
    requestAnimationFrame(loop);
  }

  function handleInputStart(e) {
    if (isGoalSequence) return; // ゴール演出中は操作不可

    if (e && e.target) {
      const target = e.target;
      const tagName = target.tagName ? target.tagName.toLowerCase() : '';
      if (
        tagName === 'button' ||
        tagName === 'input' ||
        tagName === 'select' ||
        tagName === 'label' ||
        target.closest('.config-modal') ||
        target.closest('.modal-overlay') ||
        target.closest('#config-modal') ||
        target.closest('#retire-modal') ||
        target.closest('#howto-modal') ||
        target.classList.contains('icon-config')
      ) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    }

    isInputHolding = true;

    if (gameState === 'playing' && !isPaused) {
      if (player.jumpCount < maxJumps()) {
        playSE('jump');
        jump(player);
      }
    }
  }

  function handleInputEnd() {
    isInputHolding = false;
  }

  wrapper.addEventListener('mousedown', handleInputStart);
  wrapper.addEventListener('touchstart', handleInputStart, { passive: false });
  window.addEventListener('mouseup', handleInputEnd);
  window.addEventListener('touchend', handleInputEnd);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      // プレイ中以外はページのスクロール等ブラウザ既定動作を妨げない
      if (gameState !== 'playing' || isPaused) return;
      if (!isInputHolding) {
        handleInputStart(e);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      handleInputEnd();
    }
  });

  function startGame(mode = 'endless', stageId = 1) {
    currentMode = mode;
    currentStageId = stageId;
    isGoalSequence = false;
    fadeAlpha = 0;
    confetti = [];
    stopBGM();
    prepareRunBGM();
    startX = startFlagX();
    stopCountdown();
    countdownAudio = playSE('countdown');
    if (mode === 'stage') prepareStarSE();

    if (gameHud) gameHud.style.display = 'flex';
    const bottomHud = document.getElementById('bottom-hud');
    if (bottomHud) bottomHud.style.display = 'block';

    const modeLabel = document.getElementById('hud-mode-label');
    const unitLabel = document.getElementById('hud-unit-label');
    if (mode === 'endless') {
      if (modeLabel) modeLabel.textContent = '記録';
      if (unitLabel) unitLabel.textContent = '秒';
      const subLabel = document.getElementById('hud-sub-label');
      if (subLabel) subLabel.textContent = '';
    } else {
      // ステージモード: 「ステージ N」の横にゴールまでの距離を表示
      if (modeLabel) modeLabel.textContent = `ステージ ${stageId}`;
      if (unitLabel) unitLabel.textContent = '';
      const subLabel = document.getElementById('hud-sub-label');
      if (subLabel) subLabel.textContent = '\u30b4\u30fc\u30eb\u307e\u3067: ';
      // ゴール距離はゲームループで毎フレーム更新する
    };

    // HUDの要素表示制御 (エンドレス: ベスト表示, ステージ: 所持コイン表示)
    const hudHighscoreWrap = document.getElementById('hud-highscore-wrap');
    const hudCoinsWrap = document.getElementById('hud-coins-wrap');
    if (mode === 'endless') {
      if (hudHighscoreWrap) hudHighscoreWrap.style.display = 'flex';
      if (hudCoinsWrap) hudCoinsWrap.style.display = 'none';
    } else {
      if (hudHighscoreWrap) hudHighscoreWrap.style.display = 'none';
      if (hudCoinsWrap) hudCoinsWrap.style.display = 'block';
    }

    gameState = 'playing';
    isPaused = false;
    hideScreen(startScreen);
    hideScreen(stageModeScreen);
    hideScreen(shopScreen);
    hideScreen(resultScreen);

    step = 0;
    survivalTime = 0;
    sessionCoins = 0;
    pickedCoins = 0;
    // 前に取ってゴールした星は、もう出さずに跡だけを見せる
    hasStar = mode === 'stage' && achievedGoals(saveData, stageId).includes('star');

    if (timeElement) timeElement.textContent = '0.0';
    updateCoinsDisplay();

    animFrameCounter = 0;

    // Reset Player
    player.x = PLAYER.x;
    player.y = groundLine() - player.height;
    player.vy = 0;
    player.jumpCount = 0;
    player.onGround = true;
    player.state = 'RUNNING';

    scenery.reset(canvas.width);

    if (mode === 'stage') {
      world = buildStage(STAGE_LAYOUTS[stageId], groundLine());
      world.star.isTaken = hasStar;
      goalX = STAGE_LAYOUTS[stageId].goalX;
    } else {
      world = createFlatWorld(FLAT_START);
      goalX = null;
      nextChunkX = FLAT_START;
      addEndlessChunks();
    }
  }

  function createFlatWorld(width) {
    const flat = createWorld();
    for (let x = 0; x < width; x += BLOCK.width) {
      flat.blocks.push(createBlock(x, groundLine()));
    }
    return flat;
  }

  function stageClear() {
    gameState = 'stageclear';
    stopBGM();
    playSE('stage_clear');

    if (gameHud) gameHud.style.display = 'none';
    const bottomHud = document.getElementById('bottom-hud');
    if (bottomHud) bottomHud.style.display = 'none';

    // 次のステージ解放
    if (currentStageId <= 3 && saveData.unlockedStages <= currentStageId) {
      saveData.unlockedStages = currentStageId + 1;
    }

    const reward = recordGoals(saveData, currentStageId, { pickedCoins, hasStar });
    sessionCoins += reward;
    saveData.coins += sessionCoins;
    saveSaveData();
    renderResultGoals();

    const resTitle = document.getElementById('result-title');
    const resCoins = document.getElementById('result-coins-earned');
    const resultScoreRow = document.getElementById('result-score-row');
    const stageSelectBtn = document.getElementById('stage-select-btn');

    if (resTitle) { resTitle.style.display = ''; resTitle.textContent = `ステージ${currentStageId} クリア！`; }
    if (resultScoreRow) resultScoreRow.style.display = 'none'; // ステージモードでは記録行を非表示
    if (resCoins) resCoins.textContent = sessionCoins;

    if (stageSelectBtn) stageSelectBtn.style.display = 'block';
    if (shareBtn) shareBtn.style.display = 'none';

    showScreen(resultScreen);
  }

  function renderResultGoals() {
    if (!resultGoalsEl) return;
    const isStage = currentMode === 'stage';
    resultGoalsEl.hidden = !isStage;
    resultGoalsEl.innerHTML = isStage ? goalListHtml(saveData, currentStageId) : '';
  }

  function gameOver() {
    stopBGM();
    stopCountdown();
    renderResultGoals();
    if (gameHud) gameHud.style.display = 'none';
    gameState = 'gameover';
    player.state = 'GAMEOVER';
    const bottomHud = document.getElementById('bottom-hud');
    if (bottomHud) bottomHud.style.display = 'none';

    const resTitle = document.getElementById('result-title');
    const resLabel = document.getElementById('result-label');
    const resUnit = document.getElementById('result-unit');
    const resCoins = document.getElementById('result-coins-earned');
    const resultScoreRow = document.getElementById('result-score-row');
    const stageSelectBtn = document.getElementById('stage-select-btn');

    if (currentMode === 'endless') {
      // エンドレスモード: タイトル行は非表示、記録行を先頭に表示
      if (resTitle) resTitle.style.display = 'none';
      if (resultScoreRow) resultScoreRow.style.display = 'block';
      if (resLabel) resLabel.textContent = '到達記録';
      if (resUnit) resUnit.textContent = '秒';
      if (finalTimeElement) finalTimeElement.textContent = survivalTime.toFixed(1);
    } else {
      // ステージモード: タイトル行に「ゲームオーバー」、記録行を非表示
      if (resTitle) { resTitle.style.display = ''; resTitle.textContent = 'ゲームオーバー'; }
      if (resultScoreRow) resultScoreRow.style.display = 'none';
    }
    if (resCoins) resCoins.textContent = currentMode === 'stage' ? 0 : sessionCoins;

    if (stageSelectBtn) stageSelectBtn.style.display = currentMode === 'stage' ? 'block' : 'none';
    if (shareBtn) shareBtn.style.display = currentMode === 'endless' ? 'block' : 'none';

    showScreen(resultScreen);

    if (currentMode === 'endless' && survivalTime > highScore) {
      highScore = survivalTime;
      localStorage.setItem('runaction_highscore', highScore.toString());
      if (highscoreElement) highscoreElement.textContent = highScore.toFixed(1);
    }

    if (shareBtn) {
      const shareText = `記録 ${survivalTime.toFixed(1)} 秒！(獲得コイン: ${sessionCoins}) #MyPortfolioAction`;
      const shareUrl = window.location.href;
      const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
      shareBtn.onclick = (e) => {
        e.stopPropagation();
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
      };
    }
  }

  let currentRunAchieveTab = 'all';

  function openRunAchieveDetail(item) {
    const modal = document.getElementById('achieve-detail-modal');
    const badge = document.getElementById('achieve-detail-badge');
    const title = document.getElementById('achieve-detail-title');
    const cond = document.getElementById('achieve-detail-cond');
    const desc = document.getElementById('achieve-detail-desc');
    if (!modal) return;

    const unlocked = item.isUnlocked(saveData, highScore);

    if (badge) {
      badge.textContent = unlocked ? '達成済み' : '未達成';
      badge.className = `achieve-detail-badge ${unlocked ? 'unlocked' : 'locked'}`;
    }
    if (title) title.textContent = unlocked ? item.title : '？？？';
    if (cond) {
      const product = ITEM_DB.find((i) => i.id === item.itemId);
      const isHidden = product && !isReleased(product, saveData);
      cond.textContent = isHidden ? item.cond.replace(product.name, '？？？') : item.cond;
    }
    if (desc) desc.textContent = unlocked ? item.desc : '？？？';

    playSE('confirm');
    modal.style.display = 'flex';
  }

  function renderRunAchievements() {
    const cardGrid = document.getElementById('achievements-card-grid');
    const summaryBox = document.getElementById('achievements-summary-box');
    if (!cardGrid) return;

    const totalCount = RUN_ACHIEVEMENTS.length;
    const unlockedCount = RUN_ACHIEVEMENTS.filter(a => a.isUnlocked(saveData, highScore)).length;

    if (summaryBox) {
      summaryBox.innerHTML = `達成度: <strong>${unlockedCount} / ${totalCount}</strong> (${Math.round((unlockedCount / totalCount) * 100)}%) | 最高記録: <strong>${highScore > 0 ? highScore.toFixed(1) + '秒' : '未記録'}</strong>`;
    }

    const filtered = RUN_ACHIEVEMENTS.filter(a => currentRunAchieveTab === 'all' || a.cat === currentRunAchieveTab);

    cardGrid.innerHTML = filtered.map(a => {
      const unlocked = a.isUnlocked(saveData, highScore);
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
        const targetItem = RUN_ACHIEVEMENTS.find(item => item.id === id);
        if (targetItem) openRunAchieveDetail(targetItem);
      });
    });
  }

  setupAchievementsUI({
    tabBarId: 'run-achieve-tab-bar',
    playSE,
    onOpen: () => {
      playBGM('achieve');
      renderRunAchievements();
    },
    onTabChange: (tab) => {
      currentRunAchieveTab = tab;
      renderRunAchievements();
    },
    onClose: stopBGM,
    clearSaveData: () => {
      localStorage.removeItem('runaction_save_v2');
      localStorage.removeItem('runaction_highscore');
    },
  });

  // --- ステージモード画面のレンダリング ---
  function renderStageModeScreen() {
    if (!stageListEl) return;
    stageListEl.innerHTML = '';
    updateCoinsDisplay();
    playBGM('field');
    hideScreen(startScreen);
    hideScreen(shopScreen);
    showScreen(stageModeScreen);

    STAGE_CONFIG.forEach((stage) => {
      const isUnlocked = stage.id <= saveData.unlockedStages;
      const isCleared = stage.id < saveData.unlockedStages;
      const btn = document.createElement('button');
      btn.className = 'btn-stage-td';
      if (isUnlocked) btn.classList.add(isCleared ? 'stage-cleared' : 'stage-latest');
      if (!isUnlocked) btn.disabled = true;

      btn.innerHTML = stageButtonHtml(saveData, stage);

      if (isUnlocked) {
        btn.onclick = (e) => {
          e.stopPropagation();
          playSE('cursor');
          openStageConfirm(stage);
        };
      }
      stageListEl.appendChild(btn);
    });
  }

  // --- 始める前の確認 ---
  const stageConfirmModal = document.getElementById('stage-confirm-modal');
  let confirmingStageId = 1;

  function openStageConfirm(stage) {
    confirmingStageId = stage.id;
    document.getElementById('stage-confirm-title').textContent = stage.name;
    document.getElementById('stage-confirm-goals').innerHTML = goalConditionsHtml(
      saveData,
      stage.id,
    );
    showScreen(stageConfirmModal);
  }

  document.getElementById('stage-confirm-back-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('cancel');
    hideScreen(stageConfirmModal);
  });
  document.getElementById('stage-confirm-start-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playSE('confirm');
    hideScreen(stageConfirmModal);
    startGame('stage', confirmingStageId);
  });

  // --- ショップ画面のレンダリング ---
  function renderShopScreen() {
    if (!shopItemsGridEl) return;
    shopItemsGridEl.innerHTML = '';
    updateCoinsDisplay();
    hideScreen(stageModeScreen);
    showScreen(shopScreen);

    ITEM_DB.forEach((item) => {
      const isOwned = hasItem(item.id);
      const isUnlocked = isReleased(item, saveData);

      const row = document.createElement('div');
      row.className = 'shop-item-row';
      const imgSrc = item.img.src || item.img;

      let actionHtml;
      if (isOwned) {
        actionHtml = `<button class="btn btn-secondary btn-buy" disabled>購入済み</button>`;
      } else if (!isUnlocked) {
        actionHtml = `<button class="btn btn-secondary btn-buy item-unreleased" disabled>？ G</button>`;
      } else {
        const canBuy = saveData.coins >= item.price;
        actionHtml = `<button class="btn btn-primary btn-buy" ${canBuy ? '' : 'disabled'}>購入 (${item.price} G)</button>`;
      }

      const name = isUnlocked ? item.name : '？？？';
      const desc = isUnlocked
        ? item.desc
        : `ステージ${item.requiredStage}の目標を3つ達成すると入荷`;
      const icon = isUnlocked
        ? `<img src="${imgSrc}" alt="${name}" class="shop-item-img" />`
        : '<span class="shop-item-unknown">？</span>';

      row.innerHTML = `
        <div class="shop-item-icon-box">${icon}</div>
        <div class="shop-item-info">
          <div class="shop-item-name">${name}</div>
          <div class="shop-item-desc">${desc}</div>
        </div>
        <div class="shop-item-actions">
          ${actionHtml}
        </div>
      `;

      const buyBtn = row.querySelector('.btn-buy');
      if (buyBtn && !isOwned && isUnlocked) {
        buyBtn.onclick = (e) => {
          e.stopPropagation();
          if (saveData.coins >= item.price) {
            playSE('confirm');
            saveData.coins -= item.price;
            saveData.ownedItems.push(item.id);
            saveSaveData();
            renderShopScreen();
          }
        };
      }

      shopItemsGridEl.appendChild(row);
    });
  }

  const stageSelectBtn = document.getElementById('stage-select-btn');
  if (stageSelectBtn) {
    stageSelectBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cancel');
      hideScreen(resultScreen);
      renderStageModeScreen();
    });
  }

  // --- UI イベントリスナーの接続 ---
  if (startBtn)
    startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('confirm');
      startGame('endless', 1);
    });

  if (stageBtn)
    stageBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      renderStageModeScreen();
    });

  if (stageBackBtn) {
    stageBackBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cancel');
      stopBGM();
      hideScreen(stageModeScreen);
      showScreen(startScreen);
    });
    stageBackBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    stageBackBtn.addEventListener('touchstart', (e) => e.stopPropagation());
  }

  if (shopBtn)
    shopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      renderShopScreen();
    });

  if (shopBackBtn) {
    shopBackBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cancel');
      hideScreen(shopScreen);
      renderStageModeScreen();
    });
    shopBackBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    shopBackBtn.addEventListener('touchstart', (e) => e.stopPropagation());
  }
    
  if (closeItemSettingBtn)
    closeItemSettingBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cancel');
      if (itemSettingModal) itemSettingModal.classList.remove('active');
      if (modalOverlay) modalOverlay.classList.remove('active');
      if (
        gameState === 'playing' &&
        isPaused &&
        !document.getElementById('config-modal')?.classList.contains('active') &&
        !document.getElementById('credits-modal')?.classList.contains('active') &&
        !document.getElementById('retire-modal')?.classList.contains('active')
      ) {
        resumeGame();
      }
    });

  if (retryBtn)
    retryBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('confirm');
      startGame(currentMode, currentStageId);
    });

  if (titleBtn) {
    titleBtn.addEventListener('click', () => {
      playSE('cancel');
      stopBGM();
      hideScreen(resultScreen);
      hideScreen(stageModeScreen);
      hideScreen(shopScreen);
      showScreen(startScreen);
      if (gameHud) gameHud.style.display = 'none';
      const bottomHud = document.getElementById('bottom-hud');
      if (bottomHud) bottomHud.style.display = 'none';
      updateCoinsDisplay();
    });
  }

  if (howtoBtn)
    howtoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      if (howtoModal) howtoModal.classList.add('active');
      if (modalOverlay) modalOverlay.classList.add('active');
    });

  if (closeHowtoBtn)
    closeHowtoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      if (howtoModal) howtoModal.classList.remove('active');
      if (modalOverlay) modalOverlay.classList.remove('active');
      if (
        gameState === 'playing' &&
        isPaused &&
        !document.getElementById('config-modal')?.classList.contains('active') &&
        !document.getElementById('credits-modal')?.classList.contains('active') &&
        !document.getElementById('retire-modal')?.classList.contains('active')
      ) {
        resumeGame();
      }
    });

  if (modalOverlay) {
    modalOverlay.addEventListener('click', () => {
      if (howtoModal) howtoModal.classList.remove('active');
      if (configModal) configModal.classList.remove('active');
      if (itemSettingModal) itemSettingModal.classList.remove('active');
      const credM = document.getElementById('credits-modal');
      if (credM) credM.classList.remove('active');
      const retM = document.getElementById('retire-modal');
      if (retM) retM.classList.remove('active');
      modalOverlay.classList.remove('active');

      if (gameState === 'playing' && isPaused) {
        resumeGame();
      }
    });
  }

  const _cfgBtn1 = document.getElementById('config-btn');
  const _cfgBtn2 = document.getElementById('hud-config-btn');
  const _cfgBtn3 = document.getElementById('stage-config-btn');
  const _cfgBtn4 = document.getElementById('shop-config-btn');
  const openConfig = (e) => {
    e.stopPropagation();
    playSE('cursor');
    if (gameState === 'playing' && !isPaused) pauseGame();
    if (configModal) configModal.classList.add('active');
    if (modalOverlay) modalOverlay.classList.add('active');
  };

  [_cfgBtn1, _cfgBtn2, _cfgBtn3, _cfgBtn4].forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', openConfig);
      btn.addEventListener('mousedown', (e) => e.stopPropagation());
      btn.addEventListener('touchstart', (e) => e.stopPropagation());
    }
  });

  if (closeConfigBtn) {
    closeConfigBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSE('cursor');
      if (configModal) configModal.classList.remove('active');
      if (modalOverlay) modalOverlay.classList.remove('active');
      if (
        gameState === 'playing' &&
        isPaused &&
        !document.getElementById('credits-modal')?.classList.contains('active') &&
        !document.getElementById('retire-modal')?.classList.contains('active')
      ) {
        resumeGame();
      }
    });
    closeConfigBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    closeConfigBtn.addEventListener('touchstart', (e) => e.stopPropagation());
  }

  bindModalButton('retire-btn', () => {
    playSE('cursor');
    if (gameState === 'playing' && !isPaused) pauseGame();
    openModal('retire-modal');
  });
  bindModalButton('close-retire-btn', () => {
    playSE('cursor');
    closeModal('retire-modal');
    if (gameState === 'playing' && isPaused) resumeGame();
  });
  bindModalButton(
    'retire-retry-btn',
    () => {
      playSE('confirm');
      closeModal('retire-modal');
      startGame(currentMode, currentStageId);
    },
    { stopPointer: false },
  );
  bindModalButton(
    'retire-title-btn',
    () => {
      playSE('cancel');
      stopBGM();
      stopCountdown();
      closeModal('retire-modal');
      gameState = 'start';
      isPaused = false;
      hideScreen(resultScreen);
      hideScreen(stageModeScreen);
      hideScreen(shopScreen);
      showScreen(startScreen);
      if (gameHud) gameHud.style.display = 'none';
      const bottomHud = document.getElementById('bottom-hud');
      if (bottomHud) bottomHud.style.display = 'none';
      updateCoinsDisplay();
    },
    { stopPointer: false },
  );

  bindModalButton('credits-btn', () => {
    playSE('cursor');
    document.getElementById('config-modal')?.classList.remove('active');
    openModal('credits-modal');
  });
  bindModalButton('close-credits-btn-x', () => {
    playSE('cursor');
    closeModal('credits-modal');
    if (
      gameState === 'playing' &&
      isPaused &&
      !isModalOpen('config-modal') &&
      !isModalOpen('retire-modal')
    ) {
      resumeGame();
    }
  });

  bindModalButton('howto-btn-in-config', () => {
    playSE('cursor');
    document.getElementById('config-modal')?.classList.remove('active');
    openModal('howto-modal');
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn, .icon-config');
    if (btn) {
      const id = btn.id;
      if (id !== 'start-btn' && id !== 'retry-btn' && id !== 'title-btn') {
        playSE('cursor');
      }
    }
  });


  function initWorld() {
    resizeCanvas();
    player.y = groundLine() - player.height;
    player.state = 'RUNNING';
    world = createFlatWorld(canvas.width + BLOCK.width * 2);
    scenery.reset(canvas.width);
  }

  initWorld();
  // Start Loop
  requestAnimationFrame(loop);
})();
