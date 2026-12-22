/* Zapis danych: w tej przeglądarce, a opcjonalnie także w prywatnym repozytorium GitHub. */
(() => {
const DATA = 'drzewo-data', QUEUE = 'drzewo-queue', CFG = 'drzewo-sync', FILE = 'data.json';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const config = () => read(CFG, null);
const local = () => Logic.normalize(read(DATA, {}));
const saveLocal = d => write(DATA, d);
const clone = o => JSON.parse(JSON.stringify(o));
const view = (data, today) => ({ ...data, derived: Logic.derive(data, today) });

const gh = (cfg, path, opt = {}) => fetch(`https://api.github.com/repos/${cfg.repo}${path}`, {
  ...opt, cache: 'no-store',
  headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${cfg.token}`, ...(opt.headers || {}) },
});
const toB64 = s => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b); };
const fromB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function pull(cfg) {
  const r = await gh(cfg, `/contents/${FILE}`);
  if (r.status === 404) return { data: null, sha: null };
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json();
  let content = j.content;
  if (!content && j.size) content = (await (await gh(cfg, `/git/blobs/${j.sha}`)).json()).content;
  return { data: Logic.normalize(JSON.parse(fromB64(content))), sha: j.sha };
}
async function push(cfg, data, sha) {
  const r = await gh(cfg, `/contents/${FILE}`, { method: 'PUT', body: JSON.stringify({ message: 'zapis postępów', content: toB64(JSON.stringify(data, null, 1)), ...(sha ? { sha } : {}) }) });
  if (r.status === 409 || r.status === 422) return false;   // ktoś zapisał w międzyczasie
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return true;
}

/* Dla widżetu na iPhonie: tylko odhaczenia Biblii, w osobnym publicznym repozytorium.
   Żadne inne dane tam nie trafiają. Błąd tutaj nie zatrzymuje zwykłej synchronizacji. */
const STATUS_REPO = 'drzewa-czytanie', STATUS_FILE = 'czytanie.json', SENT = 'drzewo-widget';
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const statusOf = data => {
  const family = Object.keys(data.bible.family || {}).filter(d => data.bible.family[d]).sort();
  const days = [...new Set([...Object.keys(data.days).filter(d => data.days[d].bible), ...family, ...Object.values(data.bible.chapters).filter(d => d.includes('-'))])].sort();
  return { chapters: sorted(data.bible.chapters), family: family.slice(-14), days: days.slice(-14) };
};
const widgetState = () => read(SENT, null);
async function publishStatus(cfg, data) {
  const repo = cfg.repo.split('/')[0] + '/' + STATUS_REPO, text = JSON.stringify(statusOf(data));
  const last = widgetState();
  if (last && last.ok && last.repo === repo && last.text === text) return;
  try {
    const at = { ...cfg, repo }, r = await gh(at, `/contents/${STATUS_FILE}`);
    if (!r.ok && r.status !== 404) throw new Error('GitHub ' + r.status);
    const old = r.ok ? await r.json() : null;
    if (!old || fromB64(old.content) !== text) {
      const put = await gh(at, `/contents/${STATUS_FILE}`, { method: 'PUT', body: JSON.stringify({ message: 'czytanie', content: toB64(text), ...(old ? { sha: old.sha } : {}) }) });
      if (!put.ok) throw new Error('GitHub ' + put.status);
    }
    write(SENT, { ok: true, repo, text });
  } catch (e) { write(SENT, { ok: false, repo, error: e.message }); }
}

/* Pobiera wersję z GitHuba, dokłada niewysłane akcje i odsyła. Jedna synchronizacja naraz. */
let chain = Promise.resolve();
function sync() {
  const run = chain.then(async () => {
    const cfg = config();
    if (!cfg) return;
    for (let attempt = 0; attempt < 4; attempt++) {
      const remote = await pull(cfg);
      const queue = read(QUEUE, []);
      const data = remote.data || local();
      if (remote.data) for (const op of queue) { try { Logic.apply(data, op.path, clone(op.body)); } catch (e) { /* akcja już nieaktualna */ } }
      if ((queue.length || !remote.data) && !(await push(cfg, data, remote.sha))) continue;
      const later = read(QUEUE, []).slice(queue.length);   // akcje dodane w trakcie wysyłania
      for (const op of later) { try { Logic.apply(data, op.path, clone(op.body)); } catch (e) {} }
      saveLocal(data);
      write(QUEUE, later);
      await publishStatus(cfg, data);
      return;
    }
    throw new Error('GitHub: konflikt zapisu, spróbuj ponownie');
  });
  chain = run.catch(() => {});
  return run;
}

/* Akcja użytkownika: najpierw lokalnie (błędy reguł lecą do strony), potem wysyłka. */
function act(path, body) {
  const data = local(), op = clone(body);
  Logic.apply(data, path, op);
  saveLocal(data);
  if (config()) write(QUEUE, read(QUEUE, []).concat({ path, body: op }));
  return data;
}

async function connect(repo, token) {
  repo = repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/+$/, '').replace(/\.git$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Repozytorium podaj jako login/nazwa');
  const cfg = { repo, token: token.trim() };
  const r = await gh(cfg, '');
  if (!r.ok) throw new Error('Brak dostępu do repozytorium (GitHub ' + r.status + ')');
  if (!(await r.json()).private) throw new Error('To repozytorium jest publiczne. Użyj prywatnego, żeby nikt nie widział danych.');
  write(CFG, cfg);
  write(QUEUE, []);   // przy łączeniu pierwszeństwo ma plik z GitHuba
  await sync();
}
function disconnect() { localStorage.removeItem(CFG); localStorage.removeItem(QUEUE); localStorage.removeItem(SENT); }

async function importData(raw) {
  if (!raw || typeof raw !== 'object' || !raw.days || !raw.forests) throw new Error('To nie jest plik data.json z Drzewa postępów');
  const data = Logic.normalize(raw), cfg = config();
  Logic.derive(data, new Date().toISOString().slice(0, 10));
  if (cfg) {
    await chain;
    if (!(await push(cfg, data, (await pull(cfg)).sha))) throw new Error('Konflikt zapisu, spróbuj ponownie');
    write(QUEUE, []);
  }
  saveLocal(data);
}

window.Store = { act, sync, view, local, config, connect, disconnect, importData, widgetState };
})();
