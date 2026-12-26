// Vai buscar as cotações dos ETFs em euros e escreve cotacoes.json. Corre no GitHub Actions.
// Para juntar um ETF: acrescentar o ISIN e o código no Yahoo Finance (de uma bolsa em EUR).
import {writeFile, mkdir} from 'node:fs/promises';
const ETFS = {IE00BFMXXD54: ['VUAA.DE', 'VUAA.MI']};
const day = (s, tz) => new Intl.DateTimeFormat('sv-SE', {timeZone: tz}).format(new Date(s * 1000));
const wait = ms => new Promise(r => setTimeout(r, ms));

// Dias que faltam no histórico diário: usa a última hora negociada desse dia.
async function fill(sym, h) {
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=1y&interval=1h`, {headers: {'User-Agent': 'Mozilla/5.0'}, signal: AbortSignal.timeout(15000)});
    if (!r.ok) throw Error('HTTP ' + r.status);
    const c = (await r.json()).chart.result[0], x = {};
    if (c.meta.currency !== 'EUR') throw Error('moeda');
    c.timestamp.forEach((s, k) => { const v = c.indicators.quote[0].close[k]; if (v > 0) x[day(s, c.meta.exchangeTimezoneName)] = Math.round(v * 1e4) / 1e4; });
    const add = Object.keys(x).filter(d => !h[d]); for (const d of add) h[d] = x[d];
    console.log(sym, 'dias preenchidos:', add.join(' '));
  } catch (e) { console.log(sym, 'sem dados por hora:', String(e.message)); }
}
async function get(sym) {
  let last;
  for (let i = 0; i < 4; i++) {
    const host = i % 2 ? 'query2' : 'query1';
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${sym}?range=1y&interval=1d`, {headers: {'User-Agent': 'Mozilla/5.0'}, signal: AbortSignal.timeout(15000)});
      if (!r.ok) throw Error('HTTP ' + r.status);
      const c = (await r.json()).chart.result[0], m = c.meta, h = {};
      if (m.currency !== 'EUR') throw Error('moeda ' + m.currency);
      const p = m.regularMarketPrice, t = m.regularMarketTime;
      if (!(p > 0) || !(t > 0)) throw Error('sem preço');
      c.timestamp.forEach((s, k) => { const v = c.indicators.quote[0].close[k]; if (v > 0) h[day(s, m.exchangeTimezoneName)] = Math.round(v * 1e4) / 1e4; });
      await fill(sym, h);
      h[day(t, m.exchangeTimezoneName)] = p;
      console.log(sym, m.longName, p, m.currency, new Date(t * 1000).toISOString(), Object.keys(h).length + ' dias', Object.entries(h).slice(-6));
      return {s: sym, p, t, h};
    } catch (e) { last = e; console.log(sym, 'tentativa', i + 1, String(e.message)); await wait(3000 * (i + 1)); }
  }
  throw last;
}
const q = {};
let old = {};
try { old = (await (await fetch(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/cotacoes/cotacoes.json`, {signal: AbortSignal.timeout(15000)})).json()).q; } catch {}
for (const [isin, syms] of Object.entries(ETFS)) for (const s of syms) try { q[isin] = await get(s); q[isin].h = {...old[isin]?.h, ...q[isin].h}; break; } catch {}
if (Object.keys(q).length < Object.keys(ETFS).length) { console.error('Faltam cotações; mantém-se o ficheiro anterior.'); process.exit(1); }
for (const x of Object.values(q)) x.h = Object.fromEntries(Object.entries(x.h).sort((a, b) => a[0].localeCompare(b[0])));
await mkdir('saida', {recursive: true});
await writeFile('saida/cotacoes.json', JSON.stringify({v: 1, q}));
