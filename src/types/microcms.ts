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
}

export interface MicroCMSUpdate {
  id: string;
  date: string;
  content: string;
  /** 追加した機能があるページの場所。ない場合もある */
  url?: string;
  /** 内容のうち、リンクを付ける言葉 */
  link_text?: string;
}
