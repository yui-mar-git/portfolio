export interface Certification {
  name: string;
  status?: '取得済' | '一部合格' | '挑戦中';
  /** 取得日または一部合格日（YYYY/MM/DD） */
  date?: string;
}

/** 系統ごとの資格。それぞれ、先に取る資格から順に並べる */
export const certificationSystems: Certification[][] = [
  [
    { name: 'ITパスポート', status: '取得済', date: '2024/10/12' },
    { name: '基本情報技術者', status: '挑戦中' },
    { name: '応用情報技術者' },
  ],
  [
    { name: '3級ウェブデザイン技能士', status: '取得済', date: '2025/12/25' },
    { name: '2級ウェブデザイン技能士', status: '一部合格', date: '2026/09/28' },
    { name: '1級ウェブデザイン技能士' },
  ],
  [
    { name: '3級FP技能士', status: '取得済', date: '2026/04/20' },
    { name: '2級FP技能士', status: '挑戦中' },
    { name: '1級FP技能士' },
  ],
  [
    { name: '3級知的財産管理技能士', status: '一部合格', date: '2026/04/20' },
    { name: '2級知的財産管理技能士' },
    { name: '1級知的財産管理技能士' },
  ],
];
