// Checks the boards the game deals. How to run it: see "Testing" in CLAUDE.md.
// The game's own script runs here against a stand-in page, with timers that only fire when drained.
const BOARDS = 200, PLAYS = 20, STREAKS = [0, 3, 7], SEARCH_LIMIT = 20000;
const MIN_WINNABLE = 0.98; // about 1 Easy board in 1,200 cannot be won without Shuffle, so allow a few

const src = readFile('bus-jam.html').match(/<script>([\s\S]*)<\/script>/)[1];
const timers = [];
const element = () => new Proxy({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} } }, {
  get: (t, k) => k in t ? t[k] : k == 'getBoundingClientRect' ? () => ({ top: 0, bottom: 0 })
    : k == 'querySelectorAll' ? () => [] : typeof k == 'string' && /^(append|remove|set)/.test(k) ? () => {} : 0,
  set: (t, k, v) => (t[k] = v, true),
});
const byId = {};
const page = { getElementById: id => byId[id] ??= element(), createElement: element, querySelectorAll: () => [] };
const boot = ls => new Function('document', 'window', 'location', 'localStorage', 'innerHeight', 'addEventListener', 'getComputedStyle', 'setTimeout', 'clearTimeout',
  src + `;return { MODES, cells, path, key, tap, doShuffle, flush,
    deal(m, streak) { setMode(m); level = streak; newLevel(); return { ...start, N, BAYS, F: FRONT() } },
    state: () => ({ buses, queue, level, bays, used, mode }) }`)(
  page, {}, { pathname: '/' }, ls, 800, () => {},
  () => ({ paddingBottom: 0, paddingLeft: 0, paddingRight: 0 }), f => timers.push(f), () => { timers.length = 0 });
const store = {}, ls = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v } };
const game = boot(ls);

// --- a separate copy of the boarding rules, fast enough to search with
function board(queue, bays, F) {
  for (;;) {
    const full = bays.findIndex(b => b && b.n == b.k);
    if (full >= 0) { bays[full] = null; continue }
    const left = queue.filter((c, i) => {
      const b = i < F && bays.find(b => b && b.c == c && b.n < b.k);
      if (b) b.n++;
      return !b;
    });
    if (left.length == queue.length) return queue;
    queue = left;
  }
}
const begin = g => ({ gone: g.bs.map(() => 0), bays: Array(g.BAYS).fill(null), queue: g.q.map(x => x % 10), order: [] });
const exits = (g, s) => g.bs.map((_, i) => i).filter(i => !s.gone[i] && g.blockers[i].every(j => s.gone[j]));
function drive(g, s, i) {
  const gone = s.gone.slice(), bays = s.bays.map(b => b && { ...b });
  gone[i] = 1;
  bays[bays.indexOf(null)] = { c: g.bs[i].c, n: 0, k: g.bs[i].len * 2 };
  return { gone, bays, queue: board(s.queue, bays, g.F), order: [...s.order, i] };
}

// a player who picks any free bus whose color is in the front row, or any free bus if there is none
function play(g) {
  let s = begin(g);
  while (s.queue.length) {
    if (!s.bays.includes(null)) return 0;
    const free = exits(g, s), front = s.queue.slice(0, g.F), good = free.filter(i => front.includes(g.bs[i].c));
    const pick = good.length ? good : free;
    s = drive(g, s, pick[Math.random() * pick.length | 0]);
  }
  return 1;
}

// a winning order of buses, or null if there is none (or none was found within the limit)
function solve(g) {
  const seen = new Set(), todo = [begin(g)], score = s => s.queue.length - 2 * s.bays.filter(b => !b).length;
  while (todo.length && seen.size < SEARCH_LIMIT) {
    const s = todo.pop();
    if (!s.queue.length) return s.order;
    if (!s.bays.includes(null)) continue;
    const id = s.gone.join('') + s.bays.map(b => b ? `${b.c}.${b.n}.${b.k}` : '-').sort();
    if (seen.has(id)) continue;
    seen.add(id);
    todo.push(...exits(g, s).map(i => drive(g, s, i)).sort((a, b) => score(b) - score(a)));
  }
  return null;
}

