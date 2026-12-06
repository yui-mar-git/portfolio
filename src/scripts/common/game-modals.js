/**
 * モーダル内のボタンにクリック処理を登録する。
 * stopPointer が true のときは mousedown / touchstart の伝播も止め、ゲーム側の操作として拾われないようにする。
 */
export function bindModalButton(id, onClick, { stopPointer = true } = {}) {
  const button = document.getElementById(id);
  if (!button) return;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(e);
  });
  if (stopPointer) {
    button.addEventListener('mousedown', (e) => e.stopPropagation());
    button.addEventListener('touchstart', (e) => e.stopPropagation());
  }
}

export function openModal(id) {
  document.getElementById(id)?.classList.add('active');
  document.getElementById('modal-overlay')?.classList.add('active');
}

export function closeModal(id) {
  document.getElementById(id)?.classList.remove('active');
  document.getElementById('modal-overlay')?.classList.remove('active');
}

export function isModalOpen(id) {
  return document.getElementById(id)?.classList.contains('active') ?? false;
}

/** 0〜100 のスライダー値を 0〜1 に変換して渡す */
export function bindVolumeSlider(id, onChange) {
  document
    .getElementById(id)
    ?.addEventListener('input', (e) => onChange(Number.parseFloat(e.target.value) / 100));
}
