type Table = (string | number)[][];

/** 「=」などで始まる文字を表計算ソフトが数式として実行するのを防ぐ */
const escapeFormula = (text: string) => (/^[=+\-@\t]/.test(text) ? `'${text}` : text);

const toText = (value: string | number) =>
  typeof value === 'number' ? String(value) : escapeFormula(value.replaceAll('\n', '、'));

const toCsv = (table: Table) =>
  table
    .map((row) => row.map((value) => `"${toText(value).replaceAll('"', '""')}"`).join(','))
    .join('\r\n');

export function downloadCsv(table: Table, name: string) {
  // 先頭の BOM がないと、Excel で開いたときに文字化けする
  const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv(table)}`], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** タブ区切りにすると、スプレッドシートに貼り付けたときに1マスずつ分かれる */
export const copyForSpreadsheet = (table: Table) =>
  navigator.clipboard.writeText(
    table
      .map((row) => row.map((value) => toText(value).replaceAll('\t', ' ')).join('\t'))
      .join('\n'),
  );
