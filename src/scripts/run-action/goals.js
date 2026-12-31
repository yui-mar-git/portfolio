/** ステージごとの3つの目標と、その達成で決まる商品の入荷 */

import { STAR_IMAGES } from '../../data/run-action/star-images';
import { GOAL_KINDS, STAGE_CONFIG } from '../../data/run-action/stages';

export const findStage = (stageId) => STAGE_CONFIG.find((stage) => stage.id === stageId);

export const achievedGoals = (saveData, stageId) => saveData.goals[stageId] ?? [];

const goalLabels = (stage) => ({
  clear: 'ゴールする',
  coins: `コインを${stage.goalCoins}枚持ってゴール`,
  star: '星を取ってゴール',
});

/** 今回のゴールで初めて達成した目標を記録し、報酬の合計を返す */
export function recordGoals(saveData, stageId, { pickedCoins, hasStar }) {
  const stage = findStage(stageId);
  const isMet = { clear: true, coins: pickedCoins >= stage.goalCoins, star: hasStar };
  const before = achievedGoals(saveData, stageId);
  const added = GOAL_KINDS.filter((kind) => isMet[kind] && !before.includes(kind));
  saveData.goals = { ...saveData.goals, [stageId]: [...before, ...added] };
  return added.reduce((sum, kind) => sum + stage.rewards[kind], 0);
}

export const starIconHtml = (isFilled) =>
  `<img class="star-icon" src="${isFilled ? STAR_IMAGES.filled : STAR_IMAGES.empty}" alt="${isFilled ? '達成' : '未達成'}" />`;

/** ステージ選択のボタンの中身。上から、ゴール済み（CLEAR）・全部達成（COMPLETE）の印、名前、達成した目標の数の星 */
export function stageButtonHtml(saveData, stage) {
  const count = achievedGoals(saveData, stage.id).length;
  const stars = GOAL_KINDS.map((_, i) => starIconHtml(i < count)).join('');
  const isComplete = count === GOAL_KINDS.length;
  let status = '';
  if (count > 0) status = isComplete ? 'COMPLETE' : 'CLEAR';
  return `
    <span class="stage-status ${isComplete ? 'is-complete' : ''}">${status}</span>
    <span>${stage.name}</span>
    <span class="stage-stars">${stars}</span>`;
}

/** 始める前の確認に出す、クリア条件の一覧 */
export function goalConditionsHtml(saveData, stageId) {
  const labels = goalLabels(findStage(stageId));
  const achieved = achievedGoals(saveData, stageId);
  return GOAL_KINDS.map(
    (kind) => `<li>${starIconHtml(achieved.includes(kind))}${labels[kind]}</li>`,
  ).join('');
}

export function goalListHtml(saveData, stageId) {
  const stage = findStage(stageId);
  const labels = goalLabels(stage);
  const achieved = achievedGoals(saveData, stageId);
  const items = GOAL_KINDS.map((kind) => {
    const isDone = achieved.includes(kind);
    return `
      <li class="goal-item ${isDone ? 'goal-done' : ''}">
        <span class="goal-mark">${isDone ? '達成' : '未達成'}</span>
        <span class="goal-label">${labels[kind]}</span>
        <span class="goal-reward">${stage.rewards[kind]}G</span>
      </li>`;
  });
  return items.join('');
}

/** 目標ができる前にクリアしたステージは、「ゴールする」だけ達成済みにする */
export function addClearedGoals(saveData) {
  STAGE_CONFIG.filter((stage) => stage.id < saveData.unlockedStages).forEach(({ id }) => {
    const achieved = achievedGoals(saveData, id);
    if (!achieved.includes('clear')) {
      saveData.goals = { ...saveData.goals, [id]: ['clear', ...achieved] };
    }
  });
}

/** 入荷した商品か。前の版で買った商品は、目標に関係なく入荷済みとして扱う */
export function isReleased(item, saveData) {
  return (
    !item.requiredStage ||
    saveData.ownedItems.includes(item.id) ||
    achievedGoals(saveData, item.requiredStage).length === GOAL_KINDS.length
  );
}
