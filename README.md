# Carteira

App de finanças pessoais para instalar no iPhone: despesas, entradas, orçamentos e investimentos.

Os dados registados ficam só no aparelho de quem usa a app. Este repositório tem apenas o código. **Nunca guardar aqui cópias de segurança exportadas pela app.**

## Instalar no iPhone

1. Abrir o endereço da app no Safari.
2. Tocar em Partilhar e depois em "Adicionar ao ecrã principal".

## Alterar

Não há passo de compilação: são ficheiros HTML, CSS e JavaScript. Ao mudar qualquer ficheiro, mudar também a versão (`V` no início de `sw.js` e `VERSION` no início de `app.js`), para os aparelhos receberem a atualização.

## Cotações e taxas

A tarefa `.github/workflows/cotacoes.yml` corre em dias úteis, durante o horário da Xetra, e publica os preços no ramo `cotacoes`. Para juntar um ETF, acrescentar o ISIN em `scripts/cotacoes.mjs` e em `AUTO`, no `app.js`.

A mesma tarefa lê no site do IGCP a taxa mensal dos Certificados de Aforro Série F. As taxas até dezembro de 2026 estão em `FBASE`, no `app.js`.
