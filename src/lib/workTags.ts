import type { MicroCMSPortfolio } from '@/types/microcms';

/** microCMS の「タグ」は1行の文字なので、「、」か「,」で区切ると複数付けられるようにする */
export const getWorkTags = ({ tags }: MicroCMSPortfolio): string[] =>
  (tags ?? '')
    .split(/[、,]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
