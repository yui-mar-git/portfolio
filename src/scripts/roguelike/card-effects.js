// ===================================================
// カードと攻撃の演出
// 重くならないよう、動かすのは transform と opacity だけにし、終わった要素はすぐ消す
// ===================================================

const ELEMENT_COLORS = {
  fire: '#ff7a3d',
  ice: '#6fd0ff',
  thunder: '#ffe04d',
  wind: '#86e8a0',
  stone: '#d0a873',
};
const CATEGORY_COLORS = { physical: '#fff', spell: '#c39bff', special: '#ffd166' };

// 溜めと、飛んでいく時間（ミリ秒）
const TIMINGS = {
  physical: { charge: 130, fly: 110 },
  spell: { charge: 200, fly: 170 },
  special: { charge: 240, fly: 160 },
};
const BIG_CHARGE_MS = 400;
const BIG_TIMING = { charge: BIG_CHARGE_MS, fly: TIMINGS.special.fly };
const QUICK_RATE = 0.5;
const SLASH_INTERVAL_MS = 80;

// 敵の技の種類。ここにないもの（攻撃、強撃、連撃）は、踏み込んで斬る
const ENEMY_ELEMENTS = {
  fire_attack: 'fire',
  ice_attack: 'ice',
  wind_attack: 'wind',
  stone_attack: 'stone',
};
const ENEMY_CURSE_COLORS = {
  dazzle: '#c39bff',
  silence: '#8f9bff',
  paralyze: '#ffe04d',
  poison: '#b06cff',
  buff_down: '#7a8cff',
};
const ENEMY_SUPPORT_COLORS = { heal: '#7dff9b', buff_up: '#ffd166', kakusei_plus: '#ff5a5a' };
const ENEMY_SPECIALS = new Set(['drain', 'ankoku_ken', 'daikaisho', 'meteor_plus']);
const METEOR_ELEMENTS = ['fire', 'ice', 'wind', 'stone'];
const DAMAGE_COLOR = '#ff5a5a';
const HEAL_COLOR = '#7dff9b';

// 属性の相性ごとの見せ方。弱点は大きく派手に、耐性は小さく鈍く
const AFFINITY_STYLES = {
  weak: { label: '弱点！', className: 'is-weak', shakeRate: 1.8 },
  resist: { label: '耐性', className: 'is-resist', shakeRate: 0.4 },
};
const GUARD_COLOR = '#b8c4d6';
const WEAK_COLOR = '#ffd166';

const container = document.getElementById('game-container');
const enemyEl = document.getElementById('enemy-image');
const playerEl = document.getElementById('player-battle-image');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function getColor(card) {
  return ELEMENT_COLORS[card.element] || CATEGORY_COLORS[card.category] || '#fff';
}

function isBigCard(card) {
  return card.id.startsWith('meteor');
}

function isAimedAtEnemy(card) {
  return card.type === 'attack' || Boolean(card.buffDown && !card.buffUp);
}

function getCenter(el) {
  const base = container.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  // スマホではゲーム全体を縮小して表示するため、画面上の長さを元の大きさに戻す
  const scale = base.width / container.offsetWidth || 1;
  return {
    x: (rect.left - base.left + rect.width / 2) / scale - container.clientLeft,
    y: (rect.top - base.top + rect.height / 2) / scale - container.clientTop,
  };
}

