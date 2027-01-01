// Run from the repository root. Only public, fully rendered Mod Info counts are used.
const fs = require('node:fs');
const { koreaTime, recordDay, pendingIds } = require('./mod-history.cjs');
const { discover, mismatches } = require('./mod-pages.cjs');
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

async function update(previous, read, ids = Object.keys(previous)) {
  const next = { ...previous };
  const observations = {};
  for (const id of ids) {
    if (!/^\d+$/.test(id)) throw Error('Invalid mod ID');
    let stats;
    try {
      stats = await read(id);
    } catch (error) {
      console.warn('Mod', id, 'lookup failed:', error.message);
      stats = null;
    }
    if (stats) next[id] = stats;
    observations[id] = { stats, time: koreaTime().time };
  }
  return { next, observations };
}

async function collect(previous, ids) {
  if (!ids.length) return { next: previous, observations: {} };
  let browser;
  try {
    const { chromium } = require('playwright-core');
    browser = await chromium.launch({ channel: 'chrome' });
    const context = await browser.newContext({ locale: 'en-US' });
    await context.route('**/*', route => {
      const skip = ['font', 'image', 'media'].includes(route.request().resourceType());
      return skip ? route.abort() : route.continue();
    });
    return await update(previous, id => readMod(context, id), ids);
  } catch (error) {
    console.warn(error.message);
    console.warn('::warning::Could not initialize the statistics browser');
    return update(previous, () => null, ids);
  } finally {
    await browser?.close().catch(() => {});
  }
}

async function main() {
  const previous = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const backup = process.env.GITHUB_EVENT_NAME === 'schedule';
  const daily = backup || process.env.MOD_DAILY === 'true';
  const { date, time } = koreaTime();
  const earliestTime = backup ? '12:00:00' : '11:12:00';
  if (daily && (time < earliestTime || (!backup &&
      fs.readFileSync('.github/mod-stats-request.txt', 'utf8').trim() !== date))) {
    console.log('Ignoring early or expired daily request for', date);
    return;
  }
  const history = daily && fs.readFileSync(historyFile, 'utf8');
  const mods = await discover();
  const ids = Array.from(mods.keys());
  const pending = daily ? pendingIds(history, date, ids) : ids;
  for (const [id, mod] of mods) console.log('Published mod', id, mod.pages.map(p => p.path));
  console.log('KST', date, time, 'pending IDs:', pending);
  const { next, observations } = await collect(previous, pending);
  if (daily && date !== koreaTime().date) throw Error('KST date changed during collection');
  for (const [id, { stats }] of Object.entries(observations)) {
    observations[id].name = mods.get(id).name;
    if (stats) console.log('Mod', id, stats);
    else console.warn('::warning::Kept the last verified counts for mod ' + id);
  }
  if (daily && pending.length) {
    const csv = recordDay(history, date, observations);
    if (csv !== history) fs.writeFileSync(historyFile, csv);
  }
  if (pending.length && !Object.values(observations).some(o => o.stats)) {
    throw Error('No verified counts, keeping the deployed site');
  }
  const stale = mismatches(mods, next);
  if (stale.length && process.env.GITHUB_OUTPUT) {
    console.log('Pages to update:', stale);
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'republish=true\n');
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
