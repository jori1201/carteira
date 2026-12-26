'use strict';
{
/* ---------- dados ---------- */
// Valores em cêntimos. Cada registo tem id e u (última alteração); os apagados ficam em gone: base para sincronizar mais tarde.
const VERSION = 10; // igual ao número em sw.js
const KEY = 'carteira-v1', DEMO = document.documentElement.hasAttribute('data-demo');
const $ = s => document.querySelector(s), view = $('#view'), sheet = $('#sheet');
const blank = () => ({v: 1, open: 0, tx: [], budgets: {}, cats: [], rec: [], bills: [], goals: [], hold: [], ops: [], prices: [], gone: {}, demo: false});
const isNew = () => !S.open && !['tx', 'rec', 'bills', 'goals', 'hold', 'cats'].some(k => S[k].length) && !Object.keys(S.budgets).length;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const today = () => iso(new Date());
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const addM = (ym, n) => { const d = dt(ym); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const fmt = new Intl.NumberFormat('pt-PT', {style: 'currency', currency: 'EUR', useGrouping: 'always'});
const eur = c => fmt.format(c / 100 || 0);
const sgn = c => (c > 0 ? '+' : c < 0 ? '−' : '') + eur(Math.abs(c));
const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1).replace('.', ',') + '%';
const dec = (n, k = 4) => n.toLocaleString('pt-PT', {maximumFractionDigits: k});
const mName = (ym, o = {month: 'long', year: 'numeric'}) => { const s = dt(ym).toLocaleDateString('pt-PT', o).replace('.', ''); return s[0].toUpperCase() + s.slice(1); };
const dName = d => d === today() ? 'Hoje' : dt(d).toLocaleDateString('pt-PT', {weekday: 'long', day: 'numeric', month: 'long'});
// "12,50", "1.234,56" e "12.50"; em dinheiro "1.234" são milhares, em unidades são decimais.
const num = (s, money) => {
  s = String(s).replace(/[\s€]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (money && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : NaN;
};
const inp = c => (c / 100).toFixed(2).replace('.', ',');

const P = {
  home: 'M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  target: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M16 4h4v4', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', plus: 'M12 5v14M5 12h14',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', x: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  cart: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01', food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-4 6-3 10h3', bus: 'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01',
  bolt: 'M13 2L5 14h6l-1 8 8-12h-6z', heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11z', fun: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10',
  bag: 'M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0', card: 'M3 6h18v12H3zM3 10h18M7 15h3', tag: 'M3 12V4h8l10 10-8 7zM7.5 8h.01', work: 'M3 8h18v12H3zM8 8V4h8v4M3 13h18', gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S7 7 8 4s4 3 4 3 3-6 4-3-4 3-4 3', back: 'M4 9h11a5 5 0 0 1 0 10h-4M8 5L4 9l4 4'
};
P.trash = 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6'; P.check = 'M5 12.5l4.5 4.5L19 7.5'; P.book = 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14';
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.tag}"/></svg>`;
const OUT = [['Supermercado', 'cart'], ['Restaurantes', 'food'], ['Transportes', 'bus'], ['Casa', 'home'], ['Contas', 'bolt'], ['Educação', 'book'], ['Saúde', 'heart'], ['Lazer', 'fun'], ['Compras', 'bag'], ['Subscrições', 'card'], ['Outros', 'tag']];
const IN = [['Salário', 'work'], ['Extra', 'plus'], ['Prenda', 'gift'], ['Reembolso', 'back'], ['Outras entradas', 'tag']];
const cats = k => k === 'in' ? IN : [...OUT, ...S.cats.filter(c => !OUT.some(o => o[0] === c)).map(c => [c, 'tag'])];
const icon = t => (cats(t.k).find(c => c[0] === t.c) || [0, 'tag'])[1];

// Cotações automáticas: o GitHub Actions publica-as no ramo "cotacoes" (ver scripts/cotacoes.mjs). Ficam fora das cópias de segurança.
const QURL = 'https://raw.githubusercontent.com/jori1201/carteira/cotacoes/cotacoes.json', QKEY = 'carteira-cotacoes';
const AUTO = [['IE00BFMXXD54', 'Vanguard S&P 500 (VUAA)']];
// Ativos sem unidades visíveis (Certificados de Aforro, depósitos): a pessoa escreve só o valor total.
const TOTAL = 'VALOR', CAF = 'AFORRO-F', KINDS = [...AUTO, [CAF, 'Certificados de Aforro, Série F'], [TOTAL, 'Certificados ou depósito']];
const isinOf = id => S.hold.find(x => x.id === id)?.isin, byTotal = id => [TOTAL, CAF].includes(isinOf(id));
// Série F: taxa base bruta por mês (IGCP). De 2023-06 a 2025-03 esteve sempre no máximo. Os meses novos chegam com as cotações.
const FBASE = {'2025-04': 2.415, '2025-05': 2.216, '2025-06': 2.07, '2025-07': 2.011, '2025-08': 1.987, '2025-09': 2.028, '2025-10': 2.009, '2025-11': 2.044, '2025-12': 2.057, '2026-01': 2.046, '2026-02': 2.031, '2026-03': 2.012, '2026-04': 2.138, '2026-05': 2.195, '2026-06': 2.215, '2026-07': 2.356, '2026-08': 2.474, '2026-09': 2.5, '2026-10': 2.5, '2026-11': 2.5, '2026-12': 2.5};
let FNEW = {};
let Q = {}, qFail = false, qLast = 0, stale = false;

let S = blank(), tab = 'home', month = today().slice(0, 7), q = '', kind = 'all', lastDate = today();
let broken = false;
const save = () => {
  if (broken) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Não foi possível guardar neste aparelho.'); }
};
const load = () => {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (raw) {
    try { S = check(JSON.parse(raw)); }
    catch { broken = true; setTimeout(() => toast('Os dados guardados não puderam ser lidos. Importa uma cópia de segurança.'), 0); }
  } else if (DEMO) S = sample();
};
// Valida e limpa dados vindos do armazenamento ou de um ficheiro importado.
function check(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.tx)) throw Error('formato');
  const n = blank(), D = /^\d{4}-\d\d-\d\d$/, ok = Number.isFinite, arr = a => Array.isArray(a) ? a : [];
  const id = r => ({id: /^\w+$/.test(r.id) ? r.id : uid(), u: ok(r.u) ? r.u : 0});
  n.open = ok(o.open) ? Math.round(o.open) : 0; n.demo = !!o.demo;
  n.cats = arr(o.cats).map(String);
  n.tx = arr(o.tx).filter(t => D.test(t.d) && ok(t.a)).map(t => ({...id(t), k: t.k === 'in' ? 'in' : 'out', a: Math.round(t.a), c: String(t.c), d: t.d, n: String(t.n ?? ''), ...(t.b && {b: String(t.b), m: String(t.m)})}));
  n.bills = arr(o.bills).filter(b => ok(b.a) && b.day >= 1 && b.day <= 31 && /^\d{4}-\d\d$/.test(b.from)).map(b => ({...id(b), n: String(b.n), a: Math.round(b.a), c: String(b.c), day: Math.round(b.day), from: b.from, to: /^\d{4}-\d\d$/.test(b.to) ? b.to : ''}));
  n.rec = arr(o.rec).filter(r => ok(r.a) && ok(r.day) && /^\d{4}-\d\d$/.test(r.next)).map(r => ({...id(r), k: r.k === 'in' ? 'in' : 'out', a: Math.round(r.a), c: String(r.c), n: String(r.n ?? ''), day: r.day, next: r.next}));
  n.goals = arr(o.goals).filter(g => ok(g.a) && g.a > 0 && ok(g.s)).map(g => ({...id(g), n: String(g.n), a: Math.round(g.a), s: Math.max(0, Math.round(g.s)), by: /^\d{4}-\d\d$/.test(g.by) ? g.by : ''}));
  n.hold = arr(o.hold).map(h => ({...id(h), name: String(h.name), isin: KINDS.some(a => a[0] === h.isin) ? h.isin : ''}));
  n.ops = arr(o.ops).filter(x => D.test(x.d) && ok(x.q) && ok(x.p)).map(x => ({...id(x), h: String(x.h), k: x.k === 's' ? 's' : 'b', d: x.d, q: x.q, p: x.p, cash: !!x.cash}));
  n.prices = arr(o.prices).filter(x => D.test(x.d) && ok(x.p)).map(x => ({...id(x), h: String(x.h), d: x.d, p: x.p}));
  if (ok(o.sim?.y) && o.sim.y >= 1 && o.sim.y <= 40) { n.sim = {y: Math.round(o.sim.y), a: {}}; for (const [k, v] of Object.entries(o.sim.a || {})) if (ok(v?.m) && ok(v?.r)) n.sim.a[k] = {m: v.m, r: v.r}; }
  for (const [k, v] of Object.entries(o.budgets || {})) if (ok(v) && v > 0) n.budgets[k] = Math.round(v);
  for (const [k, v] of Object.entries(o.gone || {})) if (ok(v)) n.gone[k] = v;
  return n;
}
const put = (list, r) => { r.u = Date.now(); const i = S[list].findIndex(x => x.id === r.id); i < 0 ? S[list].push(r) : S[list][i] = r; };
const del = (list, id) => { S[list] = S[list].filter(x => x.id !== id); S.gone[id] = Date.now(); };
const undoable = (msg, fn) => { const was = JSON.stringify(S); fn(); save(); draw(); toast(msg, 'Anular', () => { S = JSON.parse(was); save(); draw(); }); };

function recurring() {
  const t = today(); let n = 0;
  for (const r of S.rec) for (let i = 0; i < 120; i++) {
    const d = r.next + '-' + p2(Math.min(r.day, lastDay(r.next)));
    if (d > t) break;
    put('tx', {id: uid(), k: r.k, a: r.a, c: r.c, n: r.n, d}); r.next = addM(r.next, 1); r.u = Date.now(); n++;
  }
  if (n) { save(); toast(n === 1 ? '1 movimento mensal registado.' : n + ' movimentos mensais registados.'); }
}

