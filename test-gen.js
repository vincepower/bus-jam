// Checks the boards the game deals, and how it behaves around them. How to run it: see "Testing" in CLAUDE.md.
// The game's own script runs here against a stand-in page, with timers that only fire when drained.
const BOARDS = 200, PLAYS = 20, STREAKS = [0, 3, 7];

// every random choice comes from one seed, so a failing run can be repeated: jsc test-gen.js -- SEED
const SEED = Number((typeof arguments == 'object' && arguments[0]) || Date.now() % 1e9);
let rnd = SEED;
Math.random = () => { // mulberry32
  let t = rnd = rnd + 0x6D2B79F5 | 0;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
print('seed ' + SEED);

const src = readFile('bus-jam.html').match(/<script>([\s\S]*)<\/script>/)[1];
let timers = [], timerId = 0, heard = {};
const drain = () => { while (timers.length) timers.shift().f() };
const element = () => new Proxy({ style: {}, dataset: {}, hidden: true, classList: { add() {}, remove() {}, toggle() {} } }, {
  get: (t, k) => k in t ? t[k] : k == 'getBoundingClientRect' ? () => ({ top: 0, bottom: 0 })
    : k == 'querySelectorAll' ? () => [] : typeof k == 'string' && /^(append|remove|set|focus)/.test(k) ? () => {} : 0,
  set: (t, k, v) => (t[k] = v, true),
});
let byId = {};
const page = { getElementById: id => byId[id] ??= element(), createElement: element, querySelectorAll: () => [] };
// a fresh copy of the game, as if the page had just been opened
function boot(ls) {
  byId = {};
  timers = [];
  return new Function('document', 'window', 'location', 'localStorage', 'innerHeight', 'addEventListener', 'getComputedStyle', 'setTimeout', 'clearTimeout',
    src + `;return { MODES, cells, path, key, tap, doShuffle, flush, adopt, setMode, begin, exits, drive, solve, blockers,
      deal(m, streak) { hideDlg(); setMode(m); level = streak; newLevel(); return start },
      put(o) { ({ buses, queue, bays, used } = { buses, queue, bays, used, ...o }); render() },
      N: () => N, F: () => FRONT(), state: () => ({ buses, queue, level, bays, used, mode, start }) }`)(
    page, {}, { pathname: '/' }, ls, 800, (name, f) => { heard[name] = f },
    () => ({ paddingBottom: 0, paddingLeft: 0, paddingRight: 0 }),
    f => (timers.push({ id: ++timerId, f }), timerId), id => { timers = timers.filter(t => t.id != id) });
}
const storage = () => { const data = {}; return { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v } } };
const ls = storage(), game = boot(ls);
const copy = x => JSON.parse(JSON.stringify(x));

// a player who picks any free bus whose color is in the front row, or any free bus if there is none
function play(g, bl) {
  let s = game.begin(g);
  while (s.queue.length) {
    if (!s.bays.includes(null)) return 0;
    const free = game.exits(bl, s), front = s.queue.slice(0, game.F()).map(x => x % 10), good = free.filter(i => front.includes(g.bs[i].c));
    const pick = good.length ? good : free;
    s = game.drive(g, s, pick[Math.random() * pick.length | 0]);
  }
  return 1;
}

// taps the solver's winning order into the real game, to prove its copy of the boarding rules matches tick()
function replayWins(g, order) {
  const streak = game.state().level, id = b => `${b.x},${b.y}`;
  for (const i of order) {
    game.tap(game.state().buses.findIndex(b => id(b) == id(g.bs[i])), element());
    drain();
  }
  return !game.state().queue.length && game.state().level == streak + 1;
}

const unbalanced = (bs, q) => {
  const seats = {};
  bs.forEach(b => seats[b.c] = (seats[b.c] || 0) + b.len * 2);
  q.forEach(x => seats[x % 10] = (seats[x % 10] || 0) - 1);
  return Object.values(seats).some(n => n);
};

// what is wrong with a dealt board, if anything
function faults(g, bl, m, streak) {
  const out = [], all = g.bs.flatMap(b => game.cells(b)), N = game.N();
  if (g.bs.length != game.MODES[m].count(streak)) out.push('wrong number of vehicles');
  if (all.some(([x, y]) => x < 0 || y < 0 || x >= N || y >= N)) out.push('vehicle outside the lot');
  if (new Set(all.map(game.key)).size != all.length) out.push('vehicles overlap');
  if (unbalanced(g.bs, g.q)) out.push('seats and passengers differ');
  const gone = {};
  for (let moved = true; moved;) { moved = false; g.bs.forEach((_, i) => { if (!gone[i] && bl[i].every(j => gone[j])) gone[i] = moved = true }) }
  if (Object.keys(gone).length != g.bs.length) out.push('lot cannot be cleared');
  return out;
}

