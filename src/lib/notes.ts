export interface TechArticle {
  title: string;
  url: string;
  date: string;
  source: 'Qiita' | 'Zenn' | 'note';
  thumbnail?: string;
}

const QIITA_USER_ID = 'yui-mar';
const ZENN_USER_ID = 'yui_mar';
const NOTE_USER_ID = 'yui_mar';

/** 掲載先ごとの、自分のページ */
export const profileUrls: Record<TechArticle['source'], string> = {
  Qiita: `https://qiita.com/${QIITA_USER_ID}`,
  Zenn: `https://zenn.dev/${ZENN_USER_ID}`,
  note: `https://note.com/${NOTE_USER_ID}`,
};

function extractThumbnailFromXml(block: string): string | undefined {
  // 1. Check <media:thumbnail>http...</media:thumbnail> or <media:thumbnail url="...">
  const mediaThumbMatch =
    block.match(/<media:thumbnail[^>]*>([\s\S]*?)<\/media:thumbnail>/i) ||
    block.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i);
  if (mediaThumbMatch && mediaThumbMatch[1]) {
    const raw = mediaThumbMatch[1].trim();
    if (raw.startsWith('http')) return raw;
  }

  // 2. Check <media:content url="..."> or <enclosure url="...">
  const mediaContentMatch =
    block.match(/<media:content[^>]*url=["']([^"']+)["']/i) ||
    block.match(/<enclosure[^>]*url=["']([^"']+)["']/i);
  if (mediaContentMatch && mediaContentMatch[1]) return mediaContentMatch[1].trim();

  // 3. Check <img> tag inside description or content
  const imgMatch = block.match(/<img[^>]*src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1]) return imgMatch[1].trim();

  return undefined;
}

interface QiitaItem {
  title?: string;
  url?: string;
  created_at?: string;
  body?: string;
}

async function fetchQiitaArticles(): Promise<TechArticle[]> {
  try {
    const res = await fetch(`https://qiita.com/api/v2/users/${QIITA_USER_ID}/items?per_page=20`, {
      headers: {
        'User-Agent': 'AstroPortfolioApp/1.0',
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data.map((item: QiitaItem) => {
      let thumbnail: string | undefined = undefined;
      if (item.body) {
        const match =
          item.body.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/i) ||
          item.body.match(/<img[^>]*src=["']([^"']+)["']/i);
        if (match && match[1]) thumbnail = match[1];
      }

      return {
        title: item.title || '',
        url: item.url || '',
        date: item.created_at ? item.created_at.split('T')[0] : '',
        source: 'Qiita' as const,
        thumbnail,
      };
    });
  } catch (e) {
    console.warn('Failed to fetch Qiita articles:', e);
    return [];
  }
}

async function parseRssFeed(url: string, source: 'Zenn' | 'note'): Promise<TechArticle[]> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'AstroPortfolioApp/1.0',
      },
    });
    if (!res.ok) return [];
    const text = await res.text();
    const items: TechArticle[] = [];
    const matches = text.matchAll(/<item>([\s\S]*?)<\/item>|<entry>([\s\S]*?)<\/entry>/gi);

    for (const match of matches) {
      const block = match[1] || match[2];
      const titleMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const linkMatch = block.match(
        /<link[^>]*href="([^"]+)"|<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i,
      );
      const dateMatch = block.match(
        /<pubDate>([\s\S]*?)<\/pubDate>|<published>([\s\S]*?)<\/published>|<updated>([\s\S]*?)<\/updated>/i,
      );
      const thumbnail = extractThumbnailFromXml(block);

      const title = titleMatch ? titleMatch[1].trim() : '';
      const link = linkMatch ? (linkMatch[1] || linkMatch[2] || '').trim() : '';
      const dateRaw = dateMatch ? (dateMatch[1] || dateMatch[2] || dateMatch[3] || '').trim() : '';

      if (title && link) {
        let dateStr = '';
        if (dateRaw) {
          try {
            const parsed = new Date(dateRaw);
            if (!Number.isNaN(parsed.getTime())) {
              // Zenn は GMT、note は日本時間で配信されるため、日本時間に揃えて元の投稿日（YYYY-MM-DD）にする
              dateStr = parsed.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
            } else {
              dateStr = dateRaw.split('T')[0] || dateRaw;
            }
          } catch {
            dateStr = dateRaw;
          }
        }

        items.push({
          title,
          url: link,
          date: dateStr,
          source,
          thumbnail,
        });
      }
    }
    return items;
  } catch (e) {
    console.warn(`Failed to fetch RSS feed from ${url}:`, e);
    return [];
  }
}

async function parseRssFeedWithFallback(
  primaryId: string,
  secondaryId: string,
  baseUrl: string,
  pathSuffix: string,
  source: 'Zenn' | 'note',
): Promise<TechArticle[]> {
  let items = await parseRssFeed(`${baseUrl}/${primaryId}/${pathSuffix}`, source);
  if (items.length === 0 && primaryId !== secondaryId) {
    items = await parseRssFeed(`${baseUrl}/${secondaryId}/${pathSuffix}`, source);
  }
  return items;
}

export async function getTechArticles(limit: number = 6): Promise<TechArticle[]> {
  try {
    const [qiitaArticles, zennArticles, noteArticles] = await Promise.all([
      fetchQiitaArticles(),
      // Zenn と note の RSS は CDN に古い内容が残る（Zenn は2時間）ため、毎回異なるクエリを付けて最新を取得する
      parseRssFeedWithFallback(
        ZENN_USER_ID,
        'yui-mar',
        'https://zenn.dev',
        `feed?t=${Date.now()}`,
        'Zenn',
      ),
      parseRssFeedWithFallback(
        NOTE_USER_ID,
        'yui-mar',
        'https://note.com',
        `rss?t=${Date.now()}`,
        'note',
      ),
    ]);

    const combined = [...qiitaArticles, ...zennArticles, ...noteArticles];
    combined.sort((a, b) => (a.date < b.date ? 1 : -1));

    return combined.slice(0, limit);
  } catch (e) {
    console.error('Failed to get tech articles:', e);
    return [];
  }
}
