interface FamilyMember {
  id: string;
  name: string;
  birthYear: number;
}

interface LifeEvent {
  id: string;
  year: number;
  memberId: string;
  name: string;
  /** 万円 */
  cost: number;
}

/** 毎年の収入・支出 */
interface CashItem {
  id: string;
  name: string;
  /** 基準年の金額（万円） */
  amount: number;
  /** 変動率（%） */
  rate: number;
  /** 0 のときは、表の最初の年から */
  startYear: number;
  /** 0 のときは、表の最後の年まで */
  endYear: number;
}

/** アセットアロケーションでの分け方。この順に並べる */
export const assetClasses = [
  { key: 'deposits', label: '預貯金' },
  { key: 'domesticBonds', label: '国内債券' },
  { key: 'domesticStocks', label: '国内株式' },
  { key: 'foreignBonds', label: '外国債券' },
  { key: 'foreignStocks', label: '外国株式' },
  { key: 'others', label: 'その他（不動産・金など）' },
] as const;

type AssetClass = (typeof assetClasses)[number]['key'];

/** 資産・負債 */
interface BalanceItem {
  id: string;
  name: string;
  /** 万円 */
  amount: number;
}

interface Asset extends BalanceItem {
  /** 空のときは、アセットアロケーションに入れない */
  assetClass?: AssetClass | '';
}

export interface LifePlan {
  /** 表に出す年数 */
  span: number;
  members: FamilyMember[];
  events: LifeEvent[];
  incomes: CashItem[];
  expenses: CashItem[];
  /** 基準年の末の金融資産残高（万円） */
  savings: number;
  /** 金融資産残高の変動率（%） */
  savingsRate: number;
  assets: Asset[];
  debts: BalanceItem[];
  /** 自分で決めた、資産の種類ごとの目標の割合（%） */
  targets: Record<AssetClass, number>;
}

export type ListName = 'members' | 'events' | 'incomes' | 'expenses' | 'assets' | 'debts';

/** 1つのマスに複数のできごとが入るときは、改行で区切る */
type CellValue = string | number;

export interface PlanRow {
  /** 「収入」「支出」など、左端にまとめて出す見出し */
  category?: string;
  title: string;
  /** 変動率（%）。変動率の列がない表では省く */
  rate?: number;
  values: CellValue[];
  isTotal?: boolean;
}

const STORAGE_KEY = 'life_plan_v1';

export const createId = () => crypto.randomUUID();

/** 項目は FP 技能検定の実技試験に出る表に合わせる。金額は計算の様子を見せるための仮の数字で、平均や目安ではない */
export function createSamplePlan(startYear: number): LifePlan {
  const [self, partner, child] = [createId(), createId(), createId()];
  const createEvent = (yearsLater: number, memberId: string, name: string, cost: number) => ({
    id: createId(),
    year: startYear + yearsLater,
    memberId,
    name,
    cost,
  });
  const createCashItem = (name: string, amount: number, rate: number, startYear = 0) => ({
    id: createId(),
    name,
    amount,
    rate,
    startYear,
    endYear: 0,
  });
  const createBalanceItem = (name: string, amount: number) => ({ id: createId(), name, amount });
  const createAsset = (name: string, amount: number, assetClass: Asset['assetClass'] = '') => ({
    ...createBalanceItem(name, amount),
    assetClass,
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
    incomes: [
      createCashItem('給与収入（本人）', 300, 1),
      createCashItem('給与収入（配偶者）', 250, 1),
    ],
    expenses: [
      createCashItem('基本生活費', 240, 1),
      createCashItem('住宅関連費', 120, 0),
      createCashItem('教育費', 30, 0, startYear + 5),
      createCashItem('保険料', 20, 0),
      createCashItem('その他支出', 30, 1),
    ],
    savings: 400,
    savingsRate: 1,
    assets: [
      createAsset('普通預金', 200, 'deposits'),
      createAsset('定期預金', 100, 'deposits'),
      createAsset('投資信託（外国株式）', 60, 'foreignStocks'),
      createAsset('上場株式', 40, 'domesticStocks'),
      createAsset('生命保険（解約返戻金相当額）', 30),
      createAsset('不動産', 0),
      createAsset('その他（動産など）', 70),
    ],
    debts: [createBalanceItem('住宅ローン', 0), createBalanceItem('自動車ローン', 60)],
    targets: {
      deposits: 50,
      domesticBonds: 10,
      domesticStocks: 10,
      foreignBonds: 10,
      foreignStocks: 10,
      others: 10,
    },
  };
}

export const createEmptyPlan = (span: number): LifePlan => ({
  span,
  members: [],
  events: [],
  incomes: [],
  expenses: [],
  savings: 0,
  savingsRate: 0,
  assets: [],
  debts: [],
  targets: {
    deposits: 0,
    domesticBonds: 0,
    domesticStocks: 0,
    foreignBonds: 0,
    foreignStocks: 0,
    others: 0,
  },
});

export function loadPlan(): Partial<LifePlan> | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function savePlan(plan: LifePlan) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // 保存できない設定のブラウザでも、開いている間は使えるようにする
  }
}

export function clearPlan() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 保存できない設定のブラウザでは、消すものもない
  }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const getTotalAmount = (items: BalanceItem[]) => sum(items.map(({ amount }) => amount));

