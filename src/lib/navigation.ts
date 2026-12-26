const base = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL;

export const homeUrl = `${base}/`;

/** ページの名前。キーはページの URL と同じ。変えるときはここだけを直す */
export const pageNames = {
  profile: '自己紹介',
  portfolio: '制作物',
  notes: '備忘録',
  credits: '使用素材',
  contact: 'お問い合わせ',
  updates: '更新履歴',
};

/** トップページの中の見出し。キーは見出しの id と同じ */
export const homeSectionNames = {
  pickup: 'ピックアップ',
  'latest-articles': '新着記事',
};

// ヘッダーとフッターで同じ並びを使う
export const navLinks = (['profile', 'portfolio', 'notes', 'credits', 'contact'] as const).map(
  (id) => ({ href: `${base}/${id}/`, label: pageNames[id], id }),
);