let failed = 0;
const check = (ok, text) => { print((ok ? 'ok    ' : 'FAIL  ') + text); if (!ok) failed++ };
const rate = {};
for (const m of Object.keys(game.MODES)) for (const streak of STREAKS) {
  const wrong = {};
  let sound = 0, won = 0, wins = 0, mismatched = 0;
  for (let n = 0; n < BOARDS; n++) {
    const g = copy(game.deal(m, streak)), bl = game.blockers(g.bs), bad = faults(g, bl, m, streak);
    bad.forEach(f => wrong[f] = (wrong[f] || 0) + 1);
    if (bad.length) continue;
    sound++;
    for (let p = 0; p < PLAYS; p++) wins += play(g, bl);
    const order = game.solve(g);
    if (order) { won++; if (!replayWins(g, order)) mismatched++ }
  }
  const name = `${game.MODES[m].name}, streak ${streak}: `, list = Object.entries(wrong).map(([f, n]) => `${f} (${n})`).join(', ');
  rate[m + streak] = wins / (sound * PLAYS || 1);
  check(!list, name + (list || `${BOARDS} boards dealt correctly`));
  check(won == BOARDS, name + `${won} of ${BOARDS} can be won`);
  check(!mismatched, name + (mismatched ? `${mismatched} winning orders fail in the real game: update settle() to match tick()` : 'winning orders work in the real game'));
}
for (const s of STREAKS) {
  const pc = m => (rate[m + s] * 100).toFixed(0) + '%';
  check(rate['h' + s] < rate['m' + s], `streak ${s}: Hard is harder than Medium (color matching wins Easy ${pc('e')}, Medium ${pc('m')}, Hard ${pc('h')})`);
}

// Shuffle keeps seats matched to passengers, and works once
for (const m of Object.keys(game.MODES)) {
  let shuffled = 0, wrong = 0, twice = 0;
  for (let n = 0; n < 50; n++) {
    game.deal(m, 2);
    if (!game.doShuffle()) continue;
    shuffled++;
    if (unbalanced(game.state().buses, game.state().queue)) wrong++;
    if (game.doShuffle()) twice++;
  }
  check(shuffled && !wrong && !twice, `${game.MODES[m].name}: shuffle works once and keeps seats matched to passengers`);
}

