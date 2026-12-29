// ===================================================
// 図鑑（コレクション）モジュール
// ===================================================

import { CARD_DB, INITIAL_DECKS } from '../../data/roguelike/cards';
import { ITEM_DB } from '../../data/roguelike/items';
import { RELIC_DB } from '../../data/roguelike/relics';
import { MONSTER_DB } from '../../data/roguelike/enemies';
import { createObjectCard, openItemDetail, openMonsterDetail } from './detail-modal.js';

const STORAGE_KEY_CARDS = 'roguelike_unlocked_cards';
const STORAGE_KEY_ITEMS = 'roguelike_unlocked_items';
const STORAGE_KEY_RELICS = 'roguelike_unlocked_relics';
const STORAGE_KEY_MONSTERS = 'roguelike_unlocked_monsters';

let unlockedCards = [];
let unlockedItems = [];
let unlockedRelics = [];
let unlockedMonsters = [];

let makeCardElFn = null;
let showCardDetailModalFn = null;

function createLockedCard(label) {
  const el = document.createElement('div');
  el.className = 'battle-card comp-card-locked';
  el.innerHTML = `<div class="card-back-label">${label}</div>`;
  return el;
}

let activeCompMainTab = 'cards';
let activeCompSubFilter = 'all';

function loadUnlockedData() {
  try {
    unlockedCards = JSON.parse(localStorage.getItem(STORAGE_KEY_CARDS)) || [];
  } catch {
    unlockedCards = [];
  }
  try {
    unlockedItems = JSON.parse(localStorage.getItem(STORAGE_KEY_ITEMS)) || [];
  } catch {
    unlockedItems = [];
  }
  try {
    unlockedRelics = JSON.parse(localStorage.getItem(STORAGE_KEY_RELICS)) || [];
  } catch {
    unlockedRelics = [];
  }
  try {
    unlockedMonsters = JSON.parse(localStorage.getItem(STORAGE_KEY_MONSTERS)) || [];
  } catch {
    unlockedMonsters = [];
  }

  // 全職業の初期基本デッキカードを自動アンロック
  if (INITIAL_DECKS) {
    Object.values(INITIAL_DECKS).forEach((deckList) => {
      deckList.forEach((id) => {
        if (!unlockedCards.includes(id)) unlockedCards.push(id);
      });
    });
  }

  // 初期基本アイテム ＆ 基本レリックの自動アンロック
  ['sandwich', 'hp_drink', 'mp_drink'].forEach((id) => {
    if (!unlockedItems.includes(id)) unlockedItems.push(id);
  });
  ['ruby_ring', 'sapphire_ring'].forEach((id) => {
    if (!unlockedRelics.includes(id)) unlockedRelics.push(id);
  });

  saveState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY_CARDS, JSON.stringify(unlockedCards));
  localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(unlockedItems));
  localStorage.setItem(STORAGE_KEY_RELICS, JSON.stringify(unlockedRelics));
  localStorage.setItem(STORAGE_KEY_MONSTERS, JSON.stringify(unlockedMonsters));
}

export function unlockCard(cardId) {
  if (!cardId || !CARD_DB[cardId]) return;
  const baseId = cardId.split('+')[0];
  if (!unlockedCards.includes(baseId)) {
    unlockedCards.push(baseId);
    saveState();
  }
}

export function unlockItem(itemId) {
  if (!itemId || !ITEM_DB[itemId]) return;
  if (!unlockedItems.includes(itemId)) {
    unlockedItems.push(itemId);
    saveState();
  }
}

export function unlockRelic(relicId) {
  if (!relicId || !RELIC_DB[relicId]) return;
  if (!unlockedRelics.includes(relicId)) {
    unlockedRelics.push(relicId);
    saveState();
  }
}

export function unlockMonster(monsterName) {
  if (!monsterName) return;
  const cleanName = monsterName.replace(/^強欲な/, '');
  const foundKey = Object.keys(MONSTER_DB).find((k) => MONSTER_DB[k].name === cleanName);
  if (foundKey && !unlockedMonsters.includes(foundKey)) {
    unlockedMonsters.push(foundKey);
    saveState();
  }
}

