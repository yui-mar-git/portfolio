import { fetchMicroCMS } from '@/lib/microcms';
import type { MicroCMSListResponse, MicroCMSPortfolio } from '@/types/microcms';

const base = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL;

// 見出しを並べる順。カテゴリを選び忘れた制作物も消えないよう、最後の「その他」に入れる
const categories = [
  { name: 'ゲーム', slug: 'games' },
  { name: 'ツール', slug: 'tools' },
  { name: 'その他', slug: 'others' },
].map((category) => ({ ...category, href: `${base}/portfolio/${category.slug}/` }));

export const getWorkCategory = (work: MicroCMSPortfolio) =>
  categories.find(({ name }) => work.category?.includes(name)) ?? categories[categories.length - 1];

/** 制作物があるカテゴリだけを返す */
export async function getCategorizedWorks() {
  const { contents } = await fetchMicroCMS<MicroCMSListResponse<MicroCMSPortfolio>>('portfolio', {
    limit: '100',
  });
  return categories
    .map((category) => ({
      ...category,
      works: contents.filter((work) => getWorkCategory(work) === category),
    }))
    .filter(({ works }) => works.length > 0);
}
