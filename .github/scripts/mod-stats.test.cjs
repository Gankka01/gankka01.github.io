const test = require('node:test');
const assert = require('node:assert/strict');
const { parseStats, update } = require('./mod-stats.cjs');

const { koreaTime, recordDay } = require('./mod-history.cjs');
const fs = require('node:fs');

const details = 'Mod Info\nID\n168240\nMod ver.\n1.0.3\nSuggested Game Ver.\n1.6.*\n';
const previous = { '168240': { subscribers: 744, likes: 12 }, '173722': { subscribers: 123, likes: 1 } };

test('read exact published counts, including thousands and zero', () => {
  const parse = line => parseStats(details + line + '\nSIZE 156.3 MB', '168240');
  assert.deepEqual(parse('SUBSCRIBERS\n744\nLIKES\n12'), previous['168240']);
  assert.deepEqual(parse('Subscribers 1,032 Likes 0'), { subscribers: 1032, likes: 0 });
  for (const text of ['Subscribers 1.2K Likes 5', 'Subscribers 44 Likes –', 'Likes 2', 'Subscribers 1,2 Likes 6']) {
    assert.throws(() => parse(text));
  }
  assert.throws(() => parseStats(details + 'Subscribers 1 Likes 2 Size', '173722'));
});

const seed = [
  'date_kst,time_kst,mod_id,project,subscribers,likes,status',
  '2026-12-29,15:00:31,168240,Suwon World Cup Stadium (Big Bird),744,12,ok',
  '2026-12-29,15:00:32,173722,Hyundai Department Store Pangyo,123,1,ok',
  '',
].join('\n');
const lines = csv => csv.trimEnd().split('\n').slice(1).map(line => line.split(','));

test('history retains the initial readings and has unique daily rows', () => {
  const csv = fs.readFileSync('_history/paradox_stats.csv', 'utf8');
  assert.ok(csv.startsWith(seed));
  const seen = new Set();
  for (const [date, time, id, project, subscribers, likes, status] of lines(csv)) {
    const key = date + '/' + id;
    assert.ok(!seen.has(key), 'Duplicate ' + key);
    seen.add(key);
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(id, /^\d+$/);
    assert.ok(project);
    assert.ok(['ok', 'failed', 'missed'].includes(status));
    if (status === 'missed') assert.equal(time, '');
    else assert.match(time, /^\d{2}:\d{2}:\d{2}$/);
    for (const count of [subscribers, likes]) {
      if (status === 'ok') assert.match(count, /^\d+$/);
      else assert.equal(count, '');
    }
  }
});

test('KST rolls over at 15:00 UTC and noon is at 03:00 UTC', () => {
  assert.deepEqual(koreaTime(new Date('2026-12-31T03:00:00Z')), { date: '2026-12-31', time: '12:00:00' });
  assert.deepEqual(koreaTime(new Date('2026-12-31T15:00:00Z')), { date: '2027-01-01', time: '00:00:00' });
});

test('unchanged counts generate daily rows without changing the display cache', async () => {
  const { next, observations } = await update(previous, id => previous[id]);
  assert.deepEqual(next, previous);
  const today = recordDay(seed, '2026-12-30', observations);
  assert.equal(lines(today).length, 4);
  assert.deepEqual(lines(today).slice(2).map(row => row.slice(4)), [['744','12','ok'], ['123','1','ok']]);
  assert.equal(recordDay(today, '2026-12-30', observations), today);
  assert.throws(() => recordDay(today, '2026-12-29', observations));
});

test('partial failure retains the displayed value but records a blank, and keeps real zeros', async () => {
  const zero = { subscribers: 0, likes: 0 };
  const { next, observations } = await update(previous, id => {
    if (id === '168240') throw Error('offline');
    return zero;
  });
  assert.deepEqual(next, { ...previous, '173722': zero });
  const today = recordDay(seed, '2026-12-30', observations);
  assert.deepEqual(lines(today).slice(2).map(row => row.slice(4)), [['','','failed'], ['0','0','ok']]);
  const retry = await update(previous, id => previous[id]);
  const repaired = recordDay(today, '2026-12-30', retry.observations);
  assert.deepEqual(lines(repaired).slice(2).map(row => row.slice(4)), [['744','12','ok'], ['0','0','ok']]);
});

test('skipped days and total outage remain distinct, including across year boundaries', async () => {
  const { next, observations } = await update(previous, () => { throw Error('offline'); });
  assert.deepEqual(next, previous);
  const rows = lines(recordDay(seed, '2027-01-01', observations));
  assert.deepEqual(rows.slice(2).map(row => row[0]), ['2026-12-30','2026-12-30','2026-12-31','2026-12-31','2027-01-01','2027-01-01']);
  assert.deepEqual(rows.slice(2).map(row => row[6]), ['missed','missed','missed','missed','failed','failed']);
  assert.ok(rows.slice(2).every(row => row[4] === '' && row[5] === ''));
  assert.throws(() => recordDay('', '2027-01-01', observations));
});
