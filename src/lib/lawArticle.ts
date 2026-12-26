import lawFields from '@/data/law-articles.json';

/**
 * 分野ごとの法令と、本則にある条番号の一覧。e-Gov 法令API（2026-12-26 時点）から作り、
 * 廃止されて「削除」だけが残る条文は除いた。
 * 「1-3 3_2 4-32」は、第1〜3条、第3条の2、第4〜32条を表す
 */
export { lawFields };

interface Law {
  id: string;
  name: string;
  articles: string;
}

/** 法令API が返す、法令の XML を JSON にしたもの */
interface LawNode {
  tag: string;
  children: (LawNode | string)[];
}

export interface LawLine {
  /** 「２」「一」「イ」など。第1項には番号がない */
  label: string;
  text: string;
  /** 項を 0、号を 1 とする深さ */
  depth: number;
}

export interface LawArticle {
  lawName: string;
  /** 第三十二条 */
  title: string;
  /** （引用）。見出しのない条文もある */
  caption: string;
  lines: LawLine[];
  /** 表や図など、文章として出せない部分があるか */
  hasOmission: boolean;
  sourceUrl: string;
}

const pickRandom = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/** 「3_2-4」を ["3_2", "3_3", "3_4"] に広げる */
function expandArticles(articles: string): string[] {
  return articles.split(' ').flatMap((range) => {
    const [first, last] = range.split('-');
    const parts = first.split('_');
    const start = Number(parts.pop());
    const end = Number(last ?? start);
    return Array.from({ length: end - start + 1 }, (_, i) => [...parts, start + i].join('_'));
  });
}

const isNode = (child: LawNode | string): child is LawNode => typeof child !== 'string';
const findChild = (node: LawNode, tag: string) =>
  node.children.filter(isNode).find((child) => child.tag === tag);

function getText(node: LawNode | string | undefined): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  // ふりがなは、本文に続けて読むと二重になるため除く
  if (node.tag === 'Rt') return '';
  // 用語と説明が欄に分かれている号は、間を空けてつなぐ
  const separator = node.children.some((child) => isNode(child) && child.tag === 'Column')
    ? '　'
    : '';
  return node.children.map(getText).join(separator);
}

/** 項と、その中の号や「イ・ロ・ハ」を、上から順に1行ずつにする */
function getLines(node: LawNode, depth: number): { lines: LawLine[]; hasOmission: boolean } {
  const labelTag = node.tag === 'Paragraph' ? 'ParagraphNum' : `${node.tag}Title`;
  const sentenceTag = `${node.tag}Sentence`;
  const lines = [
    {
      label: getText(findChild(node, labelTag)),
      text: getText(findChild(node, sentenceTag)),
      depth,
    },
  ];
  let hasOmission = false;

  for (const child of node.children.filter(isNode)) {
    if (/^(Item|Subitem\d+)$/.test(child.tag)) {
      const nested = getLines(child, depth + 1);
      lines.push(...nested.lines);
      hasOmission ||= nested.hasOmission;
    } else if (![labelTag, sentenceTag, 'ParagraphCaption'].includes(child.tag)) {
      hasOmission = true;
    }
  }
  return { lines, hasOmission };
}

function parseArticle(law: Law, number: string, article: LawNode): LawArticle {
  const paragraphs = article.children.filter(isNode).filter(({ tag }) => tag === 'Paragraph');
  const results = paragraphs.map((paragraph) => getLines(paragraph, 0));
  return {
    lawName: law.name,
    title: getText(findChild(article, 'ArticleTitle')),
    caption: getText(findChild(article, 'ArticleCaption')),
    lines: results.flatMap(({ lines }) => lines),
    hasOmission: results.some(({ hasOmission }) => hasOmission),
    sourceUrl: `https://laws.e-gov.go.jp/law/${law.id}#Mp-At_${number}`,
  };
}

/** 本則（MainProvision）の条文を指定するため、同じ条番号を持つ附則の条文は混ざらない */
async function fetchArticle(law: Law, number: string): Promise<LawArticle | null> {
  const res = await fetch(
    `https://laws.e-gov.go.jp/api/2/law_data/${law.id}?elm=MainProvision-Article_${number}`,
  );
  // 一覧を作ったあとの改正で、なくなった条文
  if (res.status === 400) return null;
  if (!res.ok) throw new Error(`Law API status: ${res.status}`);

  const { law_full_text: node } = await res.json();
  const article = parseArticle(law, number, node);
  const isDeleted = article.lines.every(({ text }) => text === '' || text === '削除');
  return isDeleted ? null : article;
}

const MAX_ATTEMPTS = 3;

/** 条文の多い法令ばかりにならないよう、先に法令を選び、その中から条文を選ぶ */
export async function drawArticle(fieldId: string): Promise<LawArticle> {
  const laws: Law[] = lawFields
    .filter(({ id }) => fieldId === 'all' || id === fieldId)
    .flatMap((field) => field.laws);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const law = pickRandom(laws);
    const article = await fetchArticle(law, pickRandom(expandArticles(law.articles)));
    if (article) return article;
  }
  throw new Error('No article found');
}
