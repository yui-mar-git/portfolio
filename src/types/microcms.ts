interface MicroCMSImage {
  url: string;
  width: number;
  height: number;
}

export interface MicroCMSListResponse<T> {
  contents: T[];
  totalCount: number;
  offset: number;
  limit: number;
}

export interface MicroCMSPortfolio {
  id: string;
  title: string;
  description: string;
  thumbnail?: MicroCMSImage;
  tags?: string;
  url?: string;
  pickup_order?: number;
  /** 「ゲーム」「ツール」「その他」のどれか。microCMS のセレクトは、1つだけ選ぶ設定でも配列で返る */
  category?: string[];
  /** リッチエディタで書いた HTML */
  production_note?: string;
  /** YouTube の URL。空のときは、ゲームのページに「現在、準備中」と出る */
  intro_video_url?: string;
  play_video_url?: string;
}

export interface MicroCMSUpdate {
  id: string;
  date: string;
  /** 「{{/profile/}}」のように場所を書いた部分は、そのページの名前とリンクになる */
  content: string;
}
