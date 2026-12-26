import laws from '@/data/law-articles.json';

/**
 * 法令と、本則にある条番号の一覧（law-articles.json）は、e-Gov 法令API（2026-12-26 時点）から作り、
 * 廃止されて「削除」だけが残る条文は除いた。
 * 「1-3 3_2 4-32」は、第1〜3条、第3条の2、第4〜32条を表す
 */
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

/** 同じ種からは、いつも同じ順番で数を返す乱数（mulberry32） */
function createRandom(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) % max;
  };
}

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

const ARTICLES_PER_DAY = 5;
const MAX_ATTEMPTS = 3;

async function fetchFirstAvailable(law: Law, numbers: string[]): Promise<LawArticle> {
  for (const number of numbers) {
    const article = await fetchArticle(law, number);
    if (article) return article;
  }
  throw new Error(`No article found: ${law.name}`);
}

/**
 * その日（YYYY-MM-DD）の条文。日付から決まるため、保存しなくても前の日の条文を出せる。
 * 条文の多い法令に偏らないよう、先に別々の法令を選び、それぞれから1つずつ選ぶ
 */
export function getDailyArticles(date: string): Promise<LawArticle[]> {
  const random = createRandom(Number(date.replaceAll('-', '')));
  const remainingLaws: Law[] = [...laws];

  const picks = Array.from({ length: ARTICLES_PER_DAY }, () => {
    const [law] = remainingLaws.splice(random(remainingLaws.length), 1);
    const numbers = expandArticles(law.articles);
    // 改正でなくなった条文に当たったときのため、代わりの条文も選んでおく
    return {
      law,
      numbers: Array.from({ length: MAX_ATTEMPTS }, () => numbers[random(numbers.length)]),
    };
  });
  return Promise.all(picks.map(({ law, numbers }) => fetchFirstAvailable(law, numbers)));
}
