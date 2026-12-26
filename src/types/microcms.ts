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
  /** リッチエディタで書いた HTML */
  production_note?: string;
}
