interface FamilyMember {
  id: string;
  name: string;
  birthYear: number;
}

export interface LifeEvent {
  id: string;
  year: number;
  memberId: string;
  name: string;
  /** 万円 */
  cost: number;
}

export interface LifePlan {
  members: FamilyMember[];
  events: LifeEvent[];
  /** 表に出す年数 */
  span: number;
}

const STORAGE_KEY = 'life_plan_v1';

export const createId = () => crypto.randomUUID();

/** 金額は計算の様子を見せるための仮の数字で、平均や目安ではない */
export function createSamplePlan(startYear: number): LifePlan {
  const [self, partner, child] = [createId(), createId(), createId()];
  const createEvent = (yearsLater: number, memberId: string, name: string, cost: number) => ({
    id: createId(),
    year: startYear + yearsLater,
    memberId,
    name,
    cost,
  });
  return {
    span: 10,
    members: [
      { id: self, name: '本人', birthYear: startYear - 28 },
      { id: partner, name: '配偶者', birthYear: startYear - 27 },
      { id: child, name: '第1子', birthYear: startYear + 2 },
    ],
    events: [
      createEvent(0, self, '引っ越し', 50),
      createEvent(2, child, '誕生', 50),
      createEvent(3, self, '車の購入', 200),
      createEvent(6, partner, '家族旅行', 30),
      createEvent(8, self, '住宅の購入（頭金）', 500),
      createEvent(9, child, '小学校入学', 20),
    ],
  };
}

export function loadPlan(): LifePlan | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** 保存できたかどうかを返す */
export function savePlan(plan: LifePlan): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function clearPlan() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 保存できない設定のブラウザでは、消すものもない
  }
}

export const getTotalCost = (events: LifeEvent[]) =>
  events.reduce((total, { cost }) => total + cost, 0);
