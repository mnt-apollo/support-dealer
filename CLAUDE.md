# Suporte da Dealer: regras do projeto

Worker `support-dealer` (https://support.apolloentity.com), espaço **Suporte** da barra lateral do Dealer (id `support`
no Office: `PORTALS` e `PORTAL_LINKS` de `phlapollo/office-dealers`). Deploy = push no `main` (Workers Builds,
`npx wrangler deploy`). Em português, sempre.

## Análise do Suporte (veio do Operacional em 24/12/2026; lá era a v1.64–v1.90)

E-mails de atendimento das lojas, lidos do Gmail de cada caixa. Página `web/index.html` + `web/suporte.js` + `.css`
(dentro de `#cb.sp`, usa `web/chargeback.css` e `web/style.css`, copiados do Operacional); contas puras em
`web/suporte-contas.js` e regras do Gmail em `cloud/gmail.js` (testadas em `cloud/test.mjs`). Rotas `GET/POST /api/suporte`,
`GET /api/suporte/diag?loja=`.
- **Google**: conta de serviço com delegação em todo o domínio, escopo `gmail.readonly`. Segredo `GOOGLE_SERVICE_ACCOUNT`
  (JSON inteiro da chave) no Worker; nunca no repositório.
- **Coleta** (`sincronizarCaixa`): cron `*/15` e botão "Ler agora"; 1ª vez lê 60 dias (`DIAS_INICIO`), até 1000 por rodada.
  Marca `suporte:<loja>` em `sincronia`; saúde `suporte:<loja>` (banner `web/saude.js`).
- **Tabela `suporte`** (id, loja, thread, em, tipo, demanda, pedido, dominio): tipo 1 cliente, 2 equipe, 0 ignorado.
  **Nada do cliente**: assunto e snippet só passam por `classificar`/`pedidoDe`.
- **Cadastro** `dados` `suporte-caixas` = {loja: {email, responsavel, por, em}} (tabela "Quem cuida de qual caixa").
- Lojas = `SHOPS` (mesma lista do Financeiro/Operacional) menos as paradas e `FORA_DO_SUPORTE` (Norway Holanda).
- Pedidos por dia ("por 100 pedidos"): `FINANCEIRO.chargebacks` (ligação `FINANCEIRO`, Financeiro `LeituraOffice`).
- Gráfico Chegaram × respondidos: a linha "Sem resposta no fim do dia" conta só conversas que chegaram no período
  (`semRespostaNoPeriodo`).

## Sub-abas por loja (v1.2, 28/12/2026)

Na barra lateral, o Suporte é um grupo (como o Financeiro): **Todas as lojas** (`/`, `data-area="support"`, a Análise) e
uma sub-aba por loja. Hoje só **Apollo Blades** (`web/apollo.html`, `data-area="support-apollo"`, em construção). Sub-aba
nova = página `web/<loja>.html` aqui + entrada em `PORTAL_LINKS` do Office (`"portal":"support","group":"Suporte","id":"support-<loja>"`).

## Regras comuns do Dealer

- `web/shell.js`, `web/shell.css`, `web/dealer.css` são cópias idênticas das do Office: não editar aqui.
- Login: Cloudflare Access (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`) + espaço `support` liberado no Office (administradores
  sempre entram). POST de outra origem é recusado.
- Banco (Durable Object SQLite `Banco`): gravar só o que mudou, sempre com `await`; CREATE num try; sem função no SQL em
  JOIN/IN; no máximo 100 variáveis por consulta (`emPartes`).
- Rotina nova = `b.saude(fonte, nome, ok, msg)` no sucesso e no erro.
- `node cloud/test.mjs` antes de cada commit.