/** 合計の行は、FP の試験と同じく、万円未満を四捨五入したあとの金額を足す */
const sumRows = (rows: { values: number[] }[], length: number) =>
  Array.from({ length }, (_, index) => sum(rows.map(({ values }) => values[index])));

/** 現在の価値 ×（1 + 変動率）の経過年数乗 */
const getFutureValue = (amount: number, rate: number, elapsedYears: number) =>
  Math.round(amount * (1 + rate / 100) ** elapsedYears);

const getEventCosts = (plan: LifePlan, years: number[]) =>
  years.map((year) => sum(plan.events.filter((event) => event.year === year).map((e) => e.cost)));

function getFamilyRows(plan: LifePlan, years: number[]): PlanRow[] {
  const getMemberName = (id: string) => plan.members.find((member) => member.id === id)?.name;
  return [
    ...plan.members.map(({ name, birthYear }) => ({
      category: '家族・年齢',
      title: name || '（名前なし）',
      // まだ生まれていない年は、空けておく
      values: years.map((year) => (year >= birthYear ? `${year - birthYear}歳` : '')),
    })),
    {
      title: 'ライフイベント',
      values: years.map((year) =>
        plan.events
          .filter((event) => event.year === year && event.name)
          .map(({ name, memberId }) => [getMemberName(memberId), name].filter(Boolean).join('：'))
          .join('\n'),
      ),
    },
  ];
}

export function getLifeEventRows(plan: LifePlan, years: number[]): PlanRow[] {
  return [
    ...getFamilyRows(plan, years),
    { title: '費用', values: getEventCosts(plan, years).map((cost) => cost || '') },
  ];
}

export function getCashFlowRows(plan: LifePlan, years: number[]): PlanRow[] {
  const toRow = (category: string) => (item: CashItem) => ({
    category,
    title: item.name || '（項目名なし）',
    rate: item.rate,
    values: years.map((year, index) => {
      const isActive = year >= item.startYear && (!item.endYear || year <= item.endYear);
      return isActive ? getFutureValue(item.amount, item.rate, index) : 0;
    }),
  });

  const incomeRows = plan.incomes.map(toRow('収入'));
  const expenseRows = plan.expenses.map(toRow('支出'));
  // 試験の表と同じく、「その他支出」の前に置く
  const otherIndex = plan.expenses.findIndex(({ name }) => name.startsWith('その他'));
  expenseRows.splice(otherIndex < 0 ? expenseRows.length : otherIndex, 0, {
    category: '支出',
    title: '一時的支出',
    rate: 0,
    values: getEventCosts(plan, years),
  });

  const totalIncomes = sumRows(incomeRows, years.length);
  const totalExpenses = sumRows(expenseRows, years.length);
  const balances = totalIncomes.map((income, index) => income - totalExpenses[index]);
  const savings = [plan.savings];
  balances.slice(1).forEach((balance, index) => {
    savings.push(Math.round(savings[index] * (1 + plan.savingsRate / 100)) + balance);
  });

  return [
    ...getFamilyRows(plan, years).map((row) => ({ ...row, rate: 0 })),
    ...incomeRows,
    { category: '収入', title: '収入合計', rate: 0, values: totalIncomes, isTotal: true },
    ...expenseRows,
    { category: '支出', title: '支出合計', rate: 0, values: totalExpenses, isTotal: true },
    { title: '年間収支', rate: 0, values: balances, isTotal: true },
    { title: '金融資産残高', rate: plan.savingsRate, values: savings, isTotal: true },
  ];
}

/** 左に資産、右に負債と純資産を並べる。1行は［資産の項目, 金額, 負債の項目, 金額］ */
export function getBalanceSheetRows({ assets, debts }: LifePlan): CellValue[][] {
  const totalAssets = getTotalAmount(assets);
  const totalDebts = getTotalAmount(debts);
  const left = assets.map(({ name, amount }) => [name || '（項目名なし）', amount]);
  const right = [
    ...debts.map(({ name, amount }) => [name || '（項目名なし）', amount]),
    ['負債合計', totalDebts],
    ['純資産', totalAssets - totalDebts],
  ];
  const length = Math.max(left.length, right.length);
  return [
    ...Array.from({ length }, (_, index) => [
      ...(left[index] ?? ['', '']),
      ...(right[index] ?? ['', '']),
    ]),
    ['資産合計', totalAssets, '負債・純資産合計', totalAssets],
  ];
}

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

/** 1行は［種類, 金額, 現在の割合, 目標の割合, 差（ポイント）］。最後の行は合計 */
export function getAllocation({ assets, targets }: LifePlan) {
  const classified = assets.filter(({ assetClass }) => assetClass);
  const total = getTotalAmount(classified);
  const targetTotal = roundToTenth(sum(assetClasses.map(({ key }) => targets[key])));

  const rows: CellValue[][] = assetClasses.map(({ key, label }) => {
    const amount = getTotalAmount(classified.filter(({ assetClass }) => assetClass === key));
    const target = targets[key];
    if (total === 0) return [label, amount, '－', `${target}%`, '－'];
    const share = roundToTenth((amount / total) * 100);
    return [label, amount, `${share}%`, `${target}%`, roundToTenth(share - target)];
  });
  rows.push(['合計', total, total === 0 ? '－' : '100%', `${targetTotal}%`, '']);
  return { rows, total, targetTotal };
}
