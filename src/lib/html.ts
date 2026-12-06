/**
 * 外部（microCMS 等）由来のテキストを set:html で安全に表示するための補助関数。
 * HTML として解釈されないよう先にエスケープし、そのあとで改行だけを <br> に変換する。
 */
const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

export function nl2br(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, '<br>');
}
