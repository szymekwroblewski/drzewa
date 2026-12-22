/* Logika Drzewa postępów (odpowiednik server.py), działa w przeglądarce. */
(() => {
const BUILTIN = ['text', 'bible', 'btc', 'eth', 'sol', 'link', 'bnb'];
const COINS = ['btc', 'eth', 'sol', 'link', 'bnb'];
const ASSET_STEP = { btc: 0.01, eth: 0.01, sol: 1, link: 1, bnb: 0.01 };
const STAGES = [7, 30, 60, 120, 180, 365];
const CELL_ORDER = (() => {
  const key = (i, j) => (i - 9) ** 2 + (j - 9) ** 2 - 0.1 * (i - 9) * (j - 9);
  const cells = [];
  for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) cells.push([i, j]);
  cells.sort((a, b) => key(...a) - key(...b) || a[1] - b[1] || a[0] - b[0]);
  return cells.slice(0, 365).map(c => c.join(','));
})();
const SEASONS = ['summer', 'spring', 'autumn', 'winter'];
const BONUS_AT = { tree: 7, hut: 30 };
const CHAPTERS = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];

const fail = m => { throw new Error(m); };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const setDefault = (o, k, v) => has(o, k) ? o[k] : (o[k] = v);
const count = list => list.filter(Boolean).length;
function parseDay(s) {
  const t = String(s);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) fail('Zła data');
  const d = new Date(t + 'T00:00:00Z');
  if (isNaN(d) || d.toISOString().slice(0, 10) !== t) fail('Zła data');
  return t;
}
function num(v) { const x = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); if (v === null || !isFinite(x)) fail('Zła liczba'); return x; }
const forestIds = d => BUILTIN.concat(d.panels.map(p => p.id));
const entriesOf = (d, a) => a === 'btc' ? d.btc : d.assets[a].entries;
const stepOf = (d, a) => Number((a === 'btc' ? d.goals.btcStep : d.assets[a].step) || ASSET_STEP[a]);
const groupOf = id => COINS.includes(id) ? 'invest' : 'habit';
function stageOf(plots) {
  for (let i = 0; i < STAGES.length; i++)
    if (!CELL_ORDER.slice(0, STAGES[i]).every(k => has(plots, k))) return [i, false];
  return [STAGES.length - 1, true];
}
function remap(plots) {
  const ij = k => k.split(',').map(Number);
  const out = {};
  Object.entries(plots).sort(([a], [b]) => ij(a)[1] - ij(b)[1] || ij(a)[0] - ij(b)[0]).forEach(([, v], n) => { out[CELL_ORDER[n]] = v; });
  return out;
}

function normalize(data) {
  setDefault(data, 'start', localToday());
  setDefault(data, 'days', {}); setDefault(data, 'btc', []);
  const assets = setDefault(data, 'assets', {});
  for (const a of COINS.slice(1)) {
    const x = setDefault(assets, a, {});
    setDefault(x, 'entries', []); setDefault(x, 'step', ASSET_STEP[a]); setDefault(x, 'apy', null);
  }
  if (assets.eth.step === 0.1 && !assets.eth.stepV2) { assets.eth.step = 0.01; assets.eth.stepV2 = true; }
  setDefault(setDefault(data, 'bible', {}), 'chapters', {});
  setDefault(data, 'panels', []); setDefault(data, 'hidden', []); setDefault(data, 'customDays', {});
  const goals = setDefault(data, 'goals', {});
  if (goals.btcStep !== 0.01 && !goals.btcStepV2) { goals.btcStep = 0.01; goals.btcStepV2 = true; }
  setDefault(goals, 'btcStep', 0.01);
  const forests = setDefault(data, 'forests', {});
  for (const f of forestIds(data)) {
    const fo = setDefault(forests, f, {});
    const plots = setDefault(fo, 'plots', {});
    const legacy = Object.values(plots).some(v => !has(v, COINS.includes(f) ? 'coin' : 'lvl'));
    if (has(fo, 'painted') || legacy) { delete fo.painted; fo.plots = {}; fo.spent = fo.islandSpent = 0; }
    setDefault(fo, 'spent', 0); setDefault(fo, 'islandSpent', 0); setDefault(fo, 'season', 'summer'); setDefault(fo, 'archive', []);
    if (!COINS.includes(f) && fo.layout !== 2) {
      fo.plots = remap(fo.plots);
      for (const a of fo.archive) a.plots = remap(a.plots);
      fo.layout = 2;
    }
  }
  const names = setDefault(data, 'names', {}), ids = forestIds(data);
  for (const k of Object.keys(names)) if (!ids.includes(k)) delete names[k];
  const order = (data.order || []).filter(i => ids.includes(i));
  data.order = order.concat(ids.filter(i => !order.includes(i)));
  delete data.derived;
  return data;
}

