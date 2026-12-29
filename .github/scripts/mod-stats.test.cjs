const test = require('node:test');
const assert = require('node:assert/strict');
const { parseStats, update } = require('./mod-stats.cjs');

const details = 'Mod Info\nID\n168240\nMod ver.\n1.0.3\nSuggested Game Ver.\n1.6.*\n';
const previous = { '168240': { subscribers: 744, likes: 12 }, '173722': { subscribers: 120, likes: 1 } };

test('read exact published counts, including thousands and zero', () => {
  const parse = line => parseStats(details + line + '\nSIZE 156.3 MB', '168240');
  assert.deepEqual(parse('SUBSCRIBERS\n744\nLIKES\n12'), previous['168240']);
  assert.deepEqual(parse('Subscribers 1,032 Likes 0'), { subscribers: 1032, likes: 0 });
  for (const text of ['Subscribers 1.2K Likes 5', 'Subscribers 44 Likes –', 'Likes 2', 'Subscribers 1,2 Likes 6']) {
    assert.throws(() => parse(text));
  }
  assert.throws(() => parseStats(details + 'Subscribers 1 Likes 2 Size', '173722'));
});

test('a missing page preserves just that mod, total outage stops writes', async () => {
  const changed = { subscribers: 121, likes: 3 };
  const next = await update(previous, async id => {
    if (id === '168240') throw Error('timeout');
    return changed;
  });
  assert.deepEqual(next, { ...previous, '173722': changed });
  assert.deepEqual(await update(previous, id => previous[id]), previous);
  await assert.rejects(update(previous, () => { throw Error('offline'); }));
});
