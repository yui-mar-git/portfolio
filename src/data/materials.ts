import type { GameId } from './games';

/** 表示する順に並べる */
const materialCategories = [
  '画像・イラスト',
  'フォント',
  'SE・BGM',
  'アイコン',
  'ライブラリ',
  'データ',
] as const;

export type MaterialCategory = (typeof materialCategories)[number];

/** 素材を使う場所。ゲームのほかに、site（サイト全体）・footer・notes（備忘録）・calendar（日めくりカレンダー）・law-article（ランダム条文）がある */
export type MaterialPlace = GameId | 'site' | 'footer' | 'notes' | 'calendar' | 'law-article';

interface Material {
  name: string;
  /** 作者・提供元。使用素材ページに出す */
  author: string;
  url?: string;
  /** 使用箇所。使用素材ページと、ゲームのページの両方がこれをもとに表示する */
  usedIn: MaterialPlace[];
  /** 決まったライセンス名がある素材だけに書く。ないものは、提供元の利用規約に準拠して使う */
  license?: string;
  category: MaterialCategory;
}

/** サイトとゲームで使う素材。名前や URL を直すときは、ここだけを直す */
const materials: Material[] = [
  {
    name: 'いらすとや',
    author: 'いらすとや',
    url: 'https://www.irasutoya.com/',
    usedIn: ['roguelike', 'tower-defense', 'run-action'],
    category: '画像・イラスト',
  },
  {
    name: 'Inter',
    author: 'Google Fonts',
    url: 'https://fonts.google.com/specimen/Inter',
    usedIn: ['site'],
    license: 'SIL Open Font License 1.1',
    category: 'フォント',
  },
  {
    name: '魔王魂',
    author: '魔王魂',
    url: 'https://maou.audio/',
    usedIn: [
      'roguelike',
      'tower-defense',
      'run-action',
      'retro-shooting',
      'bullet-heaven',
      'minigame',
    ],
    category: 'SE・BGM',
  },
  {
    name: '効果音ラボ',
    author: '効果音ラボ',
    url: 'https://soundeffect-lab.info/',
    usedIn: [
      'roguelike',
      'tower-defense',
      'run-action',
      'retro-shooting',
      'bullet-heaven',
      'minigame',
    ],
    category: 'SE・BGM',
  },
  {
    name: 'PANICPUMPKIN',
    author: 'PANICPUMPKIN（ぱにぱむ）',
    url: 'https://pansound.com/panicpumpkin/',
    usedIn: ['minigame'],
    category: 'SE・BGM',
  },
  {
    name: 'Simple Icons',
    author: 'Simple Icons',
    url: 'https://simpleicons.org/',
    usedIn: ['footer'],
    license: 'CC0 1.0 Universal',
    category: 'アイコン',
  },
  // 備忘録ページの各サービスのロゴは Simple Icons ではなく各社の公式ロゴ
  {
    name: 'Zenn ロゴ',
    author: '© Classmethod, Inc.',
    usedIn: ['notes'],
    license: 'Classmethod, Inc. の商標',
    category: 'アイコン',
  },
  {
    name: 'note ロゴ',
    author: '© note inc.',
    usedIn: ['notes'],
    license: 'note inc. の商標',
    category: 'アイコン',
  },
  {
    name: 'Qiita ロゴ',
    author: '© Qiita Inc.',
    usedIn: ['notes'],
    license: 'Qiita Inc. の商標',
    category: 'アイコン',
  },
  {
    name: 'Phaser ロゴ',
    author: '© Phaser Studio Inc.',
    url: 'https://phaser.io/',
    usedIn: ['tower-defense', 'retro-shooting'],
    license: 'Phaser Studio Inc. の商標',
    category: 'アイコン',
  },
  {
    name: 'Phaser 3',
    author: '© Photon Storm Ltd.',
    url: 'https://phaser.io/',
    usedIn: ['tower-defense', 'retro-shooting'],
    license: 'MIT License',
    category: 'ライブラリ',
  },
  {
    name: '天気と大気の予報',
    author: 'Open-Meteo',
    url: 'https://open-meteo.com/',
    usedIn: ['calendar'],
    license: 'CC BY 4.0',
    category: 'データ',
  },
  {
    name: '都市の座標',
    author: 'GeoNames',
    url: 'https://www.geonames.org/',
    usedIn: ['calendar'],
    license: 'CC BY 4.0',
    category: 'データ',
  },
  {
    name: '法令の条文',
    author: 'e-Gov法令検索（デジタル庁）',
    url: 'https://laws.e-gov.go.jp/',
    usedIn: ['law-article'],
    category: 'データ',
  },
];

export interface MaterialGroup {
  category: MaterialCategory;
  items: Material[];
}

const groupByCategory = (items: Material[]): MaterialGroup[] =>
  materialCategories
    .map((category) => ({ category, items: items.filter((item) => item.category === category) }))
    .filter((group) => group.items.length > 0);

export const allMaterialGroups = groupByCategory(materials);

/** ライブラリは、ゲームのページでは「使用技術」に書くので除く */
export const getGameMaterialGroups = (gameId: GameId) =>
  groupByCategory(
    materials.filter(
      ({ category, usedIn }) =>
        category !== 'ライブラリ' && (usedIn.includes('site') || usedIn.includes(gameId)),
    ),
  );
