const base = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL;

export const homeUrl = `${base}/`;

// ヘッダーとフッターで同じ並びを使う
export const navLinks = [
  { href: `${base}/profile/`, label: '自己紹介', id: 'profile' },
  { href: `${base}/portfolio/`, label: '制作物', id: 'portfolio' },
  { href: `${base}/notes/`, label: '備忘録', id: 'notes' },
  { href: `${base}/credits/`, label: '使用素材', id: 'credits' },
  { href: `${base}/contact/`, label: 'お問い合わせ', id: 'contact' },
];