function renderCompendium() {
  const grid = document.getElementById('compendium-card-grid');
  const countEl = document.getElementById('compendium-count');
  const percentEl = document.getElementById('compendium-percent');
  const barFill = document.getElementById('compendium-progress-bar');
  const subTabsContainer = document.getElementById('comp-sub-tabs');
  if (!grid) return;

  grid.innerHTML = '';

  if (activeCompMainTab === 'cards') {
    if (subTabsContainer) subTabsContainer.style.display = 'flex';
    const allCardIds = Object.keys(CARD_DB);
    const totalCards = allCardIds.length;
    const unlockedCount = unlockedCards.filter((id) => CARD_DB[id]).length;
    const percent = Math.floor((unlockedCount / totalCards) * 100);

    if (countEl) countEl.textContent = `${unlockedCount} / ${totalCards}`;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barFill) barFill.style.width = `${percent}%`;

    allCardIds.forEach((id) => {
      const card = CARD_DB[id];
      if (activeCompSubFilter !== 'all' && card.category !== activeCompSubFilter) return;

      const isUnlocked = unlockedCards.includes(id);
      if (isUnlocked && makeCardElFn) {
        const cardEl = makeCardElFn(card, () => {
          if (window.playSE) window.playSE('cursor');
          if (showCardDetailModalFn) showCardDetailModalFn(card, true);
        });
        grid.appendChild(cardEl);
      } else {
        grid.appendChild(createLockedCard('未開放カード'));
      }
    });
  } else if (activeCompMainTab === 'items') {
    if (subTabsContainer) subTabsContainer.style.display = 'none';
    const allItemIds = Object.keys(ITEM_DB).filter(
      (id) => !ITEM_DB[id].notForSale || id === 'sandwich',
    );
    const totalItems = allItemIds.length;
    const unlockedCount = allItemIds.filter((id) => unlockedItems.includes(id)).length;
    const percent = Math.floor((unlockedCount / totalItems) * 100);

    if (countEl) countEl.textContent = `${unlockedCount} / ${totalItems}`;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barFill) barFill.style.width = `${percent}%`;

    allItemIds.forEach((id) => {
      const item = ITEM_DB[id];
      const isUnlocked = unlockedItems.includes(id);
      if (isUnlocked) {
        const cardEl = createObjectCard('item', item);
        cardEl.classList.add('reward-card');
        cardEl.addEventListener('click', () => {
          if (window.playSE) window.playSE('cursor');
          openItemDetail(item, 'item');
        });
        grid.appendChild(cardEl);
      } else {
        grid.appendChild(createLockedCard('未開放アイテム'));
      }
    });
  } else if (activeCompMainTab === 'relics') {
    if (subTabsContainer) subTabsContainer.style.display = 'none';
    const allRelicIds = Object.keys(RELIC_DB);
    const totalRelics = allRelicIds.length;
    const unlockedCount = unlockedRelics.filter((id) => RELIC_DB[id]).length;
    const percent = Math.floor((unlockedCount / totalRelics) * 100);

    if (countEl) countEl.textContent = `${unlockedCount} / ${totalRelics}`;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barFill) barFill.style.width = `${percent}%`;

    allRelicIds.forEach((id) => {
      const relic = RELIC_DB[id];
      const isUnlocked = unlockedRelics.includes(id);
      if (isUnlocked) {
        const cardEl = createObjectCard('relic', relic);
        cardEl.classList.add('reward-card');
        cardEl.addEventListener('click', () => {
          if (window.playSE) window.playSE('cursor');
          openItemDetail(relic, 'relic');
        });
        grid.appendChild(cardEl);
      } else {
        grid.appendChild(createLockedCard('未開放レリック'));
      }
    });
  } else if (activeCompMainTab === 'monsters') {
    if (subTabsContainer) subTabsContainer.style.display = 'none';
    const allMonsterIds = Object.keys(MONSTER_DB);
    const totalMonsters = allMonsterIds.length;
    const unlockedCount = unlockedMonsters.filter((id) => MONSTER_DB[id]).length;
    const percent = Math.floor((unlockedCount / totalMonsters) * 100);

    if (countEl) countEl.textContent = `${unlockedCount} / ${totalMonsters}`;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barFill) barFill.style.width = `${percent}%`;

    allMonsterIds.forEach((id) => {
      const monster = MONSTER_DB[id];
      const isUnlocked = unlockedMonsters.includes(id);
      if (isUnlocked) {
        const cardEl = createObjectCard('monster', monster);
        cardEl.classList.add('reward-card');
        cardEl.addEventListener('click', () => {
          if (window.playSE) window.playSE('cursor');
          openMonsterDetail(monster);
        });
        grid.appendChild(cardEl);
      } else {
        grid.appendChild(createLockedCard('未討伐モンスター'));
      }
    });
  }
}

export function initCompendium(makeCardEl, showCardDetailModal) {
  makeCardElFn = makeCardEl;
  showCardDetailModalFn = showCardDetailModal;

  loadUnlockedData();

  const compendiumModal = document.getElementById('compendium-modal');
  const btnOpenCompendium = document.getElementById('btn-open-compendium');
  const btnCloseCompendium = document.getElementById('btn-close-compendium');

  if (btnOpenCompendium) {
    btnOpenCompendium.addEventListener('click', () => {
      if (window.playSE) window.playSE('confirm');
      renderCompendium();
      if (compendiumModal) compendiumModal.style.display = 'flex';
    });
  }

  if (btnCloseCompendium) {
    btnCloseCompendium.addEventListener('click', () => {
      if (window.playSE) window.playSE('cancel');
      if (compendiumModal) compendiumModal.style.display = 'none';
    });
  }

  // メインタブ（カード / アイテム / レリック / モンスター）
  const compMainTabs = document.querySelectorAll('.comp-main-tab');
  compMainTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (window.playSE) window.playSE('cursor');
      compMainTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      activeCompMainTab = tab.getAttribute('data-type') || 'cards';
      renderCompendium();
    });
  });

  // サブタブ（カード属性フィルター）
  const compSubTabs = document.querySelectorAll('.comp-tab');
  compSubTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (window.playSE) window.playSE('cursor');
      compSubTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      activeCompSubFilter = tab.getAttribute('data-cat') || 'all';
      renderCompendium();
    });
  });
}
