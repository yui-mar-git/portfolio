interface HashPaginationOptions {
  /** 一覧の全体。切り替えたとき、この先頭まで戻る */
  root: HTMLElement;
  items: HTMLElement[];
  itemsPerPage: number;
  /** 絞り込みに使う値。1つの項目が複数持てる */
  getFilters: (item: HTMLElement) => string[];
  /** 絞り込みが変わったときに呼ぶ。絞り込んでいなければ空文字 */
  onFilterChange: (filter: string) => void;
}

/** 「#」から始まるリンクは、共通の public/script.js がページ内の移動として扱うため、場所から書く */
export const getHashHref = (hash: string) => `${location.pathname}#${hash}`;

/**
 * 一覧の絞り込みとページ送りを、URL の「#」で切り替える。生成するページの数を増やさずに済む。
 * 「#2」は2ページ目、「#minigame」は絞り込み、「#minigame/2」は絞り込んだ2ページ目を表す
 */
export function setUpHashPagination({
  root,
  items,
  itemsPerPage,
  getFilters,
  onFilterChange,
}: HashPaginationOptions) {
  const pageLinks = root.querySelector<HTMLElement>('.page-links')!;
  const filters = new Set(items.flatMap(getFilters));

  function parseHash() {
    const hash = location.hash.slice(1);
    // 「#2026」のような数字だけの絞り込みを、ページ番号と間違えないよう先に調べる
    if (filters.has(hash)) return { filter: hash, page: 1 };
    const [, filter = '', page = '1'] = /^(?:(.+)\/)?(\d+)$/.exec(hash) ?? [];
    return { filter: filters.has(filter) ? filter : '', page: Number(page) };
  }

  function createPageLink(page: number, filter: string, isCurrent: boolean) {
    const link = document.createElement('a');
    link.href = getHashHref(filter ? `${filter}/${page}` : String(page));
    link.textContent = String(page);
    if (isCurrent) link.ariaCurrent = 'page';
    return link;
  }

  function showItems() {
    const { filter, page } = parseHash();
    const matches = filter ? items.filter((item) => getFilters(item).includes(filter)) : items;
    const pageCount = Math.ceil(matches.length / itemsPerPage);
    const currentPage = Math.min(Math.max(page, 1), pageCount);
    const start = (currentPage - 1) * itemsPerPage;
    const visibleItems = matches.slice(start, start + itemsPerPage);

    items.forEach((item) => {
      item.hidden = !visibleItems.includes(item);
    });
    pageLinks.hidden = pageCount <= 1;
    pageLinks.replaceChildren(
      ...Array.from({ length: pageCount }, (_, index) =>
        createPageLink(index + 1, filter, index + 1 === currentPage),
      ),
    );
    onFilterChange(filter);
  }

  window.addEventListener('hashchange', () => {
    showItems();
    root.scrollIntoView();
  });
  showItems();
}
