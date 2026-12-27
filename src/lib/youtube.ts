/** YouTube の URL（通常、短縮、埋め込み、ショート）から動画の ID を取り出す */
export function getYouTubeId(url: string | undefined): string | undefined {
  return url?.match(
    /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/,
  )?.[1];
}