/* ---------- contas ---------- */
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const cost = o => Math.round(o.q * o.p * 100);
const cashAt = t => S.open + sum(S.tx.filter(x => x.d <= t), x => x.k === 'in' ? x.a : -x.a) + sum(S.ops.filter(o => o.cash && o.d <= t), o => o.k === 's' ? cost(o) : -cost(o));
const cashNow = () => cashAt(today()), reserved = () => sum(S.goals, g => g.s);
const mTx = (ym, k) => S.tx.filter(t => t.d.startsWith(ym) && (!k || t.k === k));
const mSum = (ym, k) => sum(mTx(ym, k), t => t.a);
const byCat = ym => { const m = {}; for (const t of mTx(ym, 'out')) m[t.c] = (m[t.c] || 0) + t.a; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
// Último preço conhecido até à data (atualizações e compras; no mesmo dia vale o registo mais recente).
const quote = (isin, d) => { const q = Q[isin]; if (!q) return null; let k = ''; for (const x in q.h) if (x <= d && x > k) k = x; return k && {d: k, p: q.h[k], u: k === q.last ? q.t * 1000 : Infinity, auto: true, live: k === q.last}; };
const priceAt = (h, d) => {
  let best = quote(S.hold.find(x => x.id === h)?.isin, d);
  // Com cotação, as compras deixam de servir de preço; um preço escrito à mão só vale se for mais recente.
  for (const x of best ? S.prices : [...S.ops, ...S.prices]) if (x.h === h && x.d <= d && (!best || x.d > best.d || (x.d === best.d && x.u >= best.u))) best = x;
  return best;
};
const unitsAt = (h, d) => sum(S.ops.filter(o => o.h === h && o.d <= d), o => o.k === 's' ? -o.q : o.q);
// Juros trimestrais, a contar do dia da subscrição: (taxa base do mês em que o trimestre começa + prémio) / 4, menos 28% de IRS, somados ao capital.
const fBase = ym => { if (ym < '2025-04') return 2.5; const t = {...FBASE, ...FNEW}; return t[ym] ?? t[Object.keys(t).filter(k => k < ym).sort().pop()]; };
const fPrize = k => { const y = Math.floor(k / 4) + 1; return y < 2 ? 0 : y < 6 ? .25 : y < 10 ? .5 : y < 12 ? 1 : y < 14 ? 1.5 : 1.75; };
const fDue = (d, k) => { const m = addM(d.slice(0, 7), 3 * k), day = Number(d.slice(8)); return day > lastDay(m) ? addM(m, 1) + '-01' : m + '-' + p2(day); };
const fNet = (d, k) => (fBase(fDue(d, k).slice(0, 7)) + fPrize(k)) / 400 * .72;
function fUnit(d, to) { let v = 1, k = 0; while (k < 60 && fDue(d, k + 1) <= to) v *= 1 + fNet(d, k++); return {v, k}; }
// Subscrições ainda ativas numa data; os levantamentos saem primeiro das mais antigas.
function lots(ops, to) {
  const l = []; let short = false;
  for (const o of ops.filter(o => o.d <= to).sort((a, b) => a.d.localeCompare(b.d) || (a.k === 's') - (b.k === 's'))) {
    if (o.k === 'b') { l.push({d: o.d, un: cost(o)}); continue; }
    let left = cost(o);
    for (const x of l) { const v = fUnit(x.d, o.d).v, take = Math.min(x.un, left / v); x.un -= take; left -= take * v; }
    if (left > .5) short = true;
  }
  return {l: l.filter(x => x.un > .5).map(x => ({...x, ...fUnit(x.d, to)})), short};
}
const overdrawn = (isin, ops) => isin === CAF ? lots(ops, '9999').short : ops.some(s => s.k === 's' && sum(ops.filter(x => x.d <= s.d), x => x.k === 's' ? -x.q : x.q) < -1e-6);
const valueAt = (h, d) => isinOf(h) === CAF ? Math.round(sum(lots(S.ops.filter(o => o.h === h), d).l, x => x.un * x.v)) : Math.round(unitsAt(h, d) * (priceAt(h, d)?.p || 0) * 100);
const netAt = (h, d) => sum(S.ops.filter(o => o.h === h && o.d <= d), o => o.k === 's' ? -cost(o) : cost(o));
function stats(h) {
  const t = today(), prev = addM(t.slice(0, 7), -1), end = prev + '-' + p2(lastDay(prev));
  const val = valueAt(h, t), net = netAt(h, t), bought = sum(S.ops.filter(o => o.h === h && o.k === 'b' && o.d <= t), cost);
  return {val, net, bought, gain: val - net, month: (val - net) - (valueAt(h, end) - netAt(h, end))};
}
// Ganho da última sessão da bolsa, só dos ativos com cotação automática.
function session() {
  let g = 0, day = '';
  for (const h of S.hold) { const q = Q[h.isin]; if (!q || q.last > today() || unitsAt(h.id, q.last) <= 0) continue; const prev = Object.keys(q.h).filter(d => d < q.last).sort().pop(); if (!prev) continue;
    g += (valueAt(h.id, q.last) - netAt(h.id, q.last)) - (valueAt(h.id, prev) - netAt(h.id, prev)); if (q.last > day) day = q.last; }
  return day && {g, day};
}
const total = () => S.hold.map(h => stats(h.id)).reduce((a, s) => { for (const k in a) a[k] += s[k]; return a; }, {val: 0, net: 0, bought: 0, gain: 0, month: 0});

// Contas a pagar: uma linha por mês. Está paga quando existe um movimento com b (conta) e m (mês).
function dues() {
  const t = today(), ym = t.slice(0, 7), soon = new Date(); soon.setDate(soon.getDate() + 7);
  const out = [];
  for (const b of S.bills) for (let m = b.from, i = 0; m <= addM(ym, 1) && (!b.to || m <= b.to) && i < 240; m = addM(m, 1), i++) {
    const d = m + '-' + p2(Math.min(b.day, lastDay(m))), tx = S.tx.find(x => x.b === b.id && x.m === m);
    if (m === ym || (m < ym && !tx) || (m > ym && (tx || d <= iso(soon)))) out.push({b, m, d, tx, late: !tx && d < t});
  }
  return out.sort((x, y) => !!x.tx - !!y.tx || x.d.localeCompare(y.d));
}
const dShort = d => dt(d).toLocaleDateString('pt-PT', {day: 'numeric', month: 'short'});
function billsBox() {
  const l = dues(), late = l.filter(x => x.late).length, left = sum(l.filter(x => !x.tx), x => x.b.a);
  const when = x => { const n = Math.round((dt(x.d) - dt(today())) / 864e5); return x.tx ? 'Pago a ' + dShort(x.tx.d) : x.late ? 'Em atraso desde ' + dShort(x.d) : n === 0 ? 'Pagar até hoje' : n === 1 ? 'Pagar até amanhã' : n <= 7 ? `Faltam ${n} dias` : 'Pagar até ' + dShort(x.d); };
  return `<section><div class="hd"><h2>Contas a pagar</h2><button class="lk" data-a="bill">Adicionar</button></div>
    ${l.length ? `<p class="mute ${late ? 'down' : ''}">${left ? `${late ? (late === 1 ? '1 em atraso. ' : late + ' em atraso. ') : ''}Falta pagar ${eur(left)}` : 'Está tudo pago.'}</p>` + l.map(x => swipe(`<div class="due ${x.tx ? 'paid' : x.late ? 'late' : ''}"><button class="tick" data-a="pay" data-id="${esc(x.b.id)}" data-m="${x.m}" aria-pressed="${!!x.tx}" aria-label="${esc(x.b.n)}: marcar como ${x.tx ? 'não pago' : 'pago'}"><span>${ic('check')}</span></button><button class="row" data-a="bill" data-id="${esc(x.b.id)}"><span class="t"><b>${esc(x.b.n)}</b><span>${when(x)}</span></span><span class="amt">${eur(x.tx ? x.tx.a : x.b.a)}</span></button></div>`, 'bills', x.b.id, x.b.n)).join('')
    : `<p class="mute">${S.bills.length ? 'Nada para pagar por agora.' : 'Junta contas como propinas ou renda e marca-as quando as pagares.'}</p>`}
    ${S.bills.filter(b => !l.some(x => x.b === b)).map(b => `<button class="row" data-a="bill" data-id="${esc(b.id)}"><span class="t"><b>${esc(b.n)}</b><span>${b.from > today().slice(0, 7) ? 'Começa em ' + mName(b.from) : 'Terminou em ' + mName(b.to)}</span></span><span class="amt">${eur(b.a)}</span></button>`).join('')}</section>`;
}

// Compara o mês com o anterior; no mês atual, só até ao mesmo dia, para a comparação ser justa.
function recap() {
  const now = today(), cur = month === now.slice(0, 7), pm = addM(month, -1), day = cur ? Number(now.slice(8)) : 31, upto = t => Number(t.d.slice(8)) <= day;
  const a = mTx(month, 'out').filter(upto), b = mTx(pm, 'out').filter(upto), inn = sum(mTx(month, 'in').filter(upto), t => t.a), out = sum(a, t => t.a);
  if (!a.length && !inn) return '';
  const L = [[inn >= out ? 'Sobrou' : 'Gastaste a mais', eur(Math.abs(inn - out)), inn >= out ? '' : 'down']];
  if (b.length) {
    const df = out - sum(b, t => t.a), pn = mName(pm, {month: 'long'}).toLowerCase(), c = {};
    L.push([`Despesas face a ${pn}${cur && day < lastDay(month) ? `, até dia ${day}` : ''}`, df ? eur(Math.abs(df)) + (df > 0 ? ' a mais' : ' a menos') : 'Iguais', '']);
    for (const t of a) c[t.c] = (c[t.c] || 0) + t.a; for (const t of b) c[t.c] = (c[t.c] || 0) - t.a;
    const e = Object.entries(c).sort((x, y) => y[1] - x[1]);
    if (e[0]?.[1] > 0) L.push(['O que mais subiu', `${esc(e[0][0])}, ${sgn(e[0][1])}`, '']);
    if (e.at(-1)?.[1] < 0) L.push(['O que mais desceu', `${esc(e.at(-1)[0])}, ${sgn(e.at(-1)[1])}`, '']);
  }
  const mx = [...a].sort((x, y) => y.a - x.a)[0]; if (mx) L.push(['Maior despesa', `${esc(mx.n || mx.c)}, ${eur(mx.a)}`, '']);
  return `<section><div class="hd"><h2>Resumo do mês</h2><span class="mute">${mName(month)}</span></div><dl>${L.map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`).join('')}</dl></section>`;
}
function wealthPts() {
  const now = today(), first = [...S.tx, ...S.ops.filter(o => o.cash)].reduce((m, x) => x.d < m ? x.d : m, now).slice(0, 7), out = [];
  for (let m = addM(now.slice(0, 7), -11); m <= now.slice(0, 7); m = addM(m, 1)) if (m >= first) { const d = m === now.slice(0, 7) ? now : m + '-' + p2(lastDay(m)), c = cashAt(d); out.push([m, c + sum(S.hold, h => valueAt(h.id, d)), c]); }
  return out;
}
const goalsBox = () => `<section><div class="hd"><h2>Objetivos</h2><button class="lk" data-a="goal">Adicionar</button></div><p class="mute">${S.goals.length ? 'O dinheiro reservado continua no teu saldo, tal como no banco.' : 'Reserva dinheiro para férias ou outra coisa. O saldo não muda: fica só marcado.'}</p>
  ${S.goals.map(g => { const left = g.a - g.s, [y, m] = (g.by || '0-0').split('-').map(Number), [ty, tm] = today().split('-').map(Number), n = Math.max(1, (y - ty) * 12 + m - tm); return `<div class="hold">${swipe(`<button class="cat" data-a="goal" data-id="${esc(g.id)}"><p><span>${esc(g.n)}</span><span>${eur(g.s)} de ${eur(g.a)}</span></p><div class="track"><i style="width:${Math.min(100, g.s / g.a * 100)}%"></i></div><span class="mute">${left <= 0 ? 'Objetivo atingido!' : g.by ? `Faltam ${eur(left)}: ${eur(Math.ceil(left / n))} por mês até ${mName(g.by).toLowerCase()}` : `Faltam ${eur(left)}`}</span></button>`, 'goals', g.id, g.n)}<div class="acts"><button data-a="save" data-id="${esc(g.id)}" data-w="1">Reservar</button><button data-a="save" data-id="${esc(g.id)}" data-w="-1">Libertar</button></div></div>`; }).join('')}</section>`;
// Capital inicial, reforço mensal e taxa anual efetiva, em euros.
const future = (c, m, y, rate) => { if (!rate) return c + m * y * 12; const i = (1 + rate) ** (1 / 12) - 1, n = y * 12; return c * (1 + i) ** n + m * ((1 + i) ** n - 1) / i; };

/* ---------- ecrãs ---------- */
const bigEur = (c, cl = '') => { const s = eur(c), i = s.lastIndexOf(','); return `<p class="big ${cl}">${s.slice(0, i)}<small>${s.slice(i)}</small></p>`; };
const top = title => `<div class="bar"><h1>${title}</h1><button class="ic" data-a="settings" aria-label="Definições">${ic('gear')}</button></div>`;
const demoBar = () => S.demo ? `<div class="demo"><div class="wrap"><span>Dados de exemplo</span><button class="lk" data-a="clear-demo">Começar do zero</button></div></div>` : '';
// Linha que se arrasta para a esquerda e mostra o botão de apagar.
const swipe = (row, l, id, name) => `<div class="sw">${row}<button class="rm" data-a="rm" data-l="${l}" data-id="${esc(id)}" aria-label="Apagar ${esc(name)}">${ic('trash')}</button></div>`;
const txRow = (t, sub) => swipe(`<button class="row" data-a="tx" data-id="${esc(t.id)}"><span class="dot ${t.k}">${ic(icon(t))}</span><span class="t"><b>${esc(t.n || t.c)}</b><span>${esc(sub || t.c)}</span></span><span class="amt">${sgn(t.k === 'in' ? t.a : -t.a)}</span></button>`, 'tx', t.id, t.n || t.c);
const sorted = a => [...a].sort((x, y) => y.d.localeCompare(x.d) || y.u - x.u);
const mnav = () => `<div class="mnav"><button class="ic" data-a="m" data-n="-1" aria-label="Mês anterior">${ic('left')}</button><b>${mName(month)}</b><button class="ic" data-a="m" data-n="1" aria-label="Mês seguinte">${ic('right')}</button></div>`;

const V = {
  home() {
    const cash = cashNow(), inv = total().val, now = today().slice(0, 7);
    const end = month > now || month < addM(now, -5) ? month : now;
    const ms = [5, 4, 3, 2, 1, 0].map(n => addM(end, -n)), d = ms.map(m => [m, mSum(m, 'in'), mSum(m, 'out')]);
    const max = Math.max(1, ...d.flatMap(x => [x[1], x[2]])), cs = byCat(month), top1 = cs[0]?.[1] || 1, rec = sorted(S.tx.filter(t => t.d <= today())).slice(0, 5);
    return `<header class="hero"><div class="wrap">${top('Saldo disponível')}${bigEur(cash)}
      <p class="sub">${inv ? `Com investimentos: ${eur(cash + inv)}` : 'O dinheiro que tens agora'}</p>${reserved() ? `<p class="sub">${eur(reserved())} reservados, ${cash >= reserved() ? eur(cash - reserved()) + ' livres' : 'mais do que tens no saldo'}</p>` : ''}
      <div class="months" role="group" aria-label="Entradas e saídas por mês">${d.map(([m, i, o]) => `<button data-a="month" data-m="${m}" aria-pressed="${m === month}" aria-label="${mName(m)}: entrou ${eur(i)}, saiu ${eur(o)}"><span class="b"><i style="height:${i / max * 100}%"></i><i style="height:${o / max * 100}%"></i></span>${mName(m, {month: 'short'})}</button>`).join('')}</div>
      <div class="io"><div><span>Entrou</span><b>${eur(mSum(month, 'in'))}</b></div><div><span>Saiu</span><b>${eur(mSum(month, 'out'))}</b></div></div></div></header>${demoBar()}
      <div class="wrap">${isNew() ? '' : billsBox()}${!isNew() ? `${S.tx.length ? `${recap()}<section><div class="hd"><h2>Para onde foi</h2><span class="mute">${mName(month)}</span></div>
      ${cs.length ? cs.map(([c, a]) => `<button class="cat" data-a="cat" data-c="${esc(c)}"><p><span>${esc(c)}</span><span>${eur(a)}</span></p><div class="track"><i style="width:${a / top1 * 100}%"></i></div></button>`).join('') : '<p class="mute">Sem despesas neste mês.</p>'}</section>
      <section><div class="hd"><h2>Últimos movimentos</h2><button class="lk" data-a="tab" data-t="list">Ver todos</button></div>${rec.map(t => txRow(t, t.c + ' · ' + dt(t.d).toLocaleDateString('pt-PT', {day: 'numeric', month: 'short'}))).join('')}</section>` : `<section><h2>Movimentos</h2><p class="mute">Ainda não registaste nenhum. O resumo do mês e os gráficos aparecem com o primeiro.</p><button class="btn" data-a="add">Registar movimento</button></section>`}
      <section><div class="hd"><h2>Património</h2><span class="mute" id="wtip" aria-live="polite"></span></div>${wealthPts().length > 1 ? `<div class="chart"><svg id="wealth" role="img" aria-label="Dinheiro e investimentos somados, nos últimos 12 meses"></svg></div><div class="leg"><span>Tudo somado</span><span>Só dinheiro</span></div>` : `<p class="mute">Tens ${eur(cash + inv)} entre dinheiro e investimentos. O gráfico aparece quando houver dois meses de registos.</p>`}</section>`
      : `<div class="empty"><h2>Vamos começar</h2><p>Indica quanto dinheiro tens hoje e depois regista cada despesa ou entrada no botão +.</p><button class="btn" data-a="open">Definir saldo inicial</button><button class="btn alt" data-a="bill">Adicionar conta a pagar</button><button class="btn alt" data-a="demo">Ver com dados de exemplo</button></div>`}</div>`;
  },
  list() {
    return `<header class="hero"><div class="wrap">${top('Movimentos')}${mnav()}</div></header>${demoBar()}<div class="wrap"><div class="tools">
      <input class="search" id="q" type="search" placeholder="Procurar neste mês" aria-label="Procurar neste mês" value="${esc(q)}">
      <div class="seg">${[['all', 'Tudo'], ['out', 'Despesas'], ['in', 'Entradas']].map(([k, l]) => `<button data-a="kind" data-k="${k}" aria-pressed="${k === kind}">${l}</button>`).join('')}</div></div><div id="rows">${rows()}</div></div>`;
  },
  budget() {
    const cs = Object.fromEntries(byCat(month)), bs = Object.entries(S.budgets), lim = sum(bs, b => b[1]), used = sum(bs, b => cs[b[0]] || 0), left = lim - used;
    return `<header class="hero"><div class="wrap">${top('Planos')}${mnav()}${bs.length ? `${bigEur(Math.abs(left), 's')}<p class="sub">${left < 0 ? 'acima do limite' : 'ainda podes gastar'}, de ${eur(lim)}</p>` : ''}</div></header>${demoBar()}<div class="wrap">
      ${bs.length ? `<section><h2>Limites do mês</h2>${bs.map(([c, l]) => { const u = cs[c] || 0, r = l - u; return swipe(`<button class="cat" data-a="budget" data-c="${esc(c)}"><p><span>${esc(c)}</span><span>${eur(u)} de ${eur(l)}</span></p><div class="track ${r < 0 ? 'over' : ''}"><i style="width:${Math.min(100, u / l * 100)}%"></i></div><span class="mute ${r < 0 ? 'down' : ''}">${r < 0 ? 'Passaste ' + eur(-r) : 'Sobram ' + eur(r)}</span></button>`, 'budget', c, c); }).join('')}</section><button class="btn alt" data-a="budget">Novo limite</button>`
      : `<div class="empty"><h2>Define um limite</h2><p>Escolhe uma categoria e quanto queres gastar, no máximo, por mês.</p><button class="btn" data-a="budget">Criar limite</button></div>`}${goalsBox()}</div>`;
  },
  invest() {
    const t = total(), ses = session(), g = (c, b) => `${sgn(c)}${b ? ` (${pct(c / b)})` : ''}`;
    return `<header class="hero"><div class="wrap">${top('Investimentos')}${bigEur(t.val)}<p class="sub">Investido: ${eur(t.net)}</p>
      ${S.ops.length ? `<div class="pair">${ses ? `<div><span>${ses.day === today() ? 'Ganho hoje' : 'Última sessão, ' + dShort(ses.day)}</span><b>${sgn(ses.g)}</b></div>` : ''}<div><span>Ganho este mês</span><b>${sgn(t.month)}</b></div><div><span>Ganho total</span><b>${g(t.gain, t.bought)}</b></div></div>` : ''}</div></header>${demoBar()}<div class="wrap">
      ${S.ops.length ? `<section><div class="hd"><h2>Evolução</h2><span class="mute" id="tip" aria-live="polite"></span></div><div class="chart"><svg id="line" role="img" aria-label="Valor da carteira e dinheiro investido nos últimos 12 meses"></svg></div><div class="leg"><span>Valor</span><span>Investido</span></div></section>` : ''}
      <section>${S.hold.length ? `<h2>Os teus ativos</h2>${qNote()}${S.hold.map(h => { const s = stats(h.id), p = priceAt(h.id, today()), u = unitsAt(h.id, today()); return `<div class="hold">${swipe(`<button class="row" data-a="hold" data-id="${esc(h.id)}"><span class="t"><b>${esc(h.name)}</b><span>${h.isin === CAF ? 'Com juros, já sem IRS' : h.isin === TOTAL ? (p ? 'Valor a ' + dShort(p.d) : '') : `${dec(u)} un.${p ? ` · ${dec(p.p)} € a ${dShort(p.d)}${p.live ? ', ' + new Date(p.u).toLocaleTimeString('pt-PT', {hour: '2-digit', minute: '2-digit'}) : ''}` : ''}`}</span></span><span class="amt">${eur(s.val)}<span class="${s.gain < 0 ? 'down' : 'up'}">${g(s.gain, s.bought)}</span></span></button>`, 'hold', h.id, h.name)}<div class="acts"><button data-a="${h.isin === CAF ? 'caf' : 'price'}" data-id="${esc(h.id)}">${h.isin === CAF ? 'Ver juros' : h.isin === TOTAL ? 'Atualizar valor' : h.isin ? 'Escrever preço' : 'Atualizar preço'}</button><button data-a="op" data-h="${esc(h.id)}">${byTotal(h.id) ? 'Reforçar ou levantar' : 'Comprar ou vender'}</button></div></div>`; }).join('')}<button class="btn alt" data-a="op" data-h="">Adicionar ativo</button>`
      : `<div class="empty"><h2>Acompanha o que investes</h2><p>Regista cada compra com o valor e o preço por unidade. A app calcula quanto estás a ganhar.</p><button class="btn" data-a="op">Registar primeira compra</button></div>`}<button class="btn alt" data-a="sim">Simular o futuro</button></section></div>`;
  }
};
function qNote() {
  const l = S.hold.filter(h => AUTO.some(a => a[0] === h.isin)); if (!l.length) return S.hold.some(h => !h.isin) && !S.demo ? '<p class="mute">Para o preço se atualizar sozinho, toca no ativo e escolhe a cotação automática, se existir.</p>' : '';
  const old = l.some(h => !Q[h.isin] || (dt(today()) - dt(Q[h.isin].last)) / 864e5 > 5);
  return `<p class="mute">${qFail ? 'Sem ligação às cotações. A mostrar o último preço guardado.' : old ? 'A cotação automática está parada há alguns dias. Podes escrever o preço à mão.' : 'Cotação automática, com algum atraso.'}</p>`;
}
function rows() {
  const f = q.trim().toLowerCase(), l = sorted(mTx(month, kind === 'all' ? '' : kind)).filter(t => !f || (t.c + ' ' + t.n + ' ' + inp(t.a)).toLowerCase().includes(f));
  let d = '';
  return l.map(t => (t.d !== d ? `<p class="day">${dName(d = t.d)}</p>` : '') + txRow(t, t.n ? t.c : t.k === 'in' ? 'Entrada' : 'Despesa')).join('') || `<div class="empty"><h2>Nada por aqui</h2><p>${f ? 'Nenhum movimento corresponde à procura.' : 'Ainda não há movimentos neste mês.'}</p></div>`;
}
function draw() {
  if (locked) return;
  view.innerHTML = V[tab]();
  $('#tabs').innerHTML = [['home', 'Início', 'home'], ['list', 'Movimentos', 'list'], 0, ['budget', 'Planos', 'target'], ['invest', 'Investir', 'trend']].map(t => t ? `<button data-a="tab" data-t="${t[0]}" ${t[0] === tab ? 'aria-current="page"' : ''}>${ic(t[2])}${t[1]}</button>` : `<button class="add" data-a="add" aria-label="${tab === 'invest' ? 'Registar compra ou venda' : 'Adicionar movimento'}">${ic('plus')}</button>`).join('');
  line();
}
function line() {
  const now = today(), first = S.ops.reduce((m, o) => o.d < m ? o.d : m, now).slice(0, 7);
  const pts = [];
  for (let m = addM(now.slice(0, 7), -11); m <= now.slice(0, 7); m = addM(m, 1)) if (m >= first) { const d = m === now.slice(0, 7) ? now : m + '-' + p2(lastDay(m)); pts.push([m, sum(S.hold, h => valueAt(h.id, d)), sum(S.hold, h => netAt(h.id, d))]); }
  plot($('#line'), $('#tip'), pts); plot($('#wealth'), $('#wtip'), wealthPts());
}
function plot(el, tip, pts) {
  if (!el) return;
  const W = el.clientWidth, H = 190, L = 6, R = W - 10, max = Math.max(1, ...pts.flatMap(p => [p[1], p[2]])) * 1.08, min = Math.min(0, ...pts.flatMap(p => [p[1], p[2]]));
  const x = i => pts.length < 2 ? (L + R) / 2 : L + i * (R - L) / (pts.length - 1), y = v => 160 - (v - min) / (max - min) * 150;
  const path = k => pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join('');
  const n = pts.length - 1, step = Math.max(1, Math.ceil(pts.length / 6));
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.innerHTML = `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/><path d="${path(1)}L${x(n)} ${y(0)}L${x(0)} ${y(0)}Z" fill="var(--act)" opacity=".1"/><path d="${path(2)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 5"/><path d="${path(1)}" fill="none" stroke="var(--act)" stroke-width="3" stroke-linejoin="round"/>
    ${pts.map((p, i) => (n - i) % step ? '' : `<text x="${x(i)}" y="184" font-size="13" fill="var(--mute)" text-anchor="${i === n && n ? 'end' : i || !n ? 'middle' : 'start'}">${mName(p[0], {month: 'short'})}</text>`).join('')}
    <line class="cx" y1="4" y2="160" stroke="var(--mute)"/><circle class="cp" r="5.5" fill="var(--act)" stroke="var(--bg)" stroke-width="2"/>`;
  const pick = i => { const p = pts[i], c = el.querySelector('.cx'), o = el.querySelector('.cp'); c.setAttribute('x1', x(i)); c.setAttribute('x2', x(i)); o.setAttribute('cx', x(i)); o.setAttribute('cy', y(p[1])); tip.textContent = `${mName(p[0], {month: 'short'})} ${p[0].slice(0, 4)}: ${eur(p[1])}`; };
  el.onpointermove = el.onpointerdown = e => pick(Math.max(0, Math.min(n, Math.round((e.clientX - el.getBoundingClientRect().left - L) / (R - L) * n))));
  pick(n);
}

/* ---------- folhas ---------- */
let submit = null, locked = false;
const head = t => `<div class="hd"><h2 id="sheet-title" tabindex="-1" autofocus>${t}</h2><button type="button" class="x" data-a="close" aria-label="Fechar">${ic('x')}</button></div>`;
function open(html, fn) { submit = fn; sheet.innerHTML = fn ? `<form novalidate autocomplete="off">${html}<p class="err" role="alert" hidden></p><button class="btn">Guardar</button><div id="extra"></div></form>` : `<div class="pad">${html}</div>`; fit(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const extra = h => { $('#extra').innerHTML = h; };
const autoSel = v => `<label class="f"><span>Tipo de investimento</span><select id="f-isin" name="isin">${[...AUTO.map(a => [a[0], a[1] + ', cotação automática']), [CAF, 'Certificados de Aforro Série F, juros automáticos'], [TOTAL, 'Outros certificados ou depósito'], ['', 'Outro, escrevo o preço à mão']].map(([i, n]) => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const moneyIn = (v, l) => `<label class="money"><input id="a" name="a" inputmode="decimal" placeholder="0,00" aria-label="${l}" value="${v}">€</label>`;
const field = (l, n, v = '', a = 'type="text"') => `<label class="f"><span>${l}</span><input id="f-${n}" name="${n}" value="${esc(v)}" ${a}></label>`;
const segs = (n, o, v) => `<div class="seg">${o.map(([k, l]) => `<button type="button" data-a="seg" data-n="${n}" data-k="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div><input type="hidden" name="${n}" value="${v}">`;
const need = (c, m) => { if (!c) throw m; };
const chips = (k, v) => cats(k).concat(v && !cats(k).some(c => c[0] === v) ? [[v, 'tag']] : []).map(([c, i]) => `<label><input type="radio" name="c" value="${esc(c)}" ${c === v ? 'checked' : ''}><span>${ic(i)}${esc(c)}</span></label>`).join('');

function txSheet(t) {
  const k = t?.k || 'out';
  open(head(t ? 'Editar movimento' : 'Novo movimento') + segs('k', [['out', 'Despesa'], ['in', 'Entrada']], k) + moneyIn(t ? inp(t.a) : '', 'Valor em euros') +
    `<div class="chips" id="chips" role="radiogroup" aria-label="Categoria">${chips(k, t?.c)}</div><div class="two">${field('Data', 'd', t?.d || lastDate, 'type="date"')}${field('Nota (opcional)', 'n', t?.n)}</div>${t ? '' : '<label class="ck">Repetir todos os meses<input type="checkbox" name="r"></label>'}`,
    f => {
      const a = Math.round(num(f.a, true) * 100);
      need(a > 0, 'Escreve um valor, por exemplo 12,50.'); need(f.c, 'Escolhe uma categoria.'); need(f.d, 'Escolhe a data.');
      const r = {id: t?.id || uid(), k: f.k, a, c: f.c, d: f.d, n: f.n.trim(), ...(t?.b && f.k === 'out' && {b: t.b, m: t.m})};
      put('tx', r); if (!t) lastDate = f.d;
      if (f.r) put('rec', {id: uid(), k: r.k, a, c: r.c, n: r.n, day: Number(f.d.slice(8)), next: addM(f.d.slice(0, 7), 1)});
      month = f.d.slice(0, 7); return t ? 'Movimento atualizado.' : 'Movimento guardado.';
    });
  if (t) extra(`<button type="button" class="btn bad" data-a="del" data-l="tx" data-id="${esc(t.id)}">Apagar movimento</button>`); else setTimeout(() => $('#a')?.focus(), 50);
}
function opSheet(o, h) {
  const hs = S.hold.map(x => [x.id, x.name]), hid = o?.h ?? h ?? hs[0]?.[0] ?? '', lp = hid && priceAt(hid, today()), fresh = AUTO.find(a => !S.hold.some(x => x.isin === a[0])) || ['', ''];
  open(head(o ? 'Editar operação' : 'Nova operação') + segs('k', [['b', 'Compra'], ['s', 'Venda']], o?.k || 'b') + moneyIn(o ? inp(cost(o)) : '', 'Valor total em euros') +
    (hs.length ? `<label class="f"><span>Ativo</span><select id="f-h" name="h">${hs.map(([i, n]) => `<option value="${esc(i)}" ${i === hid ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="" ${hid ? '' : 'selected'}>Novo ativo…</option></select></label>` : '<input type="hidden" name="h" value="">') +
    `<div id="nw" ${hid ? 'hidden' : ''}>${autoSel(fresh[0])}${field('Nome do ativo', 'name', fresh[1], 'type="text" placeholder="Ex.: S&P 500 (VUAA)"')}</div>` +
    `<div class="two" id="pd">${field('Preço por unidade (€)', 'p', o ? String(o.p).replace('.', ',') : lp ? String(lp.p).replace('.', ',') : '', 'inputmode="decimal" placeholder="0,00"')}${field('Data', 'd', o?.d || today(), 'type="date"')}</div><p class="mute" id="calc" style="margin-top:12px"></p>
    <label class="ck">Contar no saldo disponível<input type="checkbox" name="cash" ${!o || o.cash ? 'checked' : ''}></label>`,
    f => {
      const a = num(f.a, true), ki = f.h ? isinOf(f.h) : f.isin, p = ki === CAF ? 1 : ki !== TOTAL ? num(f.p) : o && f.h === o.h && f.d === o.d ? o.p : (f.h && priceAt(f.h, f.d || today())?.p) || 1; let id = f.h;
      need(a > 0, 'Escreve o valor total da operação.'); need(p > 0, 'Escreve o preço por unidade.'); need(f.d, 'Escolhe a data.'); need(f.d <= today(), 'A data não pode ser no futuro.');
      need(id || f.name.trim(), 'Escreve o nome do ativo.');
      const qn = o && p === o.p && Math.round(a * 100) === cost(o) ? o.q : a / p;
      const nid = id || uid(), r = {id: o?.id || uid(), h: nid, k: f.k, d: f.d, q: qn, p, cash: !!f.cash};
      need(ki !== CAF || f.d >= '2023-06-05', 'A Série F só existe desde 5 de junho de 2023. Confirma a data ou escolhe outro tipo.');
      // Nenhuma data pode ficar com unidades negativas.
      const all = [...S.ops.filter(x => x.id !== r.id), r];
      for (const hh of new Set([nid, o?.h])) need(!hh || !overdrawn(hh === nid ? ki : isinOf(hh), all.filter(x => x.h === hh)), ki === CAF ? 'Não tinhas esse valor nos certificados nessa data.' : 'Não tinhas unidades suficientes para essa venda.');
      if (!id) put('hold', {id: nid, name: f.name.trim(), isin: f.isin});
      put('ops', r); return o ? 'Operação atualizada.' : 'Operação guardada.';
    });
  $('#f-p').dataset.auto = o ? '' : '1'; suggest(); calc();
  if (o) extra(`<button type="button" class="btn bad" data-a="del" data-l="ops" data-id="${esc(o.id)}">Apagar operação</button>`);
}
// Sugere o preço do dia escolhido, enquanto a pessoa não escrever o seu.
function suggest() {
  const p = $('#f-p'), h = sheet.querySelector('[name=h]'), d = $('#f-d')?.value; if (!p?.dataset.auto || !h || !d) return;
  const x = h.value ? priceAt(h.value, d) : quote($('#f-isin').value, d); p.value = x ? String(x.p).replace('.', ',') : '';
}
const fit = () => { const a = $('#a'); if (a) a.style.width = Math.max(4, a.value.length) * .56 + .25 + 'em'; };
const isTotal = () => { const h = sheet.querySelector('[name=h]'); return h?.value ? byTotal(h.value) : [TOTAL, CAF].includes($('#f-isin')?.value); };
const calc = () => { fit(); const c = $('#calc'); if (!c) return; const T = isTotal(); $('#f-p').closest('label').hidden = T; $('#pd').classList.toggle('two', !T); if (T) { const h = sheet.querySelector('[name=h]').value; if ((h ? isinOf(h) : $('#f-isin').value) === CAF) { c.textContent = 'Regista cada subscrição em separado, com a data certa. Os juros são calculados a partir dela.'; return; } c.textContent = 'Escreve o dinheiro que lá puseste. Os juros entram depois, em «Atualizar valor».'; return; } const a = num($('#a').value, true), p = num($('#f-p').value); c.textContent = a > 0 && p > 0 ? `Equivale a ${dec(a / p)} unidades. Confirma o preço que pagaste na corretora.` : 'As unidades são calculadas a partir do valor e do preço.'; };
function holdSheet(h) {
  const l = sorted(S.ops.filter(o => o.h === h.id));
  open(head(esc(h.name)) + field('Nome', 'name', h.name) + autoSel(h.isin || ''), f => { need(f.name.trim(), 'Escreve um nome.'); need(f.isin !== CAF || S.ops.every(o => o.h !== h.id || o.d >= '2023-06-05'), 'Há operações anteriores a junho de 2023, por isso não pode ser Série F.'); put('hold', {...h, name: f.name.trim(), isin: f.isin}); return 'Ativo atualizado.'; });
  extra(`<section><h2>Operações</h2>${l.map(o => `<button type="button" class="row" data-a="op-edit" data-id="${esc(o.id)}"><span class="t"><b>${byTotal(h.id) ? (o.k === 's' ? 'Levantamento' : 'Reforço') : o.k === 's' ? 'Venda' : 'Compra'}</b><span>${dt(o.d).toLocaleDateString('pt-PT')}${byTotal(h.id) ? '' : ` · ${dec(o.q)} un. a ${dec(o.p)} €`}</span></span><span class="amt">${eur(cost(o))}</span></button>`).join('') || '<p class="mute">Sem operações.</p>'}</section><button type="button" class="btn bad" data-a="del-hold" data-id="${esc(h.id)}">Apagar ativo</button>`);
}
// Um bloco por ativo; sem nenhum ETF registado, junta um de exemplo a zero.
function simList() {
  const t = today(), l = S.hold.map(h => { const etf = AUTO.some(a => a[0] === h.isin), caf = h.isin === CAF; return {id: h.id, name: h.name, val: valueAt(h.id, t), etf: etf || !h.isin, caf, m: etf ? 200 : 0, r: caf ? Math.round((fBase(t.slice(0, 7)) + .25) * 7.2) / 10 : h.isin === TOTAL ? 2 : 7}; });
  if (!l.some(x => x.etf)) l.unshift({id: 'etf', name: 'ETF S&P 500', val: 0, etf: true, m: 200, r: 7});
  return l;
}
function simulate() {
  const y = Number($('#f-y').value), L = simList(), mem = {}, T = {end: 0, put: 0}; let bad = false;
  const r0 = v => Math.round(v).toLocaleString('pt-PT', {useGrouping: 'always'}) + ' €';
  $('#yl').textContent = y === 1 ? '1 ano' : y + ' anos';
  L.forEach((x, i) => {
    const c = num($('#f-c' + i).value, true), m = num($('#f-m' + i).value, true), r = num($('#f-r' + i).value), o = $('#so' + i);
    sheet.querySelectorAll(`[data-a=rate][data-i="${i}"]`).forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.k) === r));
    if (!(c >= 0 && m >= 0 && r >= 0 && r <= 30)) { bad = true; o.innerHTML = '<p class="err">Preenche os três valores, nem que seja com 0. A taxa vai até 30.</p>'; return; }
    const end = Math.round(future(c, m, y, r / 100)), put = Math.round(c + m * y * 12); T.end += end; T.put += put; mem[x.id] = {m, r};
    o.innerHTML = `<p><span>Daqui a ${y === 1 ? '1 ano' : y + ' anos'}</span><b>${r0(end)}</b></p><p class="mute"><span>${r0(put)} teus</span><span>${r0(end - put)} de ganhos</span></p>`;
  });
  $('#simout').innerHTML = bad ? '<p class="mute">O total aparece quando todos os valores estiverem preenchidos.</p>' : `<p class="big s">${r0(T.end)}</p><p>${r0(T.put)} teus e ${r0(T.end - T.put)} de ganhos</p>`;
  if (!bad) { S.sim = {y, a: mem}; save(); }
}
/* ---------- PIN ---------- */
// Bloqueia o ecrã; não cifra os dados. Fica só neste aparelho, fora das cópias.
const PKEY = 'carteira-pin';
let mode = '', typed = '', firstPin = '', hiddenAt = 0, busy = false;
const pinData = () => { try { const p = JSON.parse(localStorage.getItem(PKEY)); return p?.h ? p : null; } catch { return null; } };
async function hash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return [...new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000}, k, 256))].map(b => b.toString(16).padStart(2, '0')).join('');
}
function keypad(m, msg = '') {
  mode = m; typed = ''; const el = $('#lock');
  if (m === 'open') { locked = true; view.innerHTML = ''; if (sheet.open) sheet.close(); $('#toast').hidden = true; }
  const t = {open: 'Escreve o teu PIN', off: 'Escreve o PIN atual', new: 'Escolhe um PIN de 4 números', again: 'Repete o PIN'}[m];
  el.innerHTML = `<div><h1>${t}</h1><p class="dots" aria-hidden="true">${'<i></i>'.repeat(4)}</p><p class="msg" role="alert">${msg}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-a="key" data-k="${k}">${k}</button>`).join('')}<button class="txt" data-a="${m === 'open' ? 'forgot' : 'key'}" data-k="esc">${m === 'open' ? 'Esqueci-me' : 'Cancelar'}</button><button data-a="key" data-k="0">0</button><button class="txt" data-a="key" data-k="del">Apagar</button></div></div>`;
  el.hidden = false; view.inert = $('#tabs').inert = true;
}
function unlock() { locked = false; mode = ''; sheet.dispatchEvent(new Event('close')); $('#lock').hidden = true; $('#lock').innerHTML = ''; view.inert = $('#tabs').inert = false; draw(); }
async function press(k) {
  if (busy || !mode) return;
  if (k === 'esc') return unlock();
  typed = k === 'del' ? typed.slice(0, -1) : (typed + k).slice(0, 4);
  document.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i < typed.length));
  if (typed.length < 4) return;
  busy = true;
  try {
    if (mode === 'new') { firstPin = typed; keypad('again'); }
    else if (mode === 'again') {
      if (typed !== firstPin) return keypad('new', 'Os dois PIN não são iguais. Tenta outra vez.');
      const s = uid() + uid(), h = await hash(typed, s); localStorage.setItem(PKEY, JSON.stringify({s, h, n: 0, w: 0})); unlock(); toast('PIN ativado.');
    } else {
      const p = pinData(); if (!p) return unlock();
      if (Date.now() < p.w) return keypad(mode, `Espera ${Math.ceil((p.w - Date.now()) / 1000)} segundos.`);
      if (await hash(typed, p.s) === p.h) { const off = mode === 'off'; if (off) localStorage.removeItem(PKEY); else localStorage.setItem(PKEY, JSON.stringify({...p, n: 0, w: 0})); unlock(); if (off) toast('PIN desativado.'); }
      else { p.n = (p.n || 0) + 1; if (p.n % 5 === 0) p.w = Date.now() + 30000; localStorage.setItem(PKEY, JSON.stringify(p)); keypad(mode, p.n % 5 === 0 ? 'Muitas tentativas. Espera 30 segundos.' : 'PIN errado.'); }
    }
  } catch { unlockFail(); } finally { busy = false; }
}
const unlockFail = () => { if (mode === 'open') keypad('open', 'Não foi possível verificar o PIN. Tenta outra vez.'); else { unlock(); toast('Não foi possível guardar o PIN.'); } };
document.addEventListener('keydown', e => { if (mode && !sheet.open) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); } });

function settings() {
  open(head('Definições') + `<button class="row" data-a="open"><span class="t"><b>Saldo inicial</b><span>O que tinhas antes do primeiro registo</span></span><span class="amt">${eur(S.open)}</span></button>
    <button class="row" data-a="newcat"><span class="t"><b>Nova categoria de despesa</b><span>${esc(S.cats.join(', ') || 'Junta uma às que já existem')}</span></span>${ic('plus')}</button>
    <button class="row" data-a="${pinData() ? 'pin-off' : 'pin'}"><span class="t"><b>PIN ao abrir</b><span>${pinData() ? 'Ativo. Toca para desativar' : 'Pede 4 números para entrar'}</span></span><span class="amt">${pinData() ? 'Ligado' : 'Desligado'}</span></button>
    <section><h2>Todos os meses</h2>${S.rec.map(r => `<div class="row"><span class="t"><b>${esc(r.n || r.c)}</b><span>Dia ${r.day} · ${sgn(r.k === 'in' ? r.a : -r.a)}</span></span><button class="lk" data-a="del" data-l="rec" data-id="${esc(r.id)}">Parar</button></div>`).join('') || '<p class="mute">Ativa «Repetir todos os meses» ao criar um movimento.</p>'}</section>
    <section><h2>Cópia de segurança</h2><p class="mute">Os dados estão só neste aparelho. Se apagares a app, perdes o que não tiveres exportado.</p>
    <button class="btn" data-a="export">Exportar cópia</button><button class="btn alt" data-a="csv">Exportar movimentos para Excel (CSV)</button><button class="btn alt" data-a="import">Importar cópia</button><button class="btn bad" data-a="wipe">Apagar todos os dados</button></section><p class="mute" style="text-align:center">Versão ${VERSION}</p>`);
}
const confirmSheet = (t, m, b, a) => open(head(t) + `<p>${m}</p><button class="btn" data-a="${a}">${b}</button><button class="btn alt" data-a="close">Cancelar</button>`);
async function give(name, text, type) {
  const file = new File([text], name, {type});
  try { if (navigator.canShare?.({files: [file]})) return void await navigator.share({files: [file]}); } catch (e) { if (e.name === 'AbortError') return; }
  if (DEMO) return toast('Exportar só funciona na app instalada.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const cell = s => '"' + String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
let rmId = '', incoming = null, tt = 0, undo = null;
function toast(m, b, fn) {
  const t = $('#toast'); clearTimeout(tt); undo = fn; t.textContent = m;
  if (b) { const x = document.createElement('button'); x.textContent = b; x.dataset.a = 'undo'; t.append(x); } else t.style.paddingRight = '18px';
  if (b) t.style.paddingRight = ''; t.hidden = false; tt = setTimeout(() => { t.hidden = true; }, b ? 6000 : 3000);
}

const A = {
  tab(d) { tab = d.t; month = tab === 'home' || tab === 'list' ? month : today().slice(0, 7); draw(); scrollTo(0, 0); },
  add() { tab === 'invest' ? opSheet() : txSheet(); }, settings, close() { sheet.close(); },
  month(d) { month = d.m; draw(); }, m(d) { month = addM(month, Number(d.n)); draw(); },
  kind(d) { kind = d.k; draw(); }, cat(d) { q = d.c; kind = 'out'; tab = 'list'; draw(); scrollTo(0, 0); },
  tx(d) { txSheet(S.tx.find(t => t.id === d.id)); }, op(d) { opSheet(null, d.h); }, 'op-edit'(d) { opSheet(S.ops.find(o => o.id === d.id)); }, hold(d) { holdSheet(S.hold.find(h => h.id === d.id)); },
  seg(d, b) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); sheet.querySelector(`[name="${d.n}"]`).value = d.k; if ($('#chips')) $('#chips').innerHTML = chips(d.k); },
  price(d) {
    const h = S.hold.find(x => x.id === d.id), p = priceAt(h.id, today()), un = unitsAt(h.id, today());
    if (h.isin === TOTAL) {
      if (un <= 1e-6) return toast('Regista primeiro quanto lá puseste.');
      return open(head('Atualizar valor') + `<p class="mute">${esc(h.name)}. Quanto vale ao todo, já com os juros?</p>` + moneyIn(inp(valueAt(h.id, today())), 'Valor atual em euros'), f => {
        const v = num(f.a, true); need(v > 0, 'Escreve o valor atual, por exemplo 1025,40.'); const t = today(), old = S.prices.find(x => x.h === h.id && x.d === t);
        put('prices', {id: old?.id || uid(), h: h.id, d: t, p: v / un}); return 'Valor atualizado.';
      });
    }
    open(head('Atualizar preço') + `<p class="mute">${esc(h.name)}</p>` + field('Preço atual por unidade (€)', 'p', p ? String(p.p).replace('.', ',') : '', 'inputmode="decimal"'), f => {
      const v = num(f.p); need(v > 0, 'Escreve o preço atual.'); const t = today(), old = S.prices.find(x => x.h === h.id && x.d === t);
      put('prices', {id: old?.id || uid(), h: h.id, d: t, p: v}); return 'Preço atualizado.';
    });
  },
  goal(d) {
    const g = S.goals.find(x => x.id === d.id);
    open(head(g ? 'Editar objetivo' : 'Novo objetivo') + moneyIn(g ? inp(g.a) : '', 'Valor do objetivo em euros') + field('Nome', 'n', g?.n, 'type="text" placeholder="Ex.: Férias"') + (g ? '' : field('Já tens reservado (€, opcional)', 's', '', 'inputmode="decimal" placeholder="0,00"')) + field('Até quando (opcional)', 'by', g?.by, 'type="month"'), f => {
      const a = Math.round(num(f.a, true) * 100), sv = g ? g.s : f.s.trim() ? Math.round(num(f.s, true) * 100) : 0;
      need(a > 0, 'Escreve quanto queres juntar.'); need(f.n.trim(), 'Escreve o nome do objetivo.'); need(sv >= 0, 'Escreve quanto já tens reservado, por exemplo 50.'); need(!f.by || /^\d{4}-\d\d$/.test(f.by), 'A data tem de ter o formato 2027-07.'); need(!f.by || f.by >= today().slice(0, 7), 'Escolhe um mês a partir de agora.');
      put('goals', {id: g?.id || uid(), n: f.n.trim(), a, s: sv, by: f.by}); return g ? 'Objetivo atualizado.' : 'Objetivo criado.';
    });
    if (g) extra(`<button type="button" class="btn bad" data-a="del" data-l="goals" data-id="${esc(g.id)}">Apagar objetivo</button>`);
  },
  save(d) {
    const g = S.goals.find(x => x.id === d.id), up = d.w === '1';
    open(head(up ? 'Reservar dinheiro' : 'Libertar dinheiro') + `<p class="mute">${esc(g.n)}. ${up ? `Tens ${eur(Math.max(0, cashNow() - reserved()))} livres.` : `Tens ${eur(g.s)} reservados.`} O saldo não muda.</p>` + moneyIn('', 'Valor em euros'), f => {
      const a = Math.round(num(f.a, true) * 100); need(a > 0, 'Escreve um valor, por exemplo 50.'); need(up || a <= g.s, 'Não tens tanto reservado neste objetivo.'); need(!up || a <= cashNow() - reserved(), 'Não tens tanto dinheiro livre.');
      put('goals', {...g, s: g.s + (up ? a : -a)}); return up ? 'Dinheiro reservado.' : 'Dinheiro libertado.';
    });
  },
  sim() {
    const v = S.sim || {}, L = simList();
    open(head('Simular o futuro') + `<label class="f"><span>Durante <b id="yl"></b></span><input id="f-y" type="range" min="1" max="40" value="${v.y || 20}"></label>` +
      L.map((x, i) => { const o = v.a?.[x.id] || {}; return `<section class="simb"><h2>${esc(x.name)}</h2><div class="three">${field('Já tens (€)', 'c' + i, inp(x.val), 'inputmode="decimal"')}${field('Por mês (€)', 'm' + i, String(o.m ?? x.m).replace('.', ','), 'inputmode="decimal"')}${field('% ao ano', 'r' + i, String(o.r ?? x.r).replace('.', ','), 'inputmode="decimal"')}</div>
        ${x.etf ? `<div class="seg">${[['4', 'Fraco 4%'], ['7', 'Médio 7%'], ['10', 'Bom 10%']].map(([k, l]) => `<button type="button" data-a="rate" data-i="${i}" data-k="${k}">${l}</button>`).join('')}</div>` : ''}<div id="so${i}" class="simr" aria-live="polite"></div></section>`; }).join('') +
      `<section class="simt"><h2>Total</h2><div id="simout" aria-live="polite"></div></section><p class="mute" style="margin-top:14px">São estimativas com uma subida igual todos os anos. Na realidade o ETF sobe e desce, e podes perder dinheiro. Os 28% de imposto sobre o lucro do ETF, quando venderes, e a inflação não estão descontados. ${L.some(x => x.caf) ? 'Nos certificados, a taxa sugerida já é sem IRS. A Série F dura 15 anos: daí em diante, conta como se voltasses a aplicar à mesma taxa.' : ''}</p>`); simulate();
  },
  rate(d) { $('#f-r' + d.i).value = d.k; simulate(); },
  pin() { sheet.close(); keypad('new'); },
  'pin-off'() { sheet.close(); keypad('off'); },
  key(d) { press(d.k); },
  forgot() { confirmSheet('Esqueceste-te do PIN?', 'Por segurança, só é possível entrar apagando os dados deste aparelho. Depois podes importar a tua última cópia de segurança.', 'Apagar dados e entrar', 'forgot2'); },
  forgot2() { sheet.close(); try { localStorage.removeItem(PKEY); } catch {} broken = false; S = blank(); save(); unlock(); },
  bill(d) {
    const b = S.bills.find(x => x.id === d.id), ym = today().slice(0, 7), from = b?.from || ym;
    const ms = [...new Set([from, ym, addM(ym, 1)])].sort();
    open(head(b ? 'Editar conta' : 'Nova conta a pagar') + moneyIn(b ? inp(b.a) : '', 'Valor mensal em euros') + field('Nome', 'n', b?.n, 'type="text" placeholder="Ex.: Propinas"') +
      `<div class="two">${field('Pagar até ao dia', 'day', b?.day || '', 'inputmode="numeric" placeholder="1 a 31"')}<label class="f"><span>Primeiro mês</span><select id="f-from" name="from">${ms.map(m => `<option value="${m}" ${m === from ? 'selected' : ''}>${mName(m)}</option>`).join('')}</select></label></div>` +
      field('Último mês (opcional)', 'to', b?.to, 'type="month"') + `<p class="mute" style="margin:14px 0 6px">Categoria</p><div class="chips" role="radiogroup" aria-label="Categoria">${chips('out', b?.c || 'Educação')}</div>`,
      f => {
        const a = Math.round(num(f.a, true) * 100), day = Number(f.day);
        need(a > 0, 'Escreve o valor, por exemplo 190.'); need(f.n.trim(), 'Escreve o nome da conta.'); need(Number.isInteger(day) && day >= 1 && day <= 31, 'Escreve um dia de 1 a 31.');
        need(!f.to || /^\d{4}-\d\d$/.test(f.to), 'O último mês tem de ter o formato 2027-06.'); need(!f.to || f.to >= f.from, 'O último mês não pode ser antes do primeiro.');
        put('bills', {id: b?.id || uid(), n: f.n.trim(), a, c: f.c, day, from: f.from, to: f.to}); return b ? 'Conta atualizada.' : 'Conta guardada.';
      });
    if (b) extra(`<button type="button" class="btn bad" data-a="del" data-l="bills" data-id="${esc(b.id)}">Apagar conta</button>`);
  },
  pay(d) {
    const b = S.bills.find(x => x.id === d.id), tx = S.tx.find(x => x.b === b.id && x.m === d.m);
    if (tx) undoable('Voltou a ficar por pagar.', () => del('tx', tx.id));
    else undoable('Pago. Despesa registada.', () => put('tx', {id: uid(), k: 'out', a: b.a, c: b.c, d: today(), n: b.n, b: b.id, m: d.m}));
  },
  caf(d) {
    const t = today(), l = lots(S.ops.filter(o => o.h === d.id), t).l, two = x => x.toFixed(3).replace('.', ',') + '%';
    open(head('Juros da Série F') + (l.map(x => { const b = fBase(fDue(x.d, x.k).slice(0, 7)), pr = fPrize(x.k), v = x.un * x.v, end = x.k >= 60;
      return `<section><h2>${dt(x.d).toLocaleDateString('pt-PT')}</h2><dl><div><dt>Vale agora</dt><dd>${eur(Math.round(v))}</dd></div><div><dt>Juros recebidos</dt><dd class="up">${sgn(Math.round(v - x.un))}</dd></div>${end ? '<div><dt>Prazo</dt><dd>Terminou, 15 anos</dd></div>' : `<div><dt>Taxa deste trimestre</dt><dd>${two(b + pr)} brutos<br>${two((b + pr) * .72)} limpos</dd></div><div><dt>Próximos juros</dt><dd>${sgn(Math.round(v * fNet(x.d, x.k)))}<br>a ${dt(fDue(x.d, x.k + 1)).toLocaleDateString('pt-PT')}</dd></div>`}</dl></section>`; }).join('') || '<p class="mute">Ainda não há subscrições.</p>') + '<p class="mute" style="margin-top:18px">Cálculo com as taxas do IGCP e 28% de IRS. Pode diferir uns cêntimos do AforroNet, que é o valor oficial.</p>');
  },
  budget(d) {
    const c = d.c, free = cats('out').filter(x => !S.budgets[x[0]]);
    open(head(c ? esc(c) : 'Novo limite') + moneyIn(c ? inp(S.budgets[c]) : '', 'Limite mensal em euros') + (c ? '' : `<div class="chips" role="radiogroup" aria-label="Categoria">${free.map(([n, i]) => `<label><input type="radio" name="c" value="${esc(n)}"><span>${ic(i)}${esc(n)}</span></label>`).join('')}</div>`),
      f => { const a = Math.round(num(f.a, true) * 100), k = c || f.c; need(a > 0, 'Escreve o limite mensal.'); need(k, 'Escolhe uma categoria.'); S.budgets[k] = a; return 'Limite guardado.'; });
    if (c) extra(`<button type="button" class="btn bad" data-a="del-budget" data-c="${esc(c)}">Apagar limite</button>`);
  },
  'del-budget'(d) { sheet.close(); undoable('Limite apagado.', () => { delete S.budgets[d.c]; }); },
  del(d) {
    if (d.l === 'ops') { const o = S.ops.find(x => x.id === d.id), rest = S.ops.filter(x => x.id !== d.id && x.h === o.h); if (overdrawn(isinOf(o.h), rest)) { const e = sheet.querySelector('.err'); e.textContent = 'Apaga primeiro a venda que usa estas unidades.'; e.hidden = false; return; } }
    sheet.close(); undoable({tx: 'Movimento apagado.', ops: 'Operação apagada.', rec: 'Já não se repete.', goals: 'Objetivo apagado. O dinheiro ficou livre.', bills: 'Conta apagada. Os pagamentos já feitos mantêm-se.'}[d.l], () => del(d.l, d.id));
  },
  rm(d) {
    if (d.l === 'budget') return A['del-budget']({c: d.id});
    if (d.l !== 'hold') return A.del(d);
    const v = valueAt(d.id, today()), h = S.hold.find(x => x.id === d.id); if (v <= 0) return A['del-hold'](d);
    rmId = d.id; confirmSheet(`Apagar ${esc(h.name)}?`, `Ainda vale ${eur(v)}. São apagadas também todas as operações deste ativo, como se nunca tivessem existido.`, 'Apagar ativo', 'rm-hold');
  },
  'rm-hold'() { A['del-hold']({id: rmId}); },
  'del-hold'(d) { sheet.close(); undoable('Ativo apagado.', () => { for (const l of ['ops', 'prices']) S[l].filter(o => o.h === d.id).forEach(o => del(l, o.id)); del('hold', d.id); }); },
  open() { open(head('Saldo inicial') + `<p class="mute">Quanto dinheiro tinhas antes do primeiro registo na app.</p>` + moneyIn(S.open ? inp(S.open) : '', 'Saldo inicial em euros'), f => { const a = num(f.a, true); need(a >= 0, 'Escreve o saldo, por exemplo 850,00.'); S.open = Math.round(a * 100); return 'Saldo guardado.'; }); },
  newcat() { open(head('Nova categoria') + field('Nome', 'n'), f => { const n = f.n.trim(); need(n, 'Escreve um nome.'); need(!cats('out').some(c => c[0].toLowerCase() === n.toLowerCase()), 'Essa categoria já existe.'); S.cats.push(n); return 'Categoria criada.'; }); },
  undo() { $('#toast').hidden = true; undo?.(); },
  demo() { if (isNew()) undoable('Dados de exemplo carregados.', () => { S = sample(); }); }, 'clear-demo'() { undoable('Dados de exemplo removidos.', () => { S = blank(); }); },
  wipe() { confirmSheet('Apagar tudo?', 'Todos os movimentos, orçamentos e investimentos deste aparelho são apagados. Exporta uma cópia antes, se os quiseres guardar.', 'Apagar tudo', 'wipe2'); },
  wipe2() { sheet.close(); broken = false; undoable('Dados apagados.', () => { S = blank(); }); },
  export() { give(`carteira-${today()}.json`, JSON.stringify(S), 'application/json'); },
  csv() { give(`movimentos-${today()}.csv`, '\ufeffData;Tipo;Categoria;Nota;Valor\r\n' + sorted(S.tx).map(t => [t.d, t.k === 'in' ? 'Entrada' : 'Despesa', cell(t.c), cell(t.n), (t.k === 'in' ? '' : '-') + inp(t.a)].join(';')).join('\r\n'), 'text/csv'); },
  import() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { try { incoming = check(JSON.parse(await i.files[0].text())); confirmSheet('Importar cópia?', `A cópia tem ${incoming.tx.length} movimentos e ${incoming.ops.length} operações. Substitui tudo o que está agora na app.`, 'Substituir', 'import2'); } catch { toast('Esse ficheiro não é uma cópia da Carteira.'); sheet.close(); } };
    i.click();
  },
  import2() { sheet.close(); broken = false; undoable('Cópia importada.', () => { S = incoming; }); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset, b); else if (e.target === sheet) sheet.close(); });