function addEffect(className, { x, y }, color) {
  const el = document.createElement('div');
  el.className = `card-effect ${className}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (color) el.style.setProperty('--effect-color', color);
  container.appendChild(el);
  return el;
}

function animateOnce(el, keyframes, options) {
  const animation = el.animate(keyframes, { fill: 'both', ...options });
  animation.onfinish = () => el.remove();
  animation.oncancel = () => el.remove();
}

function shake(el, distance) {
  if (reducedMotion.matches) return;
  el.animate(
    [0, -1, 1, -0.7, 0.5, 0].map((rate) => ({ transform: `translateX(${rate * distance}px)` })),
    // もとの transform（縮小表示など）を打ち消さないように足し合わせる
    { duration: 260, easing: 'ease-out', composite: 'add' },
  );
}

function showFlash(center, color) {
  animateOnce(addEffect('card-effect-flash', center, color), [{ opacity: 0.85 }, { opacity: 0 }], {
    duration: 220,
    easing: 'ease-out',
  });
}

function showRing(center, color, { from = 0.2, to = 1.5, delay = 0 } = {}) {
  if (reducedMotion.matches) return;
  animateOnce(
    addEffect('card-effect-ring', center, color),
    [
      { transform: `translate(-50%, -50%) scale(${from})`, opacity: 0.95 },
      { transform: `translate(-50%, -50%) scale(${to})`, opacity: 0 },
    ],
    { duration: 340, delay, easing: 'ease-out' },
  );
}

function showSlash(center, index, className = '') {
  if (reducedMotion.matches) return;
  const angle = index % 2 === 0 ? -40 : 40;
  animateOnce(
    addEffect(`card-effect-slash ${className}`, center),
    [
      { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(0)`, opacity: 1 },
      {
        transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(1)`,
        opacity: 1,
        offset: 0.4,
      },
      { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(1.1)`, opacity: 0 },
    ],
    { duration: 240, delay: index * SLASH_INTERVAL_MS, easing: 'ease-out' },
  );
}

function showNumber(el, text, className, note = '') {
  const label = addEffect(`card-effect-number ${className}`, getCenter(el));
  label.textContent = text;
  if (note) {
    const noteEl = document.createElement('span');
    noteEl.className = 'card-effect-note';
    noteEl.textContent = note;
    label.prepend(noteEl);
  }
  const rise = reducedMotion.matches ? 0 : 34;
  animateOnce(
    label,
    [
      { transform: 'translate(-50%, -50%)', opacity: 1 },
      { transform: `translate(-50%, calc(-50% - ${rise * 0.8}px))`, opacity: 1, offset: 0.6 },
      { transform: `translate(-50%, calc(-50% - ${rise}px))`, opacity: 0 },
    ],
    { duration: 800, easing: 'ease-out' },
  );
}

/** 手札のカードの写しを作る。手札は使った直後に並べ直すため、写しのほうを飛ばす */
function copyCard(cardEl) {
  const copy = cardEl.cloneNode(true);
  copy.classList.add('card-effect', 'card-effect-card');
  const { x, y } = getCenter(cardEl);
  copy.style.left = `${x}px`;
  copy.style.top = `${y}px`;
  copy.style.width = `${cardEl.offsetWidth}px`;
  copy.style.height = `${cardEl.offsetHeight}px`;
  return { copy, start: { x, y } };
}

/** カードが相手に届くまでの動き。物理はぶつけ、呪文は光に変えて放ち、特殊は裏返って消える */
function flyCard(card, cardEl, target, { charge, fly }) {
  const { copy, start } = copyCard(cardEl);
  container.appendChild(copy);
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const move = (x, y, rest) => `translate(-50%, -50%) translate(${x}px, ${y}px) ${rest}`;
  const duration = charge + fly;
  const offset = charge / duration;
  const rest = { transform: move(0, 0, 'scale(1)'), opacity: 1 };

  if (card.category === 'physical') {
    // 少し引いてから、まっすぐぶつける
    animateOnce(
      copy,
      [
        { ...rest, easing: 'ease-out' },
        {
          transform: move(-dx * 0.06, 14 - dy * 0.04, 'scale(1.08) rotate(-10deg)'),
          opacity: 1,
          offset,
          easing: 'ease-in',
        },
        { transform: move(dx, dy, 'scale(0.6) rotate(14deg)'), opacity: 0.9 },
      ],
      { duration },
    );
    return;
  }

  if (card.category === 'spell') {
    // その場で光が集まり、光の玉になって飛ぶ
    const color = getColor(card);
    showRing({ x: start.x, y: start.y - 24 }, color, { from: 1.5, to: 0.3 });
    animateOnce(
      copy,
      [
        { ...rest, easing: 'ease-out' },
        { transform: move(0, -24, 'scale(1.06)'), opacity: 1, offset: 0.6 },
        { transform: move(0, -24, 'scale(0.3)'), opacity: 0 },
      ],
      { duration: charge },
    );
    animateOnce(
      addEffect('card-effect-orb', start, color),
      [
        { transform: move(0, -24, 'scale(0.2)'), opacity: 0 },
        { transform: move(0, -24, 'scale(1)'), opacity: 1, offset, easing: 'ease-in' },
        { transform: move(dx, dy, 'scale(0.8)'), opacity: 1 },
      ],
      { duration },
    );
    return;
  }

  // 特殊: 高く浮きながら裏返り、消えたあとに効果が広がる
  const back = document.createElement('div');
  back.className = 'card-back-face';
  copy.append(back);
  back.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: charge,
    easing: 'steps(2, jump-none)',
    fill: 'both',
  });
  animateOnce(
    copy,
    [
      { ...rest, easing: 'ease-out' },
      { transform: move(0, -30, 'scale(0, 1.1)'), opacity: 1, offset: offset / 2 },
      { transform: move(0, -44, 'scale(1.18)'), opacity: 1, offset, easing: 'ease-in' },
      { transform: move(0, -56, 'scale(0, 1.25)'), opacity: 0.6 },
    ],
    { duration },
  );
}

