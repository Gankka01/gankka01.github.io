const projects = {
  '168240': 'Suwon World Cup Stadium (Big Bird)',
  '173722': 'Hyundai Department Store Pangyo',
};
const header = 'date_kst,time_kst,mod_id,project,subscribers,likes,status';

function koreaTime(now = new Date()) {
  // KST is UTC+09:00, independent of the runner's local timezone.
  const iso = new Date(now.getTime() + 9 * 3600000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

function nextDate(date) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

// Use actual observations only. The cache for rendering the site can be stale.
function recordDay(csv, date, observations) {
  const rows = csv.trimEnd().split(/\r?\n/);
  if (rows[0] !== header || rows.length < 2) throw Error('Missing history or unexpected columns');
  const lastDate = rows.at(-1).split(',')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDate) || lastDate > date) throw Error('Unexpected history date');
  const ids = Object.keys(observations);
  // A skipped workflow is distinct from an attempted but unsuccessful lookup.
  for (let day = nextDate(lastDate); day < date; day = nextDate(day)) {
    for (const id of ids) {
      if (rows.some(row => row.startsWith(lastDate + ',') && row.split(',')[2] === id)) {
        rows.push([day, '', id, projects[id] || observations[id].name || id, '', '', 'missed'].join(','));
      }
    }
  }
  for (const id of ids) {
    const { stats, time, name } = observations[id];
    const row = [date, time, id, projects[id] || name || id, stats?.subscribers, stats?.likes,
      stats ? 'ok' : 'failed'].join(',');
    const i = rows.findIndex(line => line.startsWith(date + ',') && line.split(',')[2] === id);
    if (i < 0) rows.push(row);
    else if (stats && !rows[i].endsWith(',ok')) rows[i] = row;
  }
  return rows.join('\n') + '\n';
}

// Never request a second reading for a mod that already succeeded today.
function pendingIds(csv, date, ids) {
  const rows = csv.trimEnd().split(/\r?\n/);
  if (rows.shift() !== header) throw Error('Unexpected history columns');
  const done = new Set();
  for (const row of rows) {
    const [day, , id, , subscribers, likes, status] = row.split(',');
    if (day === date && status === 'ok' && /^\d+$/.test(subscribers) && /^\d+$/.test(likes)) {
      done.add(id);
    }
  }
  return ids.filter(id => !done.has(id));
}

module.exports = { koreaTime, recordDay, pendingIds };
