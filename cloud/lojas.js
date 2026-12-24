// Lojas do Dealer (SHOPS no wrangler.jsonc, a mesma lista do Financeiro e do Operacional). Campo novo em SHOPS = copiar aqui.
export function lojasDe(env) {
  let lista = [];
  try { lista = JSON.parse(env.SHOPS || "[]"); } catch {}
  return lista.map((l) => ({ key: l.key, name: l.name, domain: l.domain || "", moeda: l.moeda || null, parada: Boolean(l.parada) }));
}