/**
 * カードを使ったときの演出を始め、効果を出すまでの時間（ミリ秒）を返す
 * @param {object} card 使ったカード
 * @param {HTMLElement | undefined} cardEl 手札に出ていたカードの要素
 * @param {boolean} isQuick 続けて使ったとき。待たせないように短くする
 */
export function startCardEffect(card, cardEl, isQuick) {
  if (!cardEl || reducedMotion.matches) return 0;
  const base = TIMINGS[card.category] || TIMINGS.special;
  const rate = isQuick ? QUICK_RATE : 1;
  const timing = {
    charge: (isBigCard(card) ? BIG_CHARGE_MS : base.charge) * rate,
    fly: base.fly * rate,
  };
  flyCard(card, cardEl, getCenter(isAimedAtEnemy(card) ? enemyEl : playerEl), timing);
  return timing.charge + timing.fly;
}

/**
 * カードの効果が出た瞬間の演出
 * @param {object} card 使ったカード
 * @param {{ damage: number, heal: number, isMissed: boolean, affinity: string | null }} result
 */
export function showCardImpact(card, { damage, heal, isMissed, affinity }) {
  if (isMissed) {
    showNumber(enemyEl, 'ミス', 'is-miss');
    return;
  }
  if (affinity === 'immune') {
    showRing(getCenter(enemyEl), GUARD_COLOR, { from: 1.1, to: 1.3 });
    showNumber(enemyEl, '無効', 'is-resist');
    return;
  }
  if (affinity === 'absorb') {
    showRing(getCenter(enemyEl), HEAL_COLOR, { from: 1.6, to: 0.3 });
    showNumber(enemyEl, `+${-damage}`, 'is-heal', '吸収');
    return;
  }

  const color = getColor(card);
  const targetEl = isAimedAtEnemy(card) ? enemyEl : playerEl;
  const center = getCenter(targetEl);
  showFlash(center, card.category === 'physical' ? '#fff' : color);

  if (card.category === 'physical') {
    for (let i = 0; i < (card.hits || 1); i++) showSlash(center, i);
  } else {
    showRing(center, color);
    if (card.category === 'special') showRing(center, color, { to: 2.4, delay: 90 });
  }

  if (damage > 0) {
    const { label, className = '', shakeRate = 1 } = AFFINITY_STYLES[affinity] || {};
    shake(enemyEl, (card.category === 'physical' ? 12 : 7) * shakeRate);
    if (affinity === 'weak') showRing(center, WEAK_COLOR, { to: 2.2, delay: 60 });
    if (affinity === 'resist') showRing(center, GUARD_COLOR, { from: 1.1, to: 1.3 });
    showNumber(enemyEl, `-${damage}`, `is-damage ${className}`, label);
  }
  if (heal > 0) showNumber(playerEl, `+${heal}`, 'is-heal');
  if (isBigCard(card)) shake(container, 6);
}

