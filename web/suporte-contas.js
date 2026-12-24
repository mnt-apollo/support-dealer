// Contas da Análise do Suporte (v1.64, Matheus 17/12/2026). Puras: usadas pela página e testadas em cloud/test.mjs.
// Entrada: mensagens guardadas pelo Worker ([loja, thread, em(ms), tipo 1=cliente/2=equipe, demanda, pedido]) e as caixas
// ({loja: {email, responsavel}}). Horário de Brasília (UTC−3, sem horário de verão).
// Regras (aprovadas no protótipo):
// - Conversa = thread do Gmail com pelo menos um e-mail de cliente. Começa no 1º e-mail do cliente; respostas da equipe
//   antes disso (e-mail que a equipe puxou) não contam.
// - Chegaram = e-mails de cliente; Respondidos = e-mails da equipe nessas conversas; 1ª resposta = do 1º e-mail do
//   cliente até a 1ª resposta (horas corridas). Sem resposta = o último e-mail é do cliente (até 20 dias).
// - Quem respondeu = responsável da caixa (uma pessoa por caixa).
export const H = 3600e3, D = 864e5;
export const DIAS_SEM_RESPOSTA = 20;
export const diaBR = (t) => new Date(t - 3 * H).toISOString().slice(0, 10);
export const horaBR = (t) => new Date(t - 3 * H).getUTCHours();
export const semanaBR = (t) => new Date(t - 3 * H).getUTCDay();
export const somar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * D).toISOString().slice(0, 10);
export const nDias = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / D) + 1;
export const mediana = (l) => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function montarConversas(msgs, caixas = {}) {
  const por = new Map();
  for (const [k, thread, em, tipo, demanda, pedido] of msgs) {
    const id = `${k}|${thread}`;
    let c = por.get(id);
    if (!c) por.set(id, (c = { id, k, thread, cli: [], eq: [], demanda: null, pedido: null }));
    (tipo === 1 ? c.cli : c.eq).push(em);
    if (tipo === 1 && demanda && (!c.demandaEm || em < c.demandaEm)) { c.demanda = demanda; c.demandaEm = em; }
    if (pedido && !c.pedido) c.pedido = pedido;
  }
  const out = [];
  for (const c of por.values()) {
    if (!c.cli.length) continue;
    c.cli.sort((a, b) => a - b);
    c.t0 = c.cli[0];
    c.resp = c.eq.filter((t) => t >= c.t0).sort((a, b) => a - b);
    c.quem = caixas[c.k]?.responsavel || "Sem responsável";
    c.demanda ||= "Outros";
    delete c.eq; delete c.demandaEm;
    out.push(c);
  }
  return out.sort((a, b) => a.t0 - b.t0);
}

// Conversas esperando resposta no instante t: o último e-mail (até t) é do cliente, há no máximo 20 dias.
export function semResposta(L, t) {
  return L.filter((c) => {
    if (c.t0 > t) return false;
    let ult = 0; for (const x of c.cli) if (x <= t && x > ult) ult = x;
    let r = 0; for (const x of c.resp) if (x <= t && x > r) r = x;
    return r < ult && t - ult < DIAS_SEM_RESPOSTA * D;
  });
}
// Linha "Sem resposta no fim do dia" do gráfico (v1.90): só conversas cujo 1º e-mail do cliente chegou no período [de, ate].
export function semRespostaNoPeriodo(L, de, ate, t) {
  return semResposta(L.filter((c) => { const d = diaBR(c.t0); return d >= de && d <= ate; }), t);
}
export const ultimoCliente = (c, t = Infinity) => c.cli.filter((x) => x <= t).reduce((m, x) => Math.max(m, x), 0);

// Números do período [de, ate] (dias de Brasília) sobre as conversas já filtradas (loja/pessoa).
export function calcular(L, de, ate) {
  const dentro = (t) => { const d = diaBR(t); return d >= de && d <= ate; };
  const novas = L.filter((c) => dentro(c.t0));
  let chegaram = 0, respondidos = 0;
  for (const c of L) { for (const t of c.cli) if (dentro(t)) chegaram++; for (const t of c.resp) if (dentro(t)) respondidos++; }
  const primeiras = novas.filter((c) => c.resp.length).map((c) => (c.resp[0] - c.t0) / H);
  return { novas, chegaram, respondidos, primeiras, med: mediana(primeiras), em24: novas.length ? primeiras.filter((h) => h <= 24).length / novas.length : null };
}

// Faixas do tempo até a 1ª resposta.
export const FAIXAS = [["até 1 h", 1], ["1 a 4 h", 4], ["4 a 12 h", 12], ["12 a 24 h", 24], ["1 a 2 dias", 48], ["mais de 2 dias", Infinity]];
export function faixas(primeiras) {
  const cont = FAIXAS.map(() => 0);
  for (const h of primeiras) cont[FAIXAS.findIndex(([, m]) => h <= m)]++;
  return cont;
}
