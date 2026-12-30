// Read the public Jekyll HTML without loading analytics, scripts or image galleries.
const origin = 'https://wonik.page';
const indexes = ['/projects/', '/ko/projects/'];

async function getPage(path) {
  const response = await fetch(origin + path, {
    redirect: 'error', signal: AbortSignal.timeout(15000), cache: 'no-store',
  });
  if (!response.ok) throw Error(path + ' returned HTTP ' + response.status);
  return response.text();
}

// Both project-cards.html and model-project.html emit quoted href attributes.
function links(html, path) {
  const anchors = html.matchAll(/<a\s[^>]*?\bhref\s*=\s*(["'])([^"']+)\1/gi);
  return Array.from(anchors, match => new URL(match[2], origin + path));
}

function displayed(html) {
  const paragraph = html.match(/<p\s[^>]*\bproject-mod-stats\b[^>]*>([\s\S]*?)<\/p>/i);
  if (!paragraph) return null;
  const counts = Array.from(paragraph[1].matchAll(/<strong>\s*([\d,]+)\s*<\/strong>/gi),
    match => Number(match[1].replaceAll(',', '')));
  return counts.length === 2 ? { subscribers: counts[0], likes: counts[1] } : null;
}

async function discover(read = getPage) {
  const mods = new Map();
  const pages = new Set();
  for (const prefix of indexes) {
    const destinations = links(await read(prefix), prefix).filter(url =>
      url.origin === origin && url.pathname.startsWith(prefix) && url.pathname !== prefix);
    if (!destinations.length) throw Error('No project links on ' + prefix);
    for (const url of destinations) pages.add(url.pathname);
  }
  for (const path of pages) {
    const html = await read(path);
    const ids = new Set();
    for (const url of links(html, path)) {
      if (url.origin !== 'https://mods.paradoxplaza.com') continue;
      const match = url.pathname.match(/^\/mods\/(\d+)(?:\/Windows)?\/?$/i);
      if (match) ids.add(match[1]);
      else if (url.pathname.startsWith('/mods/')) throw Error('Unexpected mod link on ' + path);
    }
    if (!ids.size) continue;
    if (ids.size > 1) throw Error('Ambiguous mod links on ' + path);
    const [id] = ids;
    // Keep the existing one-line, seven-column CSV format for newly published models.
    const title = html.match(/<h1\b[^>]*>([^<]+)<\/h1>/i)?.[1]
      .replace(/&amp;/g, '&').replace(/,/g, '，').replace(/\s+/g, ' ').trim();
    const name = title && !/^[=+@\-"]/.test(title) ? title : 'Mod ' + id;
    if (!mods.has(id)) mods.set(id, { name, pages: [] });
    mods.get(id).pages.push({ path, stats: displayed(html) });
  }
  if (!mods.size) throw Error('No published Paradox mods found');
  return mods;
}

function mismatches(mods, cache) {
  const stale = [];
  for (const [id, mod] of mods) {
    const expected = cache[id];
    if (!expected) continue;
    for (const { path, stats } of mod.pages) {
      if (stats?.subscribers !== expected.subscribers || stats?.likes !== expected.likes) {
        stale.push(path);
      }
    }
  }
  return stale;
}

async function verify() {
  const cache = JSON.parse(require('node:fs').readFileSync('_data/paradox_stats.json', 'utf8'));
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const mods = await discover();
      const stale = mismatches(mods, cache);
      if (stale.length) throw Error('Counts not yet visible at ' + stale.join(', '));
      for (const [id, mod] of mods) {
        if (cache[id]) console.log('Verified', id, cache[id], mod.pages.map(p => p.path));
      }
      return;
    } catch (error) {
      if (attempt === 5) throw error;
      console.warn(error.message);
      await new Promise(resolve => setTimeout(resolve, 15000));
    }
  }
}

if (require.main === module) verify().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { discover, mismatches };
