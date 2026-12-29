// Run from the repository root. Only public, fully rendered Mod Info counts are used.
const fs = require('node:fs');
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
  const result = { ...previous };
  let succeeded = 0;
  for (const id of Object.keys(previous)) {
    if (!/^\d+$/.test(id)) throw Error('Invalid mod ID');
    try {
      const stats = await read(id);
      result[id] = stats;
      succeeded++;
      console.log('Mod', id, stats);
    } catch {
      console.warn('::warning::Kept the last verified counts for mod ' + id);
    }
  }
  if (!succeeded) throw Error('No verified counts, keeping the deployed site');
  return result;
}

async function main() {
  const previous = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const context = await browser.newContext({ locale: 'en-US' });
    await context.route('**/*', route => {
      const skip = ['font', 'image', 'media'].includes(route.request().resourceType());
      return skip ? route.abort() : route.continue();
    });
    const next = await update(previous, id => readMod(context, id));
    if (JSON.stringify(next) !== JSON.stringify(previous)) {
      fs.writeFileSync(filename, JSON.stringify(next, null, 2) + '\n');
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { parseStats, update };
