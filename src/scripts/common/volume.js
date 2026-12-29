// 音量のつまみ（0〜100）の初期値。どのゲームも同じ値から始める
export const DEFAULT_BGM_LEVEL = 30;
export const DEFAULT_SE_LEVEL = 50;

/** つまみの値を、音声に渡す音量（0〜1）に直す。小さい音ほど細かく選べるよう、2乗にする */
export function toGain(level) {
  return (level / 100) ** 2;
}

export const DEFAULT_BGM_GAIN = toGain(DEFAULT_BGM_LEVEL);
export const DEFAULT_SE_GAIN = toGain(DEFAULT_SE_LEVEL);