document.addEventListener('input', e => {
  if (e.target.id === 'q') { q = e.target.value; $('#rows').innerHTML = rows(); }
  if (e.target.id === 'f-h') { $('#nw').hidden = !!e.target.value; $('#f-p').dataset.auto = '1'; }
  if (e.target.id === 'f-isin' && $('#nw')) { const n = $('#f-name'), v = KINDS.find(a => a[0] === e.target.value); if (!n.value || KINDS.some(a => a[1] === n.value)) n.value = v ? v[1] : ''; $('#f-p').dataset.auto = '1'; }
  if (e.target.id === 'f-p') e.target.dataset.auto = ''; else if (['f-h', 'f-isin', 'f-d'].includes(e.target.id)) suggest();
  if ($('#simout')) return simulate();
  const er = sheet.querySelector('.err'); if (er) er.hidden = true;
  calc();
});
sheet.addEventListener('submit', e => {
  e.preventDefault(); const err = sheet.querySelector('.err');
  try { const m = submit(Object.fromEntries(new FormData(e.target))); save(); sheet.close(); draw(); toast(m); }
  catch (x) { if (typeof x !== 'string') throw x; err.textContent = x; err.hidden = false; err.scrollIntoView({block: 'nearest'}); }
});

/* ---------- exemplo ---------- */
function sample() {
  const s = blank(), now = today(), ym = now.slice(0, 7); let u = 1; s.demo = true; s.open = 64000;
  const add = (m, d, k, c, a, n) => { const x = m + '-' + p2(d); if (x <= now) s.tx.push({id: uid(), u: u++, k, a: Math.round(a * 100), c, d: x, n}); };
  s.hold.push({id: 'sp500', u: 1, name: 'ETF S&P 500'});
  const px = [92.4, 94.1, 93.2, 96.8, 98.9, 97.6, 101.3, 104.2];
  px.forEach((p, i) => {
    const m = addM(ym, i - 7), w = [0, 14, -9, 22, 6, -12, 17, 3][i];
    add(m, 1, 'in', 'Salário', 1280, ''); add(m, 1, 'out', 'Casa', 420, 'Renda'); add(m, 2, 'out', 'Subscrições', 17.98, 'Spotify e Netflix'); add(m, 4, 'out', 'Supermercado', 58.3 + w, 'Continente');
    add(m, 6, 'out', 'Transportes', 40, 'Passe'); add(m, 8, 'out', 'Contas', 47.6 + w / 2, 'Luz e água'); add(m, 10, 'out', 'Restaurantes', 24.5 + w, 'Jantar'); add(m, 13, 'out', 'Supermercado', 43.15 - w, 'Lidl');
    if (i % 2) add(m, 15, 'in', 'Extra', 140 + w * 3, 'Trabalho extra'); add(m, 17, 'out', 'Lazer', 31 + w, 'Concerto'); add(m, 20, 'out', 'Compras', 52.9 + w * 2, 'Roupa'); add(m, 23, 'out', 'Restaurantes', 13.8, 'Almoço');
    if (m + '-05' <= now) s.ops.push({id: uid(), u: u++, h: 'sp500', k: 'b', d: m + '-05', q: 200 / p, p, cash: true});
  });
  s.prices.push({id: uid(), u: u++, h: 'sp500', d: now, p: 105.6});
  s.bills.push({id: 'propinas', u: 1, n: 'Propinas', a: 19000, c: 'Educação', day: 8, from: ym, to: ''});
  s.goals.push({id: 'ferias', u: 1, n: 'Férias', a: 100000, s: 35000, by: addM(ym, 7)});
  s.budgets = {Supermercado: 15000, Restaurantes: 4000, Lazer: 5000, Compras: 6000};
  return s;
}

