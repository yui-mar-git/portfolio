/**
 * 実績画面とセーブデータ削除モーダルのボタンを登録する。
 * 要素の ID は全ゲーム共通で、ゲームごとの違い（効果音・BGM・描画・削除するデータ）は引数で受け取る。
 */
export function setupAchievementsUI({
  tabBarId,
  playSE,
  confirmSE = 'confirm',
  onOpen,
  onTabChange,
  onClose,
  clearSaveData,
}) {
  const screen = document.getElementById('achievements-screen');
  const resetModal = document.getElementById('data-reset-modal');
  const onClick = (id, handler) => document.getElementById(id)?.addEventListener('click', handler);

  onClick('btn-open-achievements', () => {
    playSE(confirmSE);
    onOpen();
    if (screen) screen.style.display = 'flex';
  });

  const tabs = document.querySelectorAll(`#${tabBarId} .achieve-tab`);
  tabs.forEach((tab) => {
    tab.addEventListener('click', (e) => {
      playSE(confirmSE);
      tabs.forEach((t) => t.classList.remove('active'));
      e.currentTarget.classList.add('active');
      onTabChange(e.currentTarget.dataset.tab);
    });
  });

  onClick('btn-achieve-detail-close', () => {
    playSE('cancel');
    const detailModal = document.getElementById('achieve-detail-modal');
    if (detailModal) detailModal.style.display = 'none';
  });

  const closeScreen = () => {
    playSE('cancel');
    onClose();
    if (screen) screen.style.display = 'none';
  };
  onClick('btn-close-achievements', closeScreen);
  onClick('btn-back-achievements', closeScreen);

  onClick('btn-reset-data', () => {
    playSE(confirmSE);
    if (resetModal) resetModal.style.display = 'flex';
  });

  onClick('btn-cancel-reset', () => {
    playSE('cancel');
    if (resetModal) resetModal.style.display = 'none';
  });

  onClick('btn-confirm-reset', () => {
    playSE(confirmSE);
    clearSaveData();
    location.reload();
  });
}
