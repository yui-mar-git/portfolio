interface BulletHeavenRecord {
  bestTime: number;
  bestKills: number;
  bestLevel: number;
  totalKills: number;
  clears: number;
}

export interface BulletHeavenAchievement {
  id: string;
  cat: 'survive' | 'defeat';
  title: string;
  cond: string;
  desc: string;
  isUnlocked: (record: BulletHeavenRecord) => boolean;
}

export const BULLET_HEAVEN_ACHIEVEMENTS: BulletHeavenAchievement[] = [
  {
    id: 'time60',
    cat: 'survive',
    title: '1分生存',
    cond: '1回の挑戦で1分生き残る',
    desc: '囲まれる前に動き続ける。基本の立ち回りが身についた証。',
    isUnlocked: (r) => r.bestTime >= 60,
  },
  {
    id: 'time180',
    cat: 'survive',
    title: '3分生存',
    cond: '1回の挑戦で3分生き残る',
    desc: '撃ってくる敵が混ざる時間帯を抜けた証。',
    isUnlocked: (r) => r.bestTime >= 180,
  },
  {
    id: 'clear1',
    cat: 'survive',
    title: 'ボス撃破',
    cond: '5分で現れるボスを倒す',
    desc: '選んだ強化が、最後までかみ合った証。',
    isUnlocked: (r) => r.clears >= 1,
  },
  {
    id: 'time600',
    cat: 'survive',
    title: '10分生存',
    cond: 'クリア後も続けて、10分生き残る',
    desc: '画面を埋めつくす敵のなかで、道を見つけ続けた証。',
    isUnlocked: (r) => r.bestTime >= 600,
  },
  {
    id: 'kill1000',
    cat: 'defeat',
    title: '1,000体撃破',
    cond: '1回の挑戦で1,000体倒す',
    desc: '武器がそろい、敵の群れを押し返せるようになった証。',
    isUnlocked: (r) => r.bestKills >= 1000,
  },
  {
    id: 'kill5000',
    cat: 'defeat',
    title: '5,000体撃破',
    cond: '1回の挑戦で5,000体倒す',
    desc: 'どこへ動いても敵が消えていく、このジャンルの醍醐味に届いた証。',
    isUnlocked: (r) => r.bestKills >= 5000,
  },
  {
    id: 'level30',
    cat: 'defeat',
    title: 'レベル30到達',
    cond: '1回の挑戦でレベル30になる',
    desc: '倒すだけでなく、経験値を拾いに行けた証。',
    isUnlocked: (r) => r.bestLevel >= 30,
  },
  {
    id: 'total50000',
    cat: 'defeat',
    title: '累計50,000体',
    cond: 'これまでに合計50,000体倒す',
    desc: 'くり返し挑み続けた証。',
    isUnlocked: (r) => r.totalKills >= 50000,
  },
];