/** 光の玉を、start から end へ飛ばす */
function flyOrb(start, end, color, { delay = 0, duration, size = 1 }) {
  if (reducedMotion.matches) return;
  const at = (x, y, scale) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  animateOnce(
    addEffect('card-effect-orb', start, color),
    [
      { transform: at(0, 0, 0.3 * size), opacity: 0 },
      { transform: at(dx * 0.1, dy * 0.1, size), opacity: 1, offset: 0.25, easing: 'ease-in' },
      { transform: at(dx, dy, size), opacity: 1 },
    ],
    { duration, delay },
  );
}

/** 敵が少し引いてから、こちらへ踏み込む */
function lungeEnemy(target, { charge, fly }) {
  if (reducedMotion.matches) return;
  const start = getCenter(enemyEl);
  const dx = (target.x - start.x) * 0.3;
  const dy = (target.y - start.y) * 0.3;
  const total = charge + fly;
  const back = fly * 1.5;
  const at = (rate) => `translate(${dx * rate}px, ${dy * rate}px)`;
  enemyEl.animate(
    [
      { transform: at(0), easing: 'ease-out' },
      { transform: at(-0.25), offset: charge / (total + back), easing: 'ease-in' },
      { transform: at(1), offset: total / (total + back), easing: 'ease-out' },
      { transform: at(0) },
    ],
    { duration: total + back, composite: 'add' },
  );
}

/** ゲームの画面全体にかぶせる層 */
function addCover(className) {
  return addEffect(className, { x: container.clientWidth / 2, y: container.clientHeight / 2 });
}

/** 画面を暗くして、斬撃の直前に戻す（暗黒剣） */
function showDarkness({ charge, fly }) {
  if (reducedMotion.matches) return;
  const duration = charge + fly + 160;
  animateOnce(
    addCover('card-effect-darkness'),
    [
      { opacity: 0 },
      { opacity: 0.75, offset: charge / duration },
      { opacity: 0.75, offset: (charge + fly) / duration },
      { opacity: 0 },
    ],
    { duration },
  );
}

/** 波が、敵のいる右から左へ押し寄せる（大海嘯） */
function showWave({ charge, fly }) {
  if (reducedMotion.matches) return;
  const at = (x) => `translate(-50%, -50%) translateX(${x}%)`;
  animateOnce(
    addCover('card-effect-wave'),
    [
      { transform: at(100), opacity: 0.9, easing: 'ease-in' },
      { transform: at(0), opacity: 0.9, offset: 0.65, easing: 'ease-out' },
      { transform: at(-70), opacity: 0 },
    ],
    { duration: (charge + fly) / 0.65 },
  );
}

/** 4つの属性の星が、少しずつずれて落ちてくる（流星群+） */
function showMeteors(target, { charge, fly }) {
  const step = charge / METEOR_ELEMENTS.length;
  METEOR_ELEMENTS.forEach((element, i) => {
    const end = { x: target.x + (i - 1.5) * 26, y: target.y + (i % 2) * 18 };
    const start = { x: end.x + 190, y: end.y - 230 };
    flyOrb(start, end, ELEMENT_COLORS[element], {
      delay: step * i,
      duration: fly + step,
      size: 1.3,
    });
  });
}

function getEnemyTiming(type) {
  if (type === 'meteor_plus') return BIG_TIMING;
  if (ENEMY_SPECIALS.has(type)) return TIMINGS.special;
  if (ENEMY_ELEMENTS[type] || ENEMY_CURSE_COLORS[type] || ENEMY_SUPPORT_COLORS[type]) {
    return TIMINGS.spell;
  }
  return TIMINGS.physical;
}

/**
 * 敵の技の演出を始め、効果を出すまでの時間（ミリ秒）を返す。長さは自分のカードにそろえる
 * @param {string} type 敵の技の種類
 */
