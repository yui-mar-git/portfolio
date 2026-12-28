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
const QUICK_RATE = 0.5;
const SLASH_INTERVAL_MS = 80;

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

function showSlash(center, index) {
  if (reducedMotion.matches) return;
  const angle = index % 2 === 0 ? -40 : 40;
  animateOnce(
    addEffect('card-effect-slash', center),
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

function showNumber(el, text, className) {
  const label = addEffect(`card-effect-number ${className}`, getCenter(el));
  label.textContent = text;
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

  // 特殊: 高く浮いて裏返り、消えたあとに効果が広がる
  animateOnce(
    copy,
    [
      { ...rest, easing: 'ease-out' },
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
 * @param {{ damage: number, heal: number, isMissed: boolean }} result
 */
export function showCardImpact(card, { damage, heal, isMissed }) {
  if (isMissed) {
    showNumber(enemyEl, 'ミス', 'is-miss');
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
    shake(enemyEl, card.category === 'physical' ? 12 : 7);
    showNumber(enemyEl, `-${damage}`, 'is-damage');
  }
  if (heal > 0) showNumber(playerEl, `+${heal}`, 'is-heal');
  if (isBigCard(card)) shake(container, 6);
}

/** 敵が動く前の揺れ */
export function showEnemyMotion() {
  shake(enemyEl, 8);
}

/** 自分がダメージを受けたときの演出 */
export function showPlayerDamage(damage) {
  if (damage <= 0) return;
  showFlash(getCenter(playerEl), '#ff5a5a');
  shake(playerEl, 8);
  showNumber(playerEl, `-${damage}`, 'is-damage');
}
