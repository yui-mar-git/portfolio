import {
  MAX_UPGRADE_LEVEL,
  UPGRADES,
  VIEW_WIDTH,
  describeUpgrade,
  upgradeIds,
} from '../../data/bullet-heaven/config';
import { upgradeIcon } from '../../data/bullet-heaven/upgrade-icons';
import { BULLET_HEAVEN_ACHIEVEMENTS } from '../../data/bullet-heaven/achievements';
import { setupAchievementsUI } from '../common/achievements-ui.js';
import { bindModalButton, closeModal, isModalOpen, openModal } from '../common/game-modals.js';
import { playBGM, playSE, setBGMPaused, stopBGM } from './audio.js';
import { Engine } from './engine';
import { Renderer } from './renderer';

const STORAGE_KEY = 'bulletheaven_record';
const EMPTY_RECORD = { bestTime: 0, bestKills: 0, bestLevel: 0, totalKills: 0, clears: 0 };
const STEP = 1 / 60;
/** 処理が追いつかないときに、1回の描画でまとめて進める上限。超えたぶんは捨てて、固まるのを防ぐ */
const MAX_STEPS = 4;
/** スティックの半径。画面の縮小に関係なく、指の動きに対する効き方をそろえるため、表示上の px で決める */
const STICK_RANGE = 46;
const PAUSE_MODALS = ['config-modal', 'credits-modal', 'howto-modal', 'retire-modal'];
const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

const element = (id) => document.getElementById(id);
const canvas = element('bullet-heaven-canvas');
const renderer = new Renderer(canvas);
const backButton = element('global-back-btn');
const levelUpScreen = element('levelup-screen');
const resultScreen = element('result-screen');
const startScreen = element('start-screen');
const upgradeModal = element('upgrade-detail-modal');

const stick = {
  active: false,
  pointerId: -1,
  originX: 0,
  originY: 0,
  x: 0,
  y: 0,
  range: STICK_RANGE,
};
const pressedKeys = new Set();
let engine = null;
let lastTime = 0;
let accumulator = 0;
let countedKills = 0;
let record = loadRecord();

