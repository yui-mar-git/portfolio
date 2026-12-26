import type { MicroCMSPortfolio } from '@/types/microcms';

/** ゲームの長さを示すタグと、その基準。slug は、絞り込んだときの URL に使う（/portfolio/games/#minigame） */
export const gameLengths = [
  { tag: 'ミニゲーム', slug: 'minigame', playTime: '数分' },
  { tag: 'ミドルゲーム', slug: 'middlegame', playTime: '30分ほど' },
  { tag: '本格ゲーム', slug: 'longgame', playTime: '1時間以上' },
];

interface WorkTag {
  name: string;
  slug: string;
}

/** microCMS の「タグ」は1行の文字なので、「、」か「,」で区切ると複数付けられるようにする */
export const getWorkTags = ({ tags }: MicroCMSPortfolio): WorkTag[] =>
  (tags ?? '')
    .split(/[、,]/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      slug: gameLengths.find(({ tag }) => tag === name)?.slug ?? encodeURIComponent(name),
    }));
