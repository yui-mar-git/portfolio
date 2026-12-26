import type { MicroCMSPortfolio } from '@/types/microcms';

/** ゲームの長さを示すタグと、その基準。slug は、絞り込んだときの URL に使う（/portfolio/games/#minigame） */
export const gameLengths = [
  { tag: 'ミニゲーム', slug: 'minigame', playTime: '10分以内' },
  { tag: 'ライトゲーム', slug: 'lightgame', playTime: '10〜30分' },
  { tag: 'ミドルゲーム', slug: 'middlegame', playTime: '30分〜1時間' },
  { tag: 'ヘビーゲーム', slug: 'heavygame', playTime: '1時間以上' },
];

/** 対応している端末を示すタグ。カードに短く出すため、タグ名は略し、説明で補う */
export const devices = [
  { tag: 'PC対応', slug: 'pc', device: 'パソコン' },
  { tag: 'SP対応', slug: 'sp', device: 'スマートフォン' },
];

/** タグで絞り込んだときに、見出しの下へ出す説明。決めていないタグでは出さない */
export function getTagDescription(tagName: string, categoryName: string): string | undefined {
  const playTime = gameLengths.find(({ tag }) => tag === tagName)?.playTime;
  if (playTime) return `1回のプレイ時間の目安が${playTime}のゲームです。`;
  const device = devices.find(({ tag }) => tag === tagName)?.device;
  return device && `${device}の画面と操作に対応した${categoryName}です。`;
}

interface WorkTag {
  name: string;
  slug: string;
}

/** microCMS の「タグ」は1行の文字なので、「、」「,」か空白で区切ると複数付けられるようにする */
export const getWorkTags = ({ tags }: MicroCMSPortfolio): WorkTag[] =>
  (tags ?? '')
    .split(/[、,\s]+/)
    .filter(Boolean)
    .map((name) => ({
      name,
      slug:
        [...gameLengths, ...devices].find(({ tag }) => tag === name)?.slug ??
        encodeURIComponent(name),
    }));