export function startEnemyEffect(type) {
  const timing = getEnemyTiming(type);
  const total = timing.charge + timing.fly;
  const enemyCenter = getCenter(enemyEl);
  const target = getCenter(playerEl);

  if (type === 'ankoku_ken') {
    showDarkness(timing);
    lungeEnemy(target, timing);
  } else if (type === 'daikaisho') {
    shake(enemyEl, 8);
    showWave(timing);
  } else if (type === 'meteor_plus') {
    shake(enemyEl, 8);
    showMeteors(target, timing);
  } else if (type === 'drain') {
    shake(enemyEl, 6);
    showRing(target, DAMAGE_COLOR, { from: 2, to: 0.4 });
  } else if (ENEMY_ELEMENTS[type]) {
    shake(enemyEl, 6);
    flyOrb(enemyCenter, target, ELEMENT_COLORS[ENEMY_ELEMENTS[type]], { duration: total });
  } else if (ENEMY_CURSE_COLORS[type]) {
    shake(enemyEl, 6);
    showRing(target, ENEMY_CURSE_COLORS[type], { from: 2, to: 0.4 });
  } else if (ENEMY_SUPPORT_COLORS[type]) {
    showRing(enemyCenter, ENEMY_SUPPORT_COLORS[type], { from: 1.5, to: 0.3 });
  } else {
    lungeEnemy(target, timing);
  }
  return total;
}

/**
 * 敵の技の効果が出た瞬間の演出
 * @param {{ type: string, hits?: number }} intent 敵の技
 * @param {{ damage: number, heal: number, defenseChange: number }} result 自分が受けたダメージ、敵の回復、受けるダメージの増減
 */
export function showEnemyImpact({ type, hits = 1 }, { damage, heal, defenseChange, stolenGold = 0 }) {
  const enemyCenter = getCenter(enemyEl);
  const target = getCenter(playerEl);

  if (ENEMY_SUPPORT_COLORS[type]) {
    showFlash(enemyCenter, ENEMY_SUPPORT_COLORS[type]);
    showRing(enemyCenter, ENEMY_SUPPORT_COLORS[type]);
    if (heal > 0) showNumber(enemyEl, `+${heal}`, 'is-heal');
    return;
  }

  if (ENEMY_CURSE_COLORS[type]) {
    showFlash(target, ENEMY_CURSE_COLORS[type]);
  } else if (ENEMY_ELEMENTS[type] || type === 'daikaisho') {
    const color = ELEMENT_COLORS[ENEMY_ELEMENTS[type] || 'ice'];
    showFlash(target, color);
    showRing(target, color);
  } else if (type === 'ankoku_ken') {
    showFlash(target, '#a04dff');
    showSlash(target, 0, 'is-dark');
  } else if (type === 'meteor_plus') {
    METEOR_ELEMENTS.forEach((element, i) => {
      showRing(target, ELEMENT_COLORS[element], { to: 1.2 + i * 0.4, delay: i * 40 });
    });
  } else {
    showFlash(target, DAMAGE_COLOR);
    if (type !== 'drain') for (let i = 0; i < hits; i++) showSlash(target, i);
  }

  if (type === 'drain' && heal > 0) {
    // 吸い取った光が、敵へ戻っていく
    for (let i = 0; i < 3; i++) {
      flyOrb({ x: target.x, y: target.y + (i - 1) * 18 }, enemyCenter, DAMAGE_COLOR, {
        delay: i * 50,
        duration: 260,
        size: 0.7,
      });
    }
    showNumber(enemyEl, `+${heal}`, 'is-heal');
  }
  if (damage > 0) {
    // 暗黒剣は今のHPの半分を削る技で、能力の変化に左右されない
    const change = type === 'ankoku_ken' ? 0 : defenseChange;
    if (change < 0) {
      shake(playerEl, 4);
      showRing(target, GUARD_COLOR, { from: 1.1, to: 1.3 });
      showNumber(playerEl, `-${damage}`, 'is-damage is-resist', '軽減');
    } else {
      shake(playerEl, change > 0 ? 14 : 8);
      showNumber(
        playerEl,
        `-${damage}`,
        `is-damage ${change > 0 ? 'is-weak' : ''}`,
        change > 0 ? '増加' : '',
      );
    }
  }
  if (stolenGold > 0) showNumber(enemyEl, `+${stolenGold}G`, 'is-gold');
  if (ENEMY_SPECIALS.has(type) && type !== 'drain') shake(container, 6);
}

/** カードを1枚ずつ配る間隔 */
export const DEAL_INTERVAL_MS = 80;
const DEAL_MS = 300;

