import { gameTitles } from '@/data/games';
import { toolTitles } from '@/data/tools';
import { fetchMicroCMS } from '@/lib/microcms';
import { homeSectionNames, pageNames } from '@/lib/navigation';
import { getCategorizedWorks } from '@/lib/workCategories';
import type { MicroCMSListResponse, MicroCMSUpdate } from '@/types/microcms';

interface UpdateText {
  text: string;
  href?: string;
}

export interface Update {
  /** 2026-12-26 */
  date: string;
  content: UpdateText[];
}

const MAX_PER_REQUEST = 100;
const base = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL;

/** サイト内の場所（/profile/ など）と、今の名前の対応 */
async function getNamesByPath(): Promise<Map<string, string>> {
  const categories = await getCategorizedWorks();
  return new Map([
    ...Object.entries(pageNames).map(([id, name]) => [`/${id}/`, name] as const),
    ...Object.entries(homeSectionNames).map(([id, name]) => [`/#${id}`, name] as const),
    ...Object.entries({ ...gameTitles, ...toolTitles }).map(
      ([id, name]) => [`/portfolio/${id}/`, name] as const,
    ),
    ...categories.map(({ slug, name }) => [`/portfolio/${slug}/`, name] as const),
    // 名前は microCMS で変えられるため、コードに書いた名前より優先する
    ...categories.flatMap(({ works }) => works.map(({ url = '', title }) => [url, title] as const)),
  ]);
}

/** 「{{/profile/}}」のように書いた場所を、そのページの今の名前とリンクにする */
function parseContent(content: string, namesByPath: Map<string, string>): UpdateText[] {
  return content.split(/\{\{(.+?)\}\}/).map((part, index) => {
    const isPath = index % 2 === 1;
    if (!isPath) return { text: part };
    const name = namesByPath.get(part);
    // 書き間違いのまま公開しないよう、ビルドを止める
    if (!name) throw new Error(`更新履歴に書かれた場所が見つかりません: ${part}（${content}）`);
    return { text: name, href: `${base}${part}` };
  });
}

/** 更新履歴を新しい順に返す。同じ日のものは、microCMS の管理画面で並べた順のままにする */
export async function getUpdates(): Promise<Update[]> {
  const contents: MicroCMSUpdate[] = [];
  let totalCount: number;
  do {
    const response = await fetchMicroCMS<MicroCMSListResponse<MicroCMSUpdate>>('updates', {
      limit: String(MAX_PER_REQUEST),
      offset: String(contents.length),
    });
    contents.push(...response.contents);
    totalCount = response.contents.length > 0 ? response.totalCount : contents.length;
  } while (contents.length < totalCount);

  const namesByPath = await getNamesByPath();
  return contents
    .map(({ date, content }) => ({
      // 日付は UTC で届き、日本時間の0時が前の日になるため、日本時間に直す
      date: new Date(date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }),
      content: parseContent(content, namesByPath),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