/* ---------- cotações ---------- */
function takeQ(o) {
  if (o?.v !== 1) throw Error('formato');
  const D = /^\d{4}-\d\d-\d\d$/, n = {...Q};
  for (const [isin] of AUTO) {
    const q = o.q?.[isin]; if (!q || !(q.t > 0) || (Q[isin] && q.t < Q[isin].t)) continue;
    const h = {...Q[isin]?.h}; for (const [d, p] of Object.entries(q.h || {})) if (D.test(d) && Number.isFinite(p) && p > 0) h[d] = p;
    const last = Object.keys(h).sort().pop(); if (last) n[isin] = {t: q.t, h, last};
  }
  Q = n;
  for (const [m, v] of Object.entries(o.f || {})) if (/^\d{4}-\d\d$/.test(m) && Number.isFinite(v) && v >= 0 && v <= 2.5) FNEW[m] = v;
}
async function quotes() {
  if (Date.now() - qLast < 240000 || !S.hold.some(h => h.isin) && Object.keys(Q).length && Date.now() - qLast < 3600000) return;
  qLast = Date.now(); const was = JSON.stringify([Q, FNEW]) + qFail;
  try {
    const r = await fetch(QURL, {cache: 'no-cache', signal: AbortSignal.timeout?.(15000)}); if (!r.ok) throw Error(r.status);
    takeQ(await r.json()); qFail = false; try { localStorage.setItem(QKEY, JSON.stringify({v: 1, q: Q, f: FNEW})); } catch {}
  } catch { qFail = true; qLast = Date.now() - 180000; }
  if (JSON.stringify([Q, FNEW]) + qFail !== was) { if (sheet.open) stale = true; else if (tab === 'home' || tab === 'invest') draw(); }
}
sheet.addEventListener('close', () => { if (stale) { stale = false; draw(); } });