/** firstIndex 枚目から後ろの手札を、画面の左から順に滑り込ませる。動いている間も選べる */
export function dealCards(handEl, firstIndex = 0) {
  if (reducedMotion.matches) return;
  [...handEl.children].slice(firstIndex).forEach((cardEl, order) => {
    const distance = cardEl.offsetLeft - handEl.offsetLeft + cardEl.offsetWidth * 1.5;
    cardEl.animate(
      [
        { transform: `translateX(-${distance}px) rotate(-10deg)` },
        { transform: 'translateX(6px) rotate(1deg)', offset: 0.8 },
        { transform: 'none' },
      ],
      {
        duration: DEAL_MS,
        delay: order * DEAL_INTERVAL_MS,
        easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
        fill: 'backwards',
      },
    );
  });
}

// 敵を倒したとき: 最後の一撃を見せる間（pause）を置いてから、崩れて消える（crumble）
const DEFEAT_TIMING = { pause: 350, crumble: 650 };
const BOSS_DEFEAT_TIMING = { pause: 700, crumble: 1000 };
const PIECE_COLUMNS = 6;
const PIECE_ROWS = 6;
let hiddenEnemy = null;

function crumbleEnemy({ pause, crumble }) {
  const { offsetWidth: width, offsetHeight: height } = enemyEl;
  const center = getCenter(enemyEl);
  for (let i = 0; i < PIECE_COLUMNS * PIECE_ROWS; i++) {
    const column = i % PIECE_COLUMNS;
    const row = Math.floor(i / PIECE_COLUMNS);
    const piece = addEffect('card-effect-piece', center);
    piece.style.width = `${width}px`;
    piece.style.height = `${height}px`;
    piece.style.backgroundImage = `url("${enemyEl.src}")`;
    piece.style.clipPath = `inset(${(row / PIECE_ROWS) * 100}% ${100 - ((column + 1) / PIECE_COLUMNS) * 100}% ${100 - ((row + 1) / PIECE_ROWS) * 100}% ${(column / PIECE_COLUMNS) * 100}%)`;
    // 上の列から順に、外側へ散りながら落ちる
    const drift = (column - (PIECE_COLUMNS - 1) / 2) * 9;
    const fall = 26 + ((i * 7) % 5) * 7;
    const wait = (row / PIECE_ROWS) * 0.4;
    animateOnce(
      piece,
      [
        { transform: 'translate(-50%, -50%)', opacity: 1 },
        { transform: 'translate(-50%, -50%)', opacity: 1, offset: wait, easing: 'ease-in' },
        {
          transform: `translate(calc(-50% + ${drift}px), calc(-50% + ${fall}px))`,
          opacity: 0,
        },
      ],
      { duration: crumble, delay: pause, fill: 'forwards' },
    );
  }
}

/** 敵を倒した演出を始め、崩れ始めるまでと、終わるまでの時間（ミリ秒）を返す */
export function startEnemyDefeat(isBoss) {
  const timing = isBoss ? BOSS_DEFEAT_TIMING : DEFEAT_TIMING;
  const { pause, crumble } = timing;
  const result = { crumbleAt: pause, duration: pause + crumble };
  // 本体は崩れ始めるときに隠し、次の戦闘で戻す
  hiddenEnemy = enemyEl.animate([{ opacity: 0 }, { opacity: 0 }], {
    duration: 1,
    delay: pause,
    fill: 'forwards',
  });
  if (reducedMotion.matches || !enemyEl.offsetParent) return result;

  crumbleEnemy(timing);
  const center = getCenter(enemyEl);
  showRing(center, '#fff', { to: 1.8, delay: pause });
  if (isBoss) {
    showFlash(center, '#fff');
    showRing(center, WEAK_COLOR, { to: 2.6, delay: pause / 2 });
    showRing(center, WEAK_COLOR, { to: 3.2, delay: pause });
  }
  return result;
}

/** 倒した演出で隠した敵の絵を、次の戦闘のために戻す */
export function restoreEnemy() {
  hiddenEnemy?.cancel();
  hiddenEnemy = null;
}