// taps the winning order into the real game, to prove the copy of the rules above still matches it
function replayWins(g, order) {
  const streak = game.state().level, id = b => `${b.x},${b.y}`;
  for (const i of order) {
    game.tap(game.state().buses.findIndex(b => id(b) == id(g.bs[i])), element());
    while (timers.length) timers.shift()();
  }
  return !game.state().queue.length && game.state().level == streak + 1;
}

// what is wrong with a dealt board, if anything
function faults(g, m, streak) {
  const out = [], where = g.bs.map(b => game.cells(b)), all = where.flat();
  if (g.bs.length != game.MODES[m].count(streak)) out.push('wrong number of vehicles');
  if (all.some(([x, y]) => x < 0 || y < 0 || x >= g.N || y >= g.N)) out.push('vehicle outside the lot');
  if (new Set(all.map(game.key)).size != all.length) out.push('vehicles overlap');
  const seats = {};
  g.bs.forEach(b => seats[b.c] = (seats[b.c] || 0) + b.len * 2);
  g.q.forEach(x => seats[x % 10] = (seats[x % 10] || 0) - 1);
  if (Object.values(seats).some(n => n)) out.push('seats and passengers differ');
  const spots = where.map(cs => new Set(cs.map(game.key)));
  g.blockers = g.bs.map((b, i) => g.bs.map((_, j) => j).filter(j => j != i && game.path(b).some(c => spots[j].has(game.key(c)))));
  const gone = {};
  for (let moved = true; moved;) { moved = false; g.bs.forEach((_, i) => { if (!gone[i] && g.blockers[i].every(j => gone[j])) gone[i] = moved = true }) }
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
    const g = game.deal(m, streak), bad = faults(g, m, streak);
    bad.forEach(f => wrong[f] = (wrong[f] || 0) + 1);
    if (bad.length) continue;
    sound++;
    for (let p = 0; p < PLAYS; p++) wins += play(g);
    const order = solve(g);
    if (order) { won++; if (!replayWins(g, order)) mismatched++ }
  }
  const name = `${game.MODES[m].name}, streak ${streak}: `, list = Object.entries(wrong).map(([f, n]) => `${f} (${n})`).join(', ');
  rate[m + streak] = wins / (sound * PLAYS || 1);
  check(!list, name + (list || `${BOARDS} boards dealt correctly`));
  check(won >= BOARDS * MIN_WINNABLE, name + `${won} of ${BOARDS} can be won`);
  check(!mismatched, name + (mismatched ? `${mismatched} winning orders fail in the real game: update board() here to match tick()` : 'winning orders work in the real game'));
}
for (const s of STREAKS) {
  const pc = m => (rate[m + s] * 100).toFixed(0) + '%';
  check(rate['h' + s] < rate['m' + s], `streak ${s}: Hard is harder than Medium (color matching wins Easy ${pc('e')}, Medium ${pc('m')}, Hard ${pc('h')})`);
}

// Shuffle keeps seats matched to passengers
let shuffled = 0;
for (const m of Object.keys(game.MODES)) {
  game.deal(m, 2);
  if (game.doShuffle()) shuffled++;
  const st = game.state(), seats = {};
  st.buses.forEach(b => seats[b.c] = (seats[b.c] || 0) + b.len * 2);
  st.queue.forEach(x => seats[x % 10] = (seats[x % 10] || 0) - 1);
  check(!Object.values(seats).some(n => n), `${game.MODES[m].name}: shuffle keeps seats matched to passengers`);
}
check(shuffled > 0, 'shuffle finds a swap on a dealt board');

// a reload resumes the saved board
{
  game.deal('m', 4);
  game.flush();
  const before = JSON.stringify(game.state());
  const again = boot(ls);
  check(JSON.stringify(again.state()) == before, 'a reload resumes the saved board');
}
if (failed) throw new Error(`${failed} checks failed`); // jsc only reports failure to the shell for an uncaught error
print('\nAll checks passed');
