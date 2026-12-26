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
let old = {}, f = {};
try { const o = (await (await fetch(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY}/cotacoes/cotacoes.json`, {signal: AbortSignal.timeout(15000)})).json()); old = o.q || {}; f = o.f || {}; } catch {}
for (const [isin, syms] of Object.entries(ETFS)) for (const s of syms) try { q[isin] = await get(s); q[isin].h = {...old[isin]?.h, ...q[isin].h}; break; } catch {}
if (Object.keys(q).length < Object.keys(ETFS).length) { console.error('Faltam cotações; mantém-se o ficheiro anterior.'); process.exit(1); }
for (const x of Object.values(q)) x.h = Object.fromEntries(Object.entries(x.h).sort((a, b) => a[0].localeCompare(b[0])));
// Certificados de Aforro, Série F: lê nas notícias do IGCP a taxa do mês atual e, no fim do mês, a do seguinte.
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const hoje = new Date(), quer = [0, ...(hoje.getUTCDate() >= 25 ? [1] : [])].map(n => new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + n, 1)));
const chave = d => d.toISOString().slice(0, 7), falta = quer.filter(d => f[chave(d)] === undefined);
if (falta.length) {
  const N = 'https://www.igcp.pt/pt/noticias', urls = [N];
  for (const d of falta) for (const de of ['-de-', '-']) urls.push(`${N}/taxas-de-juro-dos-certificados-de-aforro-das-series-b-d-e-e-f-em-${MES[d.getUTCMonth()].replace('ç', 'c')}${de}${d.getUTCFullYear()}`);
  for (const u of urls) try {
    const t = (await (await fetch(u, {signal: AbortSignal.timeout(15000)})).text()).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    for (const m of t.matchAll(/S.rie F,? em (\p{L}+) de (\d{4}) foi fixada em (\d),(\d+) ?%/gu)) {
      const i = MES.indexOf(m[1].toLowerCase()), v = Number(m[3] + '.' + m[4]);
      if (i >= 0 && v >= 0 && v <= 2.5) f[`${m[2]}-${String(i + 1).padStart(2, '0')}`] = v;
    }
  } catch (e) { console.log('IGCP', u, String(e.message)); }
  console.log('Série F:', JSON.stringify(f), 'por publicar:', falta.map(chave).filter(k => f[k] === undefined).join(' ') || 'nada');
}
await mkdir('saida', {recursive: true});
await writeFile('saida/cotacoes.json', JSON.stringify({v: 1, q, f}));