function localToday() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const reqToday = s => { try { return s ? parseDay(s) : localToday(); } catch (e) { return localToday(); } };
function bibleDays(data) {
  const days = new Set(Object.keys(data.days).filter(k => data.days[k].bible));
  for (const [d, on] of Object.entries(data.bible.family || {})) if (on) days.add(d);
  for (const d of Object.values(data.bible.chapters)) if (d.includes('-')) days.add(d);   // '0' = przeczytane wcześniej, bez dnia
  return days;
}

function derive(data, today) {
  const coinSeeds = a => { const e = entriesOf(data, a); return Math.floor((e.length ? e[e.length - 1].total : 0) / stepOf(data, a) + 1e-9); };
  const earned = { text: count(Object.values(data.days).map(v => v.text)), bible: bibleDays(data).size };
  for (const a of COINS) earned[a] = coinSeeds(a);
  for (const p of data.panels) {
    if (p.type === 'elapsed') {
      const n = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(p.start + 'T00:00:00Z')) / 864e5);
      earned[p.id] = isFinite(n) ? Math.max(0, n) : 0;
    } else earned[p.id] = count(Object.values(data.customDays[p.id] || {}));
  }
  const out = { earned, spent: {}, seeds: {}, islandSpent: {}, bonus: {}, cells: {}, stage: {}, houses: {} };
  for (const f of Object.keys(earned)) {
    const fo = data.forests[f];
    out.spent[f] = fo.spent;
    out.seeds[f] = Math.max(0, earned[f] - fo.spent);
    out.islandSpent[f] = fo.islandSpent;
    const placed = Object.values(fo.plots).map(p => p.obj);
    out.bonus[f] = {};
    for (const [k, at] of Object.entries(BONUS_AT))
      out.bonus[f][k] = { at, left: Math.floor(fo.islandSpent / at) - placed.filter(o => o === k).length };
    out.houses[f] = COINS.includes(f) ? 0 : Math.floor(earned[f] / 365);
    if (!COINS.includes(f)) {
      const [idx, complete] = stageOf(fo.plots);
      out.cells[f] = CELL_ORDER.slice(0, STAGES[idx]);
      out.stage[f] = { idx, size: STAGES[idx], complete, next: idx + 1 < STAGES.length ? STAGES[idx + 1] : null };
    }
  }
  out.bibleDays = [...bibleDays(data)].sort();
  return out;
}

