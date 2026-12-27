interface FirstViewIcon {
  /** 外側の四角の描き方。outline は枠だけ、filled は紫の塗り、なしは四角を描かない */
  box?: 'outline' | 'filled';
  /** 太さ 6 の線で描く部分 */
  line?: string;
  /** 塗りつぶす部分 */
  face?: string;
}

const defineIcons = <Name extends string>(icons: Record<Name, FirstViewIcon>) => icons;

/** ページの FV に並べる図案。座標は Figma「ポートフォリオ FV」の部品と同じ */
export const firstViewIcons = defineIcons({
  // トップページ（制作物・備忘録・使用素材は、下にある play・write・shapes を使う）
  card: {
    box: 'outline',
    line: 'M53 34H73M53 46H73M25 65H73',
    face: 'M26 39a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z',
  },
  envelope: { box: 'outline', line: 'M14 27L48 55L82 27' },
  clock: { box: 'outline', line: 'M27 48a21 21 0 1 0 42 0a21 21 0 1 0 -42 0ZM48 35V48H59' },
  // 自己紹介
  scope: {
    line: 'M11 29V11H29M67 11H85V29M85 67V85H67M29 85H11V67',
    face: 'M40 40H56V56H40Z',
  },
  structure: { box: 'outline', line: 'M11 33H85M37 33V85' },
  design: {
    box: 'outline',
    line: 'M37 33V85',
    face: 'M11 11H85V36H11ZM49 60a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z',
  },
  code: { box: 'outline', line: 'M11 33H85M35 46L22 59L35 72M61 46L74 59L61 72M53 45L43 73' },
  check: { box: 'outline', line: 'M11 33H85M31 58L43 70L66 47' },
  operation: {
    box: 'filled',
    line: 'M66.8 54.8A20 20 0 1 1 58 30.7',
    face: 'M70.1 37.7L63.5 21.2L52.5 40.2Z',
  },
  // 制作物
  play: { box: 'outline', line: 'M11 33H85', face: 'M39 45V73L63 59Z' },
  tap: {
    box: 'filled',
    line: 'M28 48a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z',
    face: 'M40 48a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z',
  },
  // 備忘録
  read: { box: 'outline', line: 'M48 11V85M22 33H37M22 48H37M59 33H74M59 48H74' },
  write: { box: 'outline', line: 'M25 33H71M25 48H71M25 63H50' },
  bookmark: { box: 'filled', face: 'M32 26H64V72L48 59L32 72Z' },
  // 使用素材
  image: {
    box: 'outline',
    line: 'M12 74L36 51L51 66L65 53L84 71',
    face: 'M27 35a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z',
  },
  letter: { box: 'outline', line: 'M31 71L48 27L65 71M37 57H59' },
  sound: {
    box: 'outline',
    line: 'M44 64V28H64V41',
    face: 'M29 64a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z',
  },
  shapes: {
    box: 'outline',
    face: 'M27 27H43V43H27ZM53 53H69V69H53ZM53 35a8 8 0 1 0 16 0a8 8 0 1 0 -16 0ZM27 61a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z',
  },
  books: { box: 'outline', line: 'M30 27V70M44 27V70M58 29L69 69' },
  table: { box: 'outline', line: 'M11 36H85M11 60H85M36 11V85M60 11V85' },
  // お問い合わせ
  input: { box: 'outline', line: 'M25 33H41M33 33V63M25 63H41M50 48H72' },
  guard: { box: 'filled', line: 'M29 29H67V50L48 68L29 50Z' },
});

export type FirstViewIconName = keyof typeof firstViewIcons;
