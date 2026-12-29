// 2つの URL（例：本番とローカル）でゲームページの共通ボタンを順に押し、各操作後の画面状態を比べる。
// 使い方：node compare-ui.mjs <変更前の URL> <変更後の URL> [ゲーム名...] [--reset]
//   --reset を付けると、データ削除の「はい」で消える localStorage のキーも比べる
// 必要なもの：同じフォルダに puppeteer-core、Chrome（CHROME_PATH で場所を変えられる）
import puppeteer from 'puppeteer-core';

const ALL_GAMES = [
  'minigame',
  'retro-shooting',
  'run-action',
  'roguelike',
  'tower-defense',
  'bullet-heaven',
];
const CHROME_PATH =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const STEPS = [
  'btn-open-achievements',
  'TAB2',
  'btn-achieve-detail-close',
  'btn-close-achievements',
  'btn-open-achievements',
  'btn-back-achievements',
  'btn-reset-data',
  'btn-cancel-reset',
  'credits-btn',
  'close-credits-btn-x',
  'close-credits-btn',
  'howto-btn-in-config',
  'retire-btn',
  'close-retire-btn',
];

const RESET_SEED = {
  minigame_highscore: '1',
  runaction_save_v2: '1',
  runaction_highscore: '1',
  roguelike_stats: '1',
  rl_probe: '1',
  unrelated_key: '1',
};

const args = process.argv.slice(2);
const withReset = args.includes('--reset');
const [beforeUrl, afterUrl, ...rest] = args.filter((a) => a !== '--reset');
if (!beforeUrl || !afterUrl) {
  console.error(
    '使い方: node compare-ui.mjs <変更前の URL> <変更後の URL> [ゲーム名...] [--reset]',
  );
  process.exit(1);
}
const games = rest.length > 0 ? rest : ALL_GAMES;

function snapshotInPage(id) {
  const el =
    id === 'TAB2'
      ? document.querySelectorAll('[id$="achieve-tab-bar"] .achieve-tab')[1]
      : document.getElementById(id);
  if (!el) return null;
  el.click();
  const display = (i) => document.getElementById(i)?.style.display || '-';
  const active = (i) => {
    const e = document.getElementById(i);
    if (!e) return 'x';
    return e.classList.contains('active') ? 'on' : 'off';
  };
  const tab = document.querySelector('[id$="achieve-tab-bar"] .achieve-tab.active');
  return [
    `ach=${display('achievements-screen')}`,
    `reset=${display('data-reset-modal')}`,
    `tab=${tab ? tab.dataset.tab : 'x'}`,
    `cards=${document.querySelectorAll('#achievements-card-grid .achieve-card').length}`,
    `cfg=${active('config-modal')}`,
    `cred=${active('credits-modal')}`,
    `howto=${active('howto-modal')}`,
    `retire=${active('retire-modal')}`,
    `overlay=${active('modal-overlay')}`,
  ].join(' ');
}

async function collect(browser, base, game) {
  const lines = [];
  const page = await browser.newPage();
  page.on('pageerror', (e) => lines.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && lines.push(`console error: ${m.text()}`));
  await page.goto(`${base.replace(/\/$/, '')}/portfolio/${game}/`, {
    waitUntil: 'networkidle2',
    timeout: 60000,
  });
  await new Promise((r) => setTimeout(r, 1500));
  for (const id of STEPS) {
    const state = await page.evaluate(snapshotInPage, id);
    if (state !== null) lines.push(`${id.padEnd(26)} ${state}`);
  }
  if (withReset && (await page.$('#btn-confirm-reset'))) {
    await page.evaluate((seed) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }, RESET_SEED);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle2' }),
      page.evaluate(() => document.getElementById('btn-confirm-reset').click()),
    ]);
    const left = await page.evaluate(() => Object.keys(localStorage).sort());
    const removed = Object.keys(RESET_SEED).filter((k) => !left.includes(k));
    lines.push(`reset removed: ${removed.join(',') || '-'}`);
  }
  await page.close();
  return lines;
}

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--mute-audio'],
});

let differences = 0;
for (const game of games) {
  const before = await collect(browser, beforeUrl, game);
  const after = await collect(browser, afterUrl, game);
  const length = Math.max(before.length, after.length);
  const diffs = [];
  for (let i = 0; i < length; i++) {
    if (before[i] !== after[i])
      diffs.push(`  - ${before[i] ?? '(なし)'}\n  + ${after[i] ?? '(なし)'}`);
  }
  const errors = after.filter((l) => l.startsWith('pageerror') || l.startsWith('console error'));
  console.log(`## ${game}: ${diffs.length === 0 ? '一致' : `差分 ${diffs.length} 件`}`);
  if (diffs.length > 0) console.log(diffs.join('\n'));
  if (errors.length > 0) console.log(`  変更後のエラー:\n  ${errors.join('\n  ')}`);
  differences += diffs.length;
}
await browser.close();
process.exit(differences === 0 ? 0 : 1);
