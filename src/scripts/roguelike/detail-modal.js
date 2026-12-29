// ===================================================
// カード・アイテム・レリック・モンスターで共通の、カードの枠と詳細画面
// ===================================================

const OBJECT_KINDS = {
  item: { label: 'アイテム', mark: '具' },
  relic: { label: 'レリック', mark: '宝' },
  monster: { label: 'モンスター', mark: '敵' },
};
const CATEGORY_LABELS = { physical: '物理', spell: '呪文', special: '特殊' };
const ELEMENT_LABELS = { fire: '炎', ice: '氷', thunder: '雷', wind: '風', stone: '土' };
const STATUS_LABELS = {
  poison: '毒',
  paralyze: '麻痺',
  dazzle: '幻惑',
  silence: '沈黙',
  buff_down: '能降',
};

const modal = document.getElementById('detail-modal');
const panel = document.getElementById('detail-panel');
const cardArea = document.getElementById('detail-card');
const kindEl = document.getElementById('detail-kind');
const nameEl = document.getElementById('detail-name');
const upgradeTabs = document.getElementById('detail-upgrade-tabs');
const rowsEl = document.getElementById('detail-rows');
const flavorEl = document.getElementById('detail-flavor');

/** アイテム・レリック・モンスターのカード。type は item / relic / monster */
export function createObjectCard(type, data) {
  const isMonster = type === 'monster';
  const desc = isMonster
    ? `<div class="comp-stat-line"><span>HP:</span><strong>${data.hp}</strong></div>
       <div class="comp-stat-line"><span>G:</span><strong>${data.rewardGold}</strong></div>`
    : data.desc;
  const el = document.createElement('div');
  el.className = `battle-card comp-${type}-card`;
  el.innerHTML = `
    <div class="card-cost comp-${type}-badge">${OBJECT_KINDS[type].mark}</div>
    <div class="card-image-wrap"><img src="${data.image}" alt="" /></div>
    <div class="card-name">${data.name}</div>
    <div class="card-desc${isMonster ? ' comp-monster-stats' : ''}">${desc}</div>
  `;
  return el;
}

const toChips = (texts) => texts.map((t) => `<span class="detail-chip">${t}</span>`).join('');
/** カードの幅に合わせた改行を外す */
const joinLines = (text) =>
  text
    .split('<br>')
    .map((line) => line.trim())
    .join('');

/** 中身のある行だけを並べる */
function renderRows(rows) {
  rowsEl.innerHTML = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `<div class="detail-row"><dt>${label}</dt><dd>${value}</dd></div>`)
    .join('');
}

function openDetail({ type, kind, name, cardEl, rows, flavor }) {
  panel.dataset.type = type;
  kindEl.textContent = kind;
  nameEl.textContent = name;
  cardArea.replaceChildren(cardEl);
  upgradeTabs.hidden = true;
  renderRows(rows);
  flavorEl.textContent = flavor || '';
  modal.style.display = 'flex';
}

export function closeDetailModal() {
  modal.style.display = 'none';
}

/** 強化前と強化後のカードを切り替えるボタンを出す */
function setupUpgradeTabs(cards, showCard) {
  upgradeTabs.hidden = false;
  const tabs = [...upgradeTabs.children];
  const select = (index) => {
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
  };
  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      select(i);
      showCard(cards[i]);
    };
  });
  select(0);
}

/** カードの詳細。upgradedCard を渡すと、強化後と見比べられる */
export function openCardDetail(card, makeCard, { upgradedCard, onCardShown }) {
  const cardEl = makeCard(card);
  const tags = [...cardEl.querySelectorAll('.card-tag:not(.tag-purple)')];
  const rows = [['効果', card.desc]];
  if (upgradedCard) {
    const isCostChanged = upgradedCard.cost !== card.cost;
    const cost = isCostChanged ? `（消費MP ${card.cost} → ${upgradedCard.cost}）` : '';
    rows.push(['強化後', upgradedCard.desc + cost]);
  }
  rows.push(['タグ', toChips(tags.map((tag) => tag.textContent))]);

  openDetail({
    type: card.category,
    kind: CATEGORY_LABELS[card.category] ?? 'カード',
    name: card.name,
    cardEl,
    rows,
    flavor: card.flavor,
  });
  onCardShown(panel);

  if (upgradedCard) {
    setupUpgradeTabs([card, upgradedCard], (shown) => {
      cardArea.replaceChildren(makeCard(shown));
      onCardShown(cardArea);
    });
  }
}

/** アイテムかレリックの詳細 */
export function openItemDetail(item, type) {
  openDetail({
    type,
    kind: OBJECT_KINDS[type].label,
    name: item.name,
    cardEl: createObjectCard(type, item),
    rows: [['効果', joinLines(item.desc)]],
    flavor: item.flavor,
  });
}

export function openMonsterDetail(monster) {
  const elements = (ids = []) => toChips(ids.map((id) => ELEMENT_LABELS[id] ?? id));
  const statuses = (ids = []) => toChips(ids.map((id) => STATUS_LABELS[id] ?? id));
  openDetail({
    type: 'monster',
    kind: OBJECT_KINDS.monster.label,
    name: monster.name,
    cardEl: createObjectCard('monster', monster),
    rows: [
      ['HP / G', `${monster.hp} / ${monster.rewardGold}G`],
      ['弱点', elements(monster.weaknesses)],
      ['軽減', elements(monster.resistances)],
      ['無効', elements(monster.immunities)],
      ['吸収', elements(monster.absorptions)],
      ['必ず効く', statuses(monster.statusSureHit)],
      ['効きやすい', statuses(monster.statusWeaknesses)],
      ['効きにくい', statuses(monster.statusResistances)],
      ['効かない', statuses(monster.statusImmunities)],
      ['使う技', toChips(monster.skills)],
    ],
    flavor: monster.flavor,
  });
}