// --- small boards set by hand, for the rest of the rules
const bus = (x, y, len, d, c) => ({ x, y, len, d, c }), parked = (c, n, k) => ({ c, n, k });
const dialog = () => byId.dlg?.hidden === false ? byId.dt.textContent : null;
const fresh = (m = 'e', streak = 5) => { const s = storage(), g = boot(s); g.deal(m, streak); timers = []; return [g, s] };
{
  const [g] = fresh();
  g.put({ buses: [bus(0, 0, 1, 1, 0), bus(3, 0, 1, 1, 1)], queue: [0, 0, 1, 1] });
  g.tap(0, element());
  check(g.state().buses.length == 2 && !g.state().bays.some(b => b), 'a blocked bus stays in the lot');
  g.put({ bays: [0, 0, 0, 0].map(() => parked(2, 0, 2)) });
  g.tap(1, element());
  check(g.state().buses.length == 2, 'no bus moves while the bays are full');

  g.put({ buses: [bus(0, 0, 1, 0, 0), bus(1, 0, 1, 0, 0)] });
  check(!g.doShuffle() && !g.state().used, 'shuffle is not used up when nothing can be swapped');
  g.put({ buses: [bus(0, 0, 1, 0, 0), bus(1, 0, 1, 0, 1)] });
  const real = Math.random;
  Math.random = () => 0.99; // every random swap comes up identical
  const ok = g.doShuffle();
  Math.random = real;
  check(ok && g.state().buses.map(b => b.c).join() == '1,0', 'shuffle rotates colors when random swaps change nothing');
}
// a tap counts on release, and sliding off the bus first cancels it
{
  const [g] = fresh(), e = element(), at = (x, id = 1) => ({ clientX: x, clientY: 20, pointerId: id, button: 0, isPrimary: true, preventDefault() {} });
  e.getBoundingClientRect = () => ({ left: 0, top: 0, right: 40, bottom: 40 });
  byId.lot.clientWidth = 300;
  byId.lot.querySelectorAll = s => s == '.bus' ? [e] : [];
  const left = () => g.state().buses.length;
  g.put({ buses: [bus(0, 0, 1, 0, 0)], queue: [0, 0] });
  byId.lot.onpointerdown(at(20));
  const down = left();
  heard.pointerup(at(200));
  heard.pointerup(at(20));
  const slid = left();
  byId.lot.onpointerdown(at(20));
  heard.pointercancel();
  heard.pointerup(at(20));
  const cancelled = left();
  byId.lot.onpointerdown(at(20));
  heard.pointerup(at(20, 2));
  const other = left();
  heard.pointerup(at(22));
  check(down == 1 && slid == 1 && cancelled == 1 && other == 1 && left() == 0, 'a bus goes on release, and sliding off it cancels the tap');
}
// one tap from losing: the last free bay takes a bus nobody in the front row can board
function nearLoss() {
  const [g, s] = fresh();
  g.put({ buses: [bus(0, 0, 1, 0, 0)], queue: [1, 1, 1, 0, 0], bays: [parked(2, 0, 2), parked(2, 0, 2), parked(2, 0, 2), null] });
  g.tap(0, element());
  return [g, s];
}
{
  let [g] = nearLoss();
  drain();
  check(/Game over/.test(dialog()) && g.state().level == 5, 'full bays with no match end the game');
  check(byId.dy.textContent == 'Retry board', 'the main button after a loss is Retry board');
  const first = JSON.stringify(g.state().start);
  byId.dy.onclick();
  check(!dialog() && g.state().level == 5 && JSON.stringify(g.state().start) == first && g.state().buses.length == g.state().start.bs.length, 'Retry board puts the same board back and keeps the streak');
  [g] = nearLoss();
  drain();
  byId.dn.onclick();
  check(g.state().level == 0, 'New game after a loss resets the streak');

  [g] = nearLoss();
  byId.rs.onclick();
  drain();
  check(byId.dy.textContent == 'Reset', 'a game ending does not replace an open dialog');
  byId.dn.onclick();
  drain();
  check(/Game over/.test(dialog()), 'boarding carries on once the dialog is closed');
  [g] = nearLoss();
  byId.rs.onclick();
  drain();
  byId.dy.onclick();
  drain();
  check(!dialog() && g.state().level == 5, 'Reset keeps the streak even as a game is ending');
}
{
  const [g] = fresh();
  g.put({ buses: [bus(0, 0, 1, 0, 0)], queue: [0, 0] });
  g.tap(0, element());
  drain();
  check(/You win/.test(dialog()) && g.state().level == 6 && byId.dy.textContent == 'Next board', 'a win raises the streak and offers the next board');
  byId.dy.onclick();
  check(g.state().level == 6 && g.state().queue.length > 0, 'Next board keeps the streak');
}

