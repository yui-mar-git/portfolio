import { fetchMicroCMS } from '@/lib/microcms';
import type { MicroCMSListResponse, MicroCMSUpdate } from '@/types/microcms';

export interface Update {
  /** 2026-12-26 */
  date: string;
  content: string;
  url?: string;
  /** 内容のうち、リンクを付ける言葉 */
  linkText?: string;
}

const MAX_PER_REQUEST = 100;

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

  return contents
    .map(({ date, content, url, link_text }) => ({
      // 日付は UTC で届き、日本時間の0時が前の日になるため、日本時間に直す
      date: new Date(date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }),
      content,
      url,
      linkText: link_text,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