function loadRecord() {
  try {
    return { ...EMPTY_RECORD, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch {
    return { ...EMPTY_RECORD };
  }
}

/** 続けて遊べるため、途中で何度呼んでも同じ敵を二重に数えない */
function saveRecord({ cleared = false } = {}) {
  record = {
    bestTime: Math.max(record.bestTime, Math.floor(engine.time)),
    bestKills: Math.max(record.bestKills, engine.kills),
    bestLevel: Math.max(record.bestLevel, engine.level),
    totalKills: record.totalKills + engine.kills - countedKills,
    clears: record.clears + (cleared ? 1 : 0),
  };
  countedKills = engine.kills;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function setText(id, text) {
  const target = element(id);
  if (target.textContent !== text) target.textContent = text;
}

function showScreen(screen) {
  for (const candidate of [startScreen, levelUpScreen, resultScreen]) {
    candidate.style.display = candidate === screen ? 'flex' : 'none';
  }
}

function releaseControls() {
  stick.active = false;
  pressedKeys.clear();
}

function startGame() {
  engine = new Engine();
  countedKills = 0;
  accumulator = 0;
  releaseControls();
  renderer.resize();
  showScreen(null);
  backButton.style.display = 'flex';
  setText('hud-best', formatTime(record.bestTime));
  renderUpgradeBar();
  playBGM('main');
}

function backToTitle() {
  if (engine) saveRecord();
  engine = null;
  backButton.style.display = 'none';
  showScreen(startScreen);
  stopBGM();
}

function showLevelUp() {
  releaseControls();
  setText('levelup-title', `LEVEL ${engine.level}`);
  const list = element('levelup-choices');
  list.replaceChildren(...engine.choices.map(createChoiceButton));
  showScreen(levelUpScreen);
  list.firstElementChild.focus({ preventScroll: true });
}

function createUpgradeIcon(id, className) {
  const icon = document.createElement('img');
  icon.src = upgradeIcon(id);
  icon.alt = '';
  icon.className = className;
  return icon;
}

function renderUpgradeBar() {
  const owned = upgradeIds.filter((id) => engine.upgrades[id] > 0);
  const buttons = owned.map((id) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'upgrade-item';
    button.title = UPGRADES[id].name;
    button.setAttribute('aria-label', `${UPGRADES[id].name} レベル${engine.upgrades[id]}`);
    const level = document.createElement('span');
    level.className = 'upgrade-level';
    level.textContent = engine.upgrades[id];
    button.append(createUpgradeIcon(id, 'upgrade-icon'), level);
    button.addEventListener('click', () => showUpgradeDetail(id));
    return button;
  });
  element('hud-upgrades').replaceChildren(...buttons);
}

/** 開いている間は isPaused でゲームが止まる */
function showUpgradeDetail(id) {
  if (engine?.state !== 'playing') return;
  playSE('confirm');
  releaseControls();
  const level = engine.upgrades[id];
  element('upgrade-detail-icon').src = upgradeIcon(id);
  setText('upgrade-detail-title', `${UPGRADES[id].name}（${UPGRADES[id].kind}）`);
  setText('upgrade-detail-effect', UPGRADES[id].first);
  setText('upgrade-detail-now-label', `【今のレベル】 ${level} / ${MAX_UPGRADE_LEVEL}`);
  setText('upgrade-detail-now', describeUpgrade(id, level, engine.upgrades));
  const next = { ...engine.upgrades, [id]: level + 1 };
  setText(
    'upgrade-detail-next',
    level < MAX_UPGRADE_LEVEL ? describeUpgrade(id, level + 1, next) : 'これ以上は上がりません',
  );
  upgradeModal.style.display = 'flex';
  element('btn-upgrade-detail-close').focus({ preventScroll: true });
}

function createChoiceButton(choice) {
  const current = engine.upgrades[choice] ?? 0;
  const upgrade = UPGRADES[choice] ?? { name: '回復', kind: '回復', first: '体力が40回復する' };
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'levelup-choice';

  const kind = document.createElement('span');
  kind.className = 'choice-kind';
  kind.textContent =
    choice === 'recover' || current > 0 ? upgrade.kind : `${upgrade.kind}・新しく覚える`;
  const name = document.createElement('span');
  name.className = 'choice-name';
  name.textContent = current > 0 ? `${upgrade.name} Lv${current} → ${current + 1}` : upgrade.name;
  const description = document.createElement('span');
  description.className = 'choice-description';
  description.textContent = current > 0 ? upgrade.next : upgrade.first;
  if (choice in UPGRADES) button.append(createUpgradeIcon(choice, 'choice-icon'));
  button.append(kind, name, description);

  button.addEventListener('click', () => {
    playSE('confirm');
    engine.choose(choice);
    renderUpgradeBar();
    if (engine.state === 'levelup') showLevelUp();
    else showScreen(null);
  });
  return button;
}

function showResult() {
  const cleared = engine.state === 'clear';
  const previousBest = record.bestTime;
  saveRecord({ cleared });
  releaseControls();
  setText('result-title', cleared ? 'STAGE CLEAR' : 'GAME OVER');
  setText('result-time', formatTime(engine.time));
  setText('result-kills', engine.kills.toLocaleString());
  setText('result-best', formatTime(record.bestTime));
  element('new-record-tag').style.display = record.bestTime > previousBest ? 'block' : 'none';
  element('btn-continue').style.display = cleared ? 'inline-flex' : 'none';
  showScreen(resultScreen);
  if (!cleared) stopBGM();
}

function updateHud() {
  setText('hud-time', formatTime(engine.time));
  setText('hud-level', String(engine.level));
  setText('hud-kills', engine.kills.toLocaleString());
  element('hud-exp').style.width = `${Math.min(100, (engine.exp / engine.expNeeded) * 100)}%`;
  const hasBoss = engine.bossIndex >= 0;
  element('hud-boss').style.display = hasBoss ? 'block' : 'none';
  if (hasBoss) element('hud-boss-hp').style.width = `${engine.bossHpRate * 100}%`;
}

function readInput() {
  if (stick.active) {
    return [(stick.x - stick.originX) / stick.range, (stick.y - stick.originY) / stick.range];
  }
  let x = 0;
  let y = 0;
  for (const code of pressedKeys) {
    x += MOVE_KEYS[code][0];
    y += MOVE_KEYS[code][1];
  }
  return [Math.sign(x), Math.sign(y)];
}

const isPaused = () =>
  document.hidden ||
  upgradeModal.style.display === 'flex' ||
  PAUSE_MODALS.some((id) => isModalOpen(id));

function handleEvents() {
  for (const event of engine.events) playSE(event);
  engine.events.length = 0;
  if (engine.state === 'levelup') showLevelUp();
  else if (engine.state !== 'playing') showResult();
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  if (!engine) return;

  if (isPaused()) {
    accumulator = 0;
    releaseControls();
    return;
  }
  if (engine.state !== 'playing') return;

  accumulator = Math.min(accumulator + elapsed, STEP * MAX_STEPS);
  const [x, y] = readInput();
  while (accumulator >= STEP && engine.state === 'playing') {
    engine.step(STEP, x, y);
    accumulator -= STEP;
  }
  renderer.draw(engine, stick);
  updateHud();
  handleEvents();
}

function pointerPosition(e) {
  // 画面の幅に合わせて縮小表示されるため、ゲーム内の座標に直す
  const rect = canvas.getBoundingClientRect();
  const rate = VIEW_WIDTH / rect.width;
  return [(e.clientX - rect.left) * rate, (e.clientY - rect.top) * rate];
}

canvas.addEventListener('pointerdown', (e) => {
  if (stick.active || engine?.state !== 'playing') return;
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = pointerPosition(e);
  Object.assign(stick, {
    active: true,
    pointerId: e.pointerId,
    originX: x,
    originY: y,
    x,
    y,
    range: (STICK_RANGE * VIEW_WIDTH) / canvas.getBoundingClientRect().width,
  });
});

canvas.addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.pointerId) return;
  const [x, y] = pointerPosition(e);
  const distance = Math.hypot(x - stick.originX, y - stick.originY);
  if (distance > stick.range) {
    // 指が離れすぎたら起点を引き寄せ、向きを変えたときにすぐ反応するようにする
    const rate = 1 - stick.range / distance;
    stick.originX += (x - stick.originX) * rate;
    stick.originY += (y - stick.originY) * rate;
  }
  stick.x = x;
  stick.y = y;
});