// --- saving
{
  const [g, s] = fresh('m', 4);
  g.flush();
  const before = JSON.stringify(g.state());
  check(JSON.stringify(boot(s).state()) == before, 'a reload resumes the saved board');
}
{
  const [g] = fresh('m', 4), before = JSON.stringify(g.state());
  g.setMode('h');
  const hard = g.state().level;
  g.setMode('m');
  check(hard == 0 && JSON.stringify(g.state()) == before, 'each mode keeps its own board and streak');
}
{
  const s = storage(), a = boot(s);
  a.deal('m', 2);
  a.flush();
  const b = boot(s);
  b.deal('m', 7);
  b.flush();
  a.flush();
  check(JSON.parse(s.data['bus-jam-v1']).saves.m.level == 7, 'an idle tab does not overwrite a newer save');
  a.adopt();
  check(JSON.stringify(a.state()) == JSON.stringify(b.state()), 'an idle tab picks up the newer save');
  a.deal('e', 3);
  a.flush();
  check(JSON.parse(s.data['bus-jam-v1']).saves.m.level == 7, 'playing one mode keeps the saves of the others');
}
{
  const s = storage(), full = { getItem: s.getItem, setItem() { throw Error('full') } }, g = boot(full);
  g.deal('e', 3);
  g.flush();
  g.adopt();
  check(g.state().level == 3, 'the game still works when storage is blocked');
}
const corrupt = {
  'no bus list': b => { delete b.buses }, 'an empty bus list': b => { b.buses = [] }, 'a bad color': b => { b.buses[0].c = 99 },
  'a bus off the grid': b => { b.buses[0].x = 50 }, 'overlapping buses': b => { b.buses[1] = { ...b.buses[0], c: b.buses[1].c, len: b.buses[1].len } },
  'the wrong number of bays': b => { b.bays.pop() }, 'a missing passenger': b => { b.queue.pop() }, 'no starting board': b => { delete b.start },
};
for (const [name, spoil] of Object.entries(corrupt)) {
  const [g, s] = fresh('m', 6);
  g.flush();
  const d = JSON.parse(s.data['bus-jam-v1']);
  spoil(d.saves.m);
  s.data['bus-jam-v1'] = JSON.stringify(d);
  let st, error = '';
  try { st = boot(s).state() } catch (e) { error = ` (${e})` }
  check(st && st.level == 6 && st.buses.length == game.MODES.m.count(6) && !unbalanced(st.buses, st.queue), `a save with ${name} is replaced and keeps its streak` + error);
}
for (const bad of ['{', 'null', '[]', '{"mode":"constructor","saves":{}}', '{"mode":"m","saves":{"m":5}}', '{"mode":"e","saves":{"e":null}}']) {
  const s = storage();
  s.data['bus-jam-v1'] = bad;
  let ok = false;
  try { ok = boot(s).state().buses.length > 0 } catch (e) {}
  check(ok, 'the game starts from a save of ' + bad);
}
// --- offline play: runs sw.js against a stand-in cache and network
{
  const on = {}, kept = {}, scope = 'https://x/games/bus-jam/', slow = [];
  const abs = k => typeof k == 'string' ? (k == './' ? scope : k.startsWith('http') ? k : scope + k) : k.url;
  const res = (body, ok = true) => ({ body, ok, redirected: false, clone() { return this } });
  let network = () => Promise.reject(Error('offline'));
  const names = { 'bus-jam-0': 1, 'other-game-1': 1 };
  const cache = { match: async k => kept[abs(k)], put: async (k, r) => { kept[abs(k)] = r }, addAll: async rs => { for (const r of rs) kept[abs(r)] = res('installed ' + abs(r)) } };
  new Function('addEventListener', 'caches', 'skipWaiting', 'clients', 'registration', 'fetch', 'setTimeout', 'Request', readFile('sw.js'))(
    (name, f) => { on[name] = f }, { open: async n => (names[n] = 1, cache), keys: async () => Object.keys(names), delete: async n => delete names[n] },
    () => {}, { claim() {} }, { scope }, (...a) => network(...a), (f, ms, v) => slow.push(() => f(v)), function (f) { this.url = abs(f) });
  const fire = name => { on[name]({ waitUntil() {} }); drainMicrotasks() };
  const get = (url, mode = 'navigate', late) => {
    let out, caught = false;
    on.fetch({ request: { url, mode, method: 'GET' }, waitUntil() {}, respondWith(p) { caught = true; p.then(r => { out = r.body }, () => { out = 'error' }) } });
    drainMicrotasks();
    if (late) { slow.forEach(f => f()); drainMicrotasks() }
    return caught ? out : 'not handled';
  };
  fire('install');
  fire('activate');
  check(!names['bus-jam-0'] && names['other-game-1'], 'offline: old copies are deleted, and other games are left alone');
  const files = Object.keys(kept).map(u => u.slice(scope.length));
  let missing = files.filter(f => f && (() => { try { readFile(f); return false } catch (e) { return true } })());
  check(!missing.length, 'offline: every file to keep exists' + (missing.length ? ', except ' + missing : ''));
  const icons = JSON.parse(readFile('manifest.json')).icons, used = ['manifest.json', ...icons.map(i => i.src), ...[...readFile('bus-jam.html').matchAll(/href="(assets\/[^"]+)"/g)].map(m => m[1])];
  missing = used.filter(f => !files.includes(f));
  check(!missing.length && icons.some(i => i.purpose == 'maskable'), 'offline: every icon is kept' + (missing.length ? ', except ' + missing : ''));
  check(get(scope) == 'installed ' + scope && get(scope + '?a=1') == 'installed ' + scope, 'offline: the game opens with no network');
  network = async () => res('broken', false);
  check(get(scope) == 'installed ' + scope, 'offline: a server error falls back to the copy');
  network = () => new Promise(() => {});
  check(get(scope, 'navigate', true) == 'installed ' + scope, 'offline: a slow network falls back to the copy');
  network = async () => res('new version');
  const online = get(scope);
  network = () => Promise.reject(Error('offline'));
  check(online == 'new version' && get(scope) == 'new version', 'offline: a new version is used at once and kept');
  const { put } = cache;
  cache.put = async () => { throw Error('full') };
  network = async () => res('newest');
  check(get(scope) == 'newest', 'offline: a full disk does not stop the newest version opening');
  cache.put = put;
  check(get('https://x/games/') == 'not handled', 'offline: pages outside the game are left alone');
}
if (failed) throw new Error(`${failed} checks failed. To repeat this run, add: -- ${SEED}`); // jsc only reports failure to the shell for an uncaught error
print('\nAll checks passed');