/* Wykonuje jedną akcję na danych. Do body dopisuje to, co potrzebne, by bezpiecznie powtórzyć ją na innej kopii. */
function apply(data, path, body) {
  const today = reqToday(body.today);
  const coin = a => { if (!COINS.includes(a)) fail('Zły składnik'); return a; };
  const panelId = id => { if (!forestIds(data).includes(id)) fail('Nie ma takiego panelu'); return id; };
  const cleanName = () => String(body.name ?? '').trim().slice(0, 40) || fail('Podaj nazwę panelu');
  const flip = (obj, key) => { obj[key] = body.value = typeof body.value === 'boolean' ? body.value : !obj[key]; };
  switch (path) {
    case '/api/toggle': {
      if (body.habit !== 'text' && body.habit !== 'bible') fail('bad toggle');
      parseDay(body.date);
      flip(setDefault(data.days, body.date, { text: false, bible: false }), body.habit);
      break;
    }
    case '/api/btc': {
      const a = coin(body.asset ?? 'btc'), total = num(body.total);
      if (!(total >= 0 && total < 1e9)) fail('bad total');
      const e = entriesOf(data, a), prev = e.length ? e[e.length - 1].total : null;
      if (prev === null || Math.abs(prev - total) > 1e-10)
        e.push({ date: new Date().toISOString().slice(0, 19) + 'Z', total, delta: prev === null ? 0 : Math.round((total - prev) * 1e10) / 1e10 });
      break;
    }
    case '/api/asset/step': {
      const a = coin(body.asset), st = Math.max(1e-8, num(body.step));
      if (a === 'btc') data.goals.btcStep = st; else data.assets[a].step = st;
      break;
    }
    case '/api/asset/apy': {
      const a = coin(body.asset);
      if (a === 'btc') fail('Zły składnik');
      data.assets[a].apy = body.apy === null || body.apy === undefined || body.apy === '' ? null : Math.max(0, Math.min(10000, num(body.apy)));
      break;
    }
    case '/api/goals':
      if (has(body, 'btcStep')) data.goals.btcStep = Math.max(1e-8, num(body.btcStep));
      break;
    case '/api/chapter': {
      const book = num(body.book);
      parseDay(body.date);
      if (!(Number.isInteger(book) && book >= 0 && book < 66)) fail('bad chapter');
      for (const c of body.chapters) {
        if (!(Number.isInteger(c) && c >= 1 && c <= CHAPTERS[book])) fail('bad chapter number');
        if (body.read) setDefault(data.bible.chapters, `${book}:${c}`, body.date);
        else delete data.bible.chapters[`${book}:${c}`];
      }
      break;
    }
    case '/api/family':
      parseDay(body.date);
      flip(setDefault(data.bible, 'family', {}), body.date);
      break;
    case '/api/before': {
      for (const key of body.keys) {
        const [b, c] = String(key).split(':').map(Number);
        if (!(Number.isInteger(b) && b >= 0 && b < 66 && Number.isInteger(c) && c >= 1 && c <= CHAPTERS[b])) fail('bad chapter');
        setDefault(data.bible.chapters, `${b}:${c}`, '0');
      }
      break;
    }
    case '/api/plant': {
      const f = body.forest, i = num(body.i), j = num(body.j), size = COINS.includes(f) ? 10 : 20;
      if (!forestIds(data).includes(f) || !(i >= 0 && i < size && j >= 0 && j < size)) fail('Tego pola nie ma na wyspie');
      const d = derive(data, today), fo = data.forests[f], key = `${i},${j}`, kind = body.kind;
      const tile = fo.plots[key];
      const spend = () => { fo.spent++; fo.islandSpent++; };
      if (COINS.includes(f)) {
        if (kind !== 'coin') fail('Nieznany element');
        if (tile) fail('To pole jest już zaznaczone');
        if (d.seeds[f] < 1) fail('Brak nasion');
        fo.plots[key] = { coin: true }; spend();
      } else if (kind === 'ground') {
        if (!d.cells[f].includes(key)) fail('To pole jeszcze nie należy do wyspy');
        if (tile && tile.lvl >= 4) fail('To pole jest już w najlepszym stanie');
        if (d.seeds[f] < 1) fail('Brak nasion');
        if (tile) tile.lvl++; else fo.plots[key] = { lvl: 1, obj: null };
        spend();
      } else if (has(BONUS_AT, kind)) {
        if (!tile) fail('Najpierw uprawiaj to pole');
        if (tile.obj) fail('To pole jest już zajęte');
        if (d.bonus[f][kind].left < 1) fail(`Brak bonusu (za każde ${BONUS_AT[kind]} nasion wydanych na wyspie)`);
        tile.obj = kind;
      } else fail('Nieznany element');
      break;
    }
    case '/api/harvest': {
      const tile = forestIds(data).includes(body.forest) && data.forests[body.forest].plots[`${num(body.i)},${num(body.j)}`];
      if (!tile || !tile.obj) fail('Na tym polu nie ma bonusu');
      tile.obj = null;
      break;
    }
    case '/api/season':
      if (!forestIds(data).includes(body.forest) || !SEASONS.includes(body.season)) fail('Zła pora roku');
      data.forests[body.forest].season = body.season;
      break;
    case '/api/island/new': {
      const fo = data.forests[panelId(body.forest)];
      if (!Object.keys(fo.plots).length) fail('Ta wyspa jest jeszcze pusta');
      fo.archive.push({ date: today, season: fo.season, spent: fo.islandSpent, plots: fo.plots });
      fo.archive = fo.archive.slice(-60);
      fo.plots = {}; fo.islandSpent = 0;
      break;
    }
    case '/api/panel/add': {
      if (body.type !== 'elapsed' && body.type !== 'habit') fail('Zły typ panelu');
      const name = cleanName();
      if (data.panels.length >= 12) fail('Maksymalnie 12 własnych paneli');
      body.id = body.id || 'p' + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
      const panel = { id: body.id, type: body.type, name, created: today };
      if (body.type === 'elapsed') panel.start = parseDay(body.start);
      data.panels.push(panel);
      data.order.push(panel.id);
      data.forests[panel.id] = { plots: {} };
      normalize(data);
      break;
    }
    case '/api/panel/remove': {
      const id = body.id;
      if (BUILTIN.includes(id)) { if (!data.hidden.includes(id)) data.hidden.push(id); break; }
      if (!data.panels.some(p => p.id === id)) fail('Nie ma takiego panelu');
      data.panels = data.panels.filter(p => p.id !== id);
      delete data.forests[id]; delete data.customDays[id]; delete data.names[id];
      data.order = data.order.filter(o => o !== id);
      break;
    }
    case '/api/panel/rename': {
      const id = panelId(body.id), name = cleanName();
      if (BUILTIN.includes(id)) data.names[id] = name; else data.panels.find(p => p.id === id).name = name;
      break;
    }
    case '/api/panel/move': {
      const id = body.id, shown = data.order.filter(o => !data.hidden.includes(o) && groupOf(o) === groupOf(id));
      if (!shown.includes(id)) fail('Nie ma takiego panelu');
      const k = shown.indexOf(id) + (Number(body.dir) > 0 ? 1 : -1);
      if (k >= 0 && k < shown.length) {
        const o = data.order, x = o.indexOf(id), y = o.indexOf(shown[k]);
        [o[x], o[y]] = [o[y], o[x]];
      }
      break;
    }
    case '/api/panel/restore':
      data.hidden = data.hidden.filter(h => h !== body.id);
      break;
    case '/api/customday': {
      parseDay(body.date);
      if (!data.panels.some(p => p.id === body.id && p.type === 'habit')) fail('Nie ma takiego panelu');
      flip(setDefault(data.customDays, body.id, {}), body.date);
      break;
    }
    default: fail('Nie ma');
  }
}

window.Logic = { normalize, derive, apply };
})();