/* ---------- arranque ---------- */
try { takeQ(JSON.parse(localStorage.getItem(QKEY))); } catch {}
load(); recurring(); if (pinData()) keypad('open'); else draw();
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (pinData() && !locked && Date.now() - hiddenAt > 60000) keypad('open'); });
let day = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden) quotes(); });
if (!DEMO) { quotes(); setInterval(() => { if (!document.hidden) quotes(); }, 60000); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== today()) { day = lastDate = today(); month = day.slice(0, 7); recurring(); if (!sheet.open) draw(); } });
const ro = new ResizeObserver(line); ro.observe(view);
if (!DEMO && 'serviceWorker' in navigator) { 
  // Quando chega uma versão nova, recarrega logo (ou ao fechar a folha aberta, para não perder o que se está a escrever).
  const sw = navigator.serviceWorker, had = !!sw.controller; let pending = false;
  const reload = () => { if (sheet.open || mode) pending = true; else location.reload(); };
  sw.addEventListener('controllerchange', () => { if (had) reload(); });
  sheet.addEventListener('close', () => { if (pending) setTimeout(reload, 1500); });
  sw.register('sw.js', {updateViaCache: 'none'}).then(g => document.addEventListener('visibilitychange', () => { if (!document.hidden) g.update().catch(() => {}); })).catch(() => {});
  navigator.storage?.persist?.().catch(() => {}); }
}
