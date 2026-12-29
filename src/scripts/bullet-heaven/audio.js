import { DEFAULT_BGM_GAIN, DEFAULT_SE_GAIN } from '../common/volume.js';
import bgmMain from '../../assets/games/bullet-heaven/audio/bgm/maou_game_town26.mp3';
import bgmAchieve from '../../assets/games/bullet-heaven/audio/bgm/maou_game_town16.mp3';
import seCursor from '../../assets/games/bullet-heaven/audio/se/カーソル移動7.mp3';
import seConfirm from '../../assets/games/bullet-heaven/audio/se/決定ボタンを押す2.mp3';
import seBoss from '../../assets/games/bullet-heaven/audio/se/決定ボタンを押す33.mp3';
import seCancel from '../../assets/games/bullet-heaven/audio/se/キャンセル1.mp3';
import seLevelUp from '../../assets/games/bullet-heaven/audio/se/パワーアップ.mp3';
import seDamage from '../../assets/games/bullet-heaven/audio/se/ニュッ2.mp3';
import seKill from '../../assets/games/bullet-heaven/audio/se/パパッ.mp3';
import seOver from '../../assets/games/bullet-heaven/audio/se/クイズ不正解2.mp3';

/** interval は、同じ音を続けて鳴らすまでに空ける時間（ミリ秒）。大量に倒したときに音が重なるのを防ぐ */
const SE = {
  cursor: { src: seCursor },
  confirm: { src: seConfirm },
  cancel: { src: seCancel },
  boss: { src: seBoss },
  levelup: { src: seLevelUp },
  heal: { src: seLevelUp },
  damage: { src: seDamage },
  over: { src: seOver },
  clear: { src: seLevelUp },
  kill: { src: seKill, volume: 0.35, interval: 110 },
};

const VOICES = 3;

let seVolume = DEFAULT_SE_GAIN;
let bgmVolume = DEFAULT_BGM_GAIN;
let bgm = null;
const players = new Map();

export function playSE(key) {
  const sound = SE[key];
  if (!sound || seVolume === 0) return;
  let player = players.get(key);
  if (!player) {
    player = {
      voices: Array.from({ length: VOICES }, () => new Audio(sound.src)),
      next: 0,
      playedAt: -Infinity,
    };
    players.set(key, player);
  }
  const now = performance.now();
  if (now - player.playedAt < (sound.interval ?? 40)) return;
  player.playedAt = now;
  const voice = player.voices[player.next];
  player.next = (player.next + 1) % VOICES;
  voice.volume = seVolume * (sound.volume ?? 1);
  voice.currentTime = 0;
  voice.play().catch(() => {});
}

export function playBGM(kind) {
  stopBGM();
  bgm = new Audio(kind === 'achieve' ? bgmAchieve : bgmMain);
  bgm.volume = bgmVolume;
  bgm.loop = true;
  bgm.play().catch(() => {});
}

export function stopBGM() {
  bgm?.pause();
  bgm = null;
}

export function setBGMPaused(paused) {
  if (!bgm || bgm.paused === paused) return;
  if (paused) bgm.pause();
  else bgm.play().catch(() => {});
}

// 共通のコンフィグ画面（ConfigPanel.astro）が window 経由で呼び出す
window.playSE = playSE;
window.setSEVolume = (volume) => {
  seVolume = volume;
};
window.setBGMVolume = (volume) => {
  bgmVolume = volume;
  if (bgm) bgm.volume = volume;
};
