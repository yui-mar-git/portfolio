import lunarMonths from '@/data/lunar-months.json';

export interface CalendarInfo {
  /** 2026年12月26日 */
  longDate: string;
  month: number;
  day: number;
  weekday: string;
  zodiac: string;
  zodiacAnimal: string;
  kanshi: string;
  rokuyo: string;
  nijushisekki: string;
  shichijuniko: string;
}

// 日本標準時 (JST: UTC+9) での日時を取得する
function getJstDate(inputDate: Date = new Date()): Date {
  const utc = inputDate.getTime() + inputDate.getTimezoneOffset() * 60000;
  return new Date(utc + 9 * 3600000);
}

// 春分（太陽黄経 0度）から 15度ごとの二十四節気
const solarTerms = [
  '春分', '清明', '穀雨', '立夏', '小満', '芒種', '夏至', '小暑',
  '大暑', '立秋', '処暑', '白露', '秋分', '寒露', '霜降', '立冬',
  '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '啓蟄',
];

// 春分から 5度ごとの七十二候
const solarPentads = [
  '雀始巣', '桜始開', '雷乃発声', '玄鳥至', '鴻雁北', '虹始見',
  '葭始生', '霜止出苗', '牡丹華', '蛙始鳴', '蚯蚓出', '竹笋生',
  '蚕起食桑', '紅花栄', '麦秋至', '蟷螂生', '腐草為蛍', '梅子黄',
  '乃東枯', '菖蒲華', '半夏生', '温風至', '蓮始開', '鷹乃学習',
  '桐始結花', '土潤溽暑', '大雨時行', '涼風至', '寒蝉鳴', '蒙霧升降',
  '綿柎開', '天地始粛', '禾乃登', '草露白', '鶺鴒鳴', '玄鳥去',
  '雷乃収声', '蟄虫坏戸', '水始涸', '鴻雁来', '菊花開', '蟋蟀在戸',
  '霜始降', '霎時施', '楓蔦黄', '山茶始開', '地始凍', '金盞香',
  '虹蔵不見', '朔風払葉', '橘始黄', '閉塞成冬', '熊蟄穴', '鱖魚群',
  '乃東生', '麋角解', '雪下出麦', '芹乃栄', '水泉動', '雉始雊',
  '款冬華', '水沢腹堅', '鶏始乳', '東風解凍', '黄鶯睍睆', '魚上氷',
  '土脉潤起', '霞始靆', '草木萌動', '蟄虫啓戸', '桃始笑', '菜虫化蝶',
];

const rokuyoList = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];

// 太陽黄経の近似式（誤差は約0.01度）。節気は「その日のうちに迎えるか」で決まるため、日本時間の一日の終わりで求める
function getSolarLongitude(y: number, m: number, d: number): number {
  const endOfDayUtc = Date.UTC(y, m - 1, d, 15);
  const daysFromJ2000 = (endOfDayUtc - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const toRadian = Math.PI / 180;
  const meanAnomaly = (357.528 + 0.9856003 * daysFromJ2000) * toRadian;
  const longitude =
    280.46 +
    0.9856474 * daysFromJ2000 +
    1.915 * Math.sin(meanAnomaly) +
    0.02 * Math.sin(2 * meanAnomaly);
  return ((longitude % 360) + 360) % 360;
}

// 六曜は旧暦の月と日の合計で決まる。旧暦の表（2032年まで）の範囲外では、誤った値を出さないよう空にする
function getRokuyo(y: number, m: number, d: number): string {
  const today = Date.UTC(y, m - 1, d);
  const index = lunarMonths.findLastIndex((lunarMonth) => Date.parse(lunarMonth.start) <= today);
  if (index === -1 || index === lunarMonths.length - 1) return '';

  const { start, month } = lunarMonths[index];
  const lunarDay = (today - Date.parse(start)) / 86400000 + 1;
  return rokuyoList[(month + lunarDay) % 6];
}

export function getCalendarInfo(inputDate: Date = new Date()): CalendarInfo {
  const date = getJstDate(inputDate);
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const dayStr = days[date.getDay()];

  const longDate = `${y}年${String(m).padStart(2, '0')}月${String(d).padStart(2, '0')}日`;

  // 12星座 (Western Zodiac)
  const zodiacs = [
    { sign: '♑', end: [1, 19] },
    { sign: '♒', end: [2, 18] },
    { sign: '♓', end: [3, 20] },
    { sign: '♈', end: [4, 19] },
    { sign: '♉', end: [5, 20] },
    { sign: '♊', end: [6, 21] },
    { sign: '♋', end: [7, 22] },
    { sign: '♌', end: [8, 22] },
    { sign: '♍', end: [9, 22] },
    { sign: '♎', end: [10, 23] },
    { sign: '♏', end: [11, 22] },
    { sign: '♐', end: [12, 21] },
    { sign: '♑', end: [12, 31] },
  ];
  let zodiac = zodiacs[0].sign;
  for (const z of zodiacs) {
    if (m < z.end[0] || (m === z.end[0] && d <= z.end[1])) {
      zodiac = z.sign;
      break;
    }
  }

  // 十二支 (Chinese Zodiac based on Year)
  const animals = [
    '申 (さる)',
    '酉 (とり)',
    '戌 (いぬ)',
    '亥 (いのしし)',
    '子 (ね)',
    '丑 (うし)',
    '寅 (とら)',
    '卯 (うさぎ)',
    '辰 (たつ)',
    '巳 (へび)',
    '午 (うま)',
    '未',
  ];
  const zodiacAnimal = animals[y % 12];

  // 日干支 (Daily Kanshi)
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  // 1970年1月1日は辛巳（甲子を0番目として17番目）
  const daysFromEpoch = Date.UTC(y, m - 1, d) / 86400000;
  const kanshiIndex = (((daysFromEpoch + 17) % 60) + 60) % 60;
  const kanshi = `${stems[kanshiIndex % 10]}${branches[kanshiIndex % 12]}`;

  const rokuyo = getRokuyo(y, m, d);
  const solarLongitude = getSolarLongitude(y, m, d);
  const nijushisekki = solarTerms[Math.floor(solarLongitude / 15)];
  const shichijuniko = solarPentads[Math.floor(solarLongitude / 5)];

  return {
    longDate,
    month: m,
    day: d,
    weekday: dayStr,
    zodiac,
    zodiacAnimal,
    kanshi,
    rokuyo,
    nijushisekki,
    shichijuniko,
  };
}