for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (e) => {
    if (e.pointerId === stick.pointerId) stick.active = false;
  });
}

window.addEventListener('keydown', (e) => {
  if (engine?.state !== 'playing' || isPaused() || !(e.code in MOVE_KEYS)) return;
  e.preventDefault();
  pressedKeys.add(e.code);
});
window.addEventListener('keyup', (e) => pressedKeys.delete(e.code));
window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => setBGMPaused(document.hidden));
window.addEventListener('resize', () => {
  renderer.resize();
  if (engine) renderer.draw(engine, stick);
});

bindModalButton('start-btn', () => {
  playSE('confirm');
  startGame();
});
bindModalButton('btn-retry', () => {
  playSE('confirm');
  startGame();
});
bindModalButton('btn-to-start', () => {
  playSE('cancel');
  backToTitle();
});
bindModalButton('btn-continue', () => {
  playSE('confirm');
  engine.continueEndless();
  showScreen(null);
});

bindModalButton('btn-upgrade-detail-close', () => {
  playSE('cancel');
  upgradeModal.style.display = 'none';
});

bindModalButton('global-back-btn', () => {
  playSE('cancel');
  openModal('retire-modal');
});
bindModalButton('close-retire-btn', () => {
  playSE('cancel');
  closeModal('retire-modal');
});
bindModalButton('retire-retry-btn', () => {
  playSE('confirm');
  closeModal('retire-modal');
  saveRecord();
  startGame();
});
bindModalButton('retire-title-btn', () => {
  playSE('cancel');
  closeModal('retire-modal');
  backToTitle();
});
bindModalButton('close-config-btn-x', () => {
  playSE('cursor');
  closeModal('config-modal');
});

function showAchievementDetail(achievement) {
  const unlocked = achievement.isUnlocked(record);
  const badge = element('achieve-detail-badge');
  badge.textContent = unlocked ? '達成済み' : '未達成';
  badge.className = `achieve-detail-badge ${unlocked ? 'unlocked' : 'locked'}`;
  setText('achieve-detail-title', unlocked ? achievement.title : '？？？');
  setText('achieve-detail-cond', achievement.cond);
  setText('achieve-detail-desc', unlocked ? achievement.desc : '？？？');
  playSE('confirm');
  element('achieve-detail-modal').style.display = 'flex';
}

function renderAchievements(tab = 'all') {
  const unlockedCount = BULLET_HEAVEN_ACHIEVEMENTS.filter((a) => a.isUnlocked(record)).length;
  setText(
    'achievements-summary-box',
    `達成度: ${unlockedCount} / ${BULLET_HEAVEN_ACHIEVEMENTS.length}`,
  );
  const cards = BULLET_HEAVEN_ACHIEVEMENTS.filter((a) => tab === 'all' || a.cat === tab).map(
    (achievement) => {
      const unlocked = achievement.isUnlocked(record);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `achieve-card ${unlocked ? 'unlocked' : 'locked'}`;
      const badge = document.createElement('span');
      badge.className = 'achieve-card-badge';
      badge.textContent = unlocked ? '達成済み' : '未達成';
      const title = document.createElement('span');
      title.className = 'achieve-card-title';
      title.textContent = unlocked ? achievement.title : '？？？';
      card.append(badge, title);
      card.addEventListener('click', () => showAchievementDetail(achievement));
      return card;
    },
  );
  element('achievements-card-grid').replaceChildren(...cards);
}

setupAchievementsUI({
  tabBarId: 'survival-achieve-tab-bar',
  playSE,
  onOpen: () => {
    playBGM('achieve');
    renderAchievements();
  },
  onTabChange: renderAchievements,
  onClose: stopBGM,
  clearSaveData: () => localStorage.removeItem(STORAGE_KEY),
});

requestAnimationFrame(frame);
