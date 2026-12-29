// Run from the repository root. Only public, fully rendered Mod Info counts are used.
const fs = require('node:fs');
const { koreaTime, recordDay } = require('./mod-history.cjs');
const historyFile = '_history/paradox_stats.csv';
const filename = '_data/paradox_stats.json';

function count(text) {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) throw Error('Incomplete count');
  const value = Number(text.replaceAll(',', ''));
  if (!Number.isSafeInteger(value)) throw Error('Invalid count');
  return value;
}

function parseStats(text, id) {
  const info = text.replace(/\s+/g, ' ').match(
    /\bMod info ID (\d+)\b.*?\bSubscribers (\S+) Likes (\S+) Size\b/i
  );
  if (!info || info[1] !== id) throw Error('Missing or mismatched Mod Info');
  return { subscribers: count(info[2]), likes: count(info[3]) };
}

async function readMod(context, id) {
  const page = await context.newPage();
  try {
    const url = 'https://mods.paradoxplaza.com/mods/' + id + '/Windows';
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (!response?.ok() || page.url() !== url) throw Error('Mod page unavailable');
    await page.getByText(/^subscribers$/i).first().waitFor({ timeout: 25000 });
    return parseStats(await page.locator('body').innerText(), id);
  } finally {
    await page.close();
  }
}

async function update(previous, read) {
  const next = { ...previous };
  const observations = {};
  for (const id of Object.keys(previous)) {
    if (!/^\d+$/.test(id)) throw Error('Invalid mod ID');
    let stats;
    try {
      stats = await read(id);
    } catch {
      stats = null;
    }
    if (stats) next[id] = stats;
    observations[id] = { stats, time: koreaTime().time };
  }
  return { next, observations };
}

async function collect(previous) {
  let browser;
  try {
    const { chromium } = require('playwright-core');
    browser = await chromium.launch({ channel: 'chrome' });
    const context = await browser.newContext({ locale: 'en-US' });
    await context.route('**/*', route => {
      const skip = ['font', 'image', 'media'].includes(route.request().resourceType());
      return skip ? route.abort() : route.continue();
    });
    return await update(previous, id => readMod(context, id));
  } catch {
    console.warn('::warning::Could not initialize the statistics browser');
    return update(previous, () => null);
  } finally {
    await browser?.close().catch(() => {});
  }
}

async function main() {
  const previous = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const daily = process.env.GITHUB_EVENT_NAME === 'schedule';
  const date = koreaTime().date;
  const history = daily && fs.readFileSync(historyFile, 'utf8');
  const { next, observations } = await collect(previous);
  for (const [id, { stats }] of Object.entries(observations)) {
    if (stats) console.log('Mod', id, stats);
    else console.warn('::warning::Kept the last verified counts for mod ' + id);
  }
  if (daily) {
    const csv = recordDay(history, date, observations);
    if (csv !== history) fs.writeFileSync(historyFile, csv);
  }
  if (!Object.values(observations).some(o => o.stats)) {
    throw Error('No verified counts, keeping the deployed site');
  }
  if (JSON.stringify(next) !== JSON.stringify(previous)) {
    fs.writeFileSync(filename, JSON.stringify(next, null, 2) + '\n');
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { parseStats, update };
