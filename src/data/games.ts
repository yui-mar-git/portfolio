/** ゲームの ID（ページの URL と同じ）と名前。名前は、microCMS から取れないときに使う */
export const gameTitles = {
  roguelike: 'ローグライクカードゲーム',
  'tower-defense': 'タワーディフェンス',
  'run-action': '横スクロールアクション',
  'retro-shooting': 'レトロシューティング',
  minigame: 'タップでスコアアタック！',
};

export type GameId = keyof typeof gameTitles;
