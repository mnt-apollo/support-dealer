// Suporte (Análise do Suporte): e-mails de atendimento das lojas, lidos do Gmail de cada caixa (só leitura).
// Veio do Operacional (dealer-operacional, v1.64–v1.90) em 24/12/2026. Login: Cloudflare Access + espaço "support" no Office.
import { Banco } from "./banco.js";
import { authenticate } from "./auth.js";
import { lojasDe } from "./lojas.js";
import { contaDeServico, sincronizarCaixa } from "./gmail.js";
export { Banco };

const FUSO_EMPRESA = "America/Sao_Paulo";
const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_EMPRESA }).format(new Date());
const somarDias = (dia, n) => new Date(Date.parse(dia + "T12:00:00Z") + n * 86400e3).toISOString().slice(0, 10);
const banco = (env) => env.BANCO.get(env.BANCO.idFromName("support"));
const texto = (msg, status) => new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

// Registro de acessos do Dealer (Office): só aberturas de página e chamadas que mudam algo.
const RUIDO = new Set(["/api/eu", "/api/menu", "/api/saude", "/favicon.ico"]);
const ESTATICO = /\.(css|js|mjs|map|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|json|csv|txt|webmanifest)$/i;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let user;
    try { user = await authenticate(request, env); } catch (err) { return texto(err.message, 403); }

    const app = env.PORTAL_ID || "support";
    let eu = null;
    try { eu = env.PORTAL ? await env.PORTAL.de(user.email) : null; } catch {}
    // Administradores (owner) entram sempre; os outros precisam do espaço liberado no Office.
    if (eu?.owner !== true && !eu?.portals?.includes(app)) return texto("Sem acesso a esta página.", 403);

    if (env.PORTAL?.registrar && !RUIDO.has(url.pathname) && (!ESTATICO.test(url.pathname) || url.pathname.startsWith("/api/"))) {
      ctx.waitUntil(env.PORTAL.registrar({ app, email: user.email, caminho: url.pathname, metodo: request.method, pais: request.cf?.country || "", ip: request.headers.get("CF-Connecting-IP") || "" }).catch(() => {}));
    }

    if (url.pathname.startsWith("/api/")) {
      try {
        if (request.method !== "GET" && request.headers.get("Origin") !== url.origin) return json({ erro: "origem não permitida" }, 403);
        if (url.pathname === "/api/eu") return json(user);
        // Menu da barra lateral: o mesmo que a pessoa vê no Office.
        if (url.pathname === "/api/menu") return json(eu || {});
        // Rotinas com falha há 10 min ou mais (banner, web/saude.js).
        if (url.pathname === "/api/saude") {
          const lista = (await banco(env).listaSaude()).filter((x) => !x.ok && Date.now() - Date.parse(x.desde) >= 10 * 60e3);
          return json({ falhas: lista.map(({ fonte, nome, msg, desde, atualizado }) => ({ fonte, nome, msg, desde, atualizado })).sort((a, b) => a.desde.localeCompare(b.desde)) });
        }
        if (url.pathname === "/api/suporte" && request.method === "GET") return json(await suporte(env));
        if (url.pathname === "/api/suporte" && request.method === "POST") return json(await salvarSuporte(env, await request.json(), user));
        if (url.pathname === "/api/suporte/diag" && request.method === "GET") return json(await banco(env).suporteDiag(String(url.searchParams.get("loja") || ""), Date.now() - 30 * 864e5));
        return json({ erro: "não encontrado" }, 404);
      } catch (err) {
        return json({ erro: String(err.message || err) }, 400);
      }
    }
    return env.ASSETS.fetch(request);
  },

  // De 15 em 15 min, lê as caixas (só as que têm e-mail cadastrado na página).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sincronizarSuporte(env));
  },
};

// ---------------------------------------------------------------- suporte (v1.64, Matheus 17/12/2026)
// Caixas de e-mail das lojas (Google Workspace) lidas pela conta de serviço com delegação (cloud/gmail.js, só leitura).
// Cadastro na página: `suporte-caixas` = {loja: {email, responsavel, por, em}}. Uma pessoa por caixa (Matheus): quem
// respondeu = o responsável da caixa. Contas em web/suporte-contas.js. Saúde: `suporte:<loja>`.
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
// v1.66 (Matheus 17/12/2026): a Esparta Store entra; a Norway Holanda sai (suporte parado), só no Suporte.
const FORA_DO_SUPORTE = new Set(["holanda"]);
const lojasSuporte = (env) => lojasDe(env).filter((l) => !l.parada && !FORA_DO_SUPORTE.has(l.key));
async function caixasSuporte(b) { return (await b.lerPrefixo("suporte-caixas"))["suporte-caixas"] || {}; }

async function sincronizarSuporte(env, so = null) {
  const b = banco(env), caixas = await caixasSuporte(b), out = {};
  if (!contaDeServico(env)) return out;
  for (const [loja, c] of Object.entries(caixas)) {
    if (!c?.email || (so && so !== loja) || FORA_DO_SUPORTE.has(loja)) continue;
    try {
      out[loja] = await sincronizarCaixa(env, b, loja, c.email);
      await b.saude(`suporte:${loja}`, `Suporte · e-mails de ${loja}`, true);
    } catch (e) {
      out[loja] = { erro: String(e?.message || e) };
      await b.saude(`suporte:${loja}`, `Suporte · e-mails de ${loja}`, false, out[loja].erro);
    }
  }
  return out;
}

async function suporte(env) {
  const b = banco(env), hoje = hojeSP(), desdeDia = somarDias(hoje, -119);
  const lojas = lojasSuporte(env);
  const [caixas, msgs, saude, marcas, fin] = await Promise.all([
    caixasSuporte(b), b.suporteDesde(Date.parse(desdeDia + "T00:00:00-03:00")), b.listaSaude(),
    Promise.all(lojas.map((l) => b.sincronia(`suporte:${l.key}`))),
    env.FINANCEIRO ? env.FINANCEIRO.chargebacks({ de: desdeDia < "2026-11-01" ? "2026-11-01" : desdeDia, ate: hoje }).catch(() => null) : null,
  ]);
  const pedidos = {};
  for (const l of fin?.lojas || []) for (const d of l.dias || []) pedidos[`${l.key}|${d.dia}`] = d.pedidos || 0;
  return {
    hoje, agora: Date.now(), conectado: !!contaDeServico(env), contaServico: contaDeServico(env)?.client_email || null,
    lojas: lojas.map((l, i) => ({ key: l.key, nome: l.name, sincronizado: marcas[i] ? Number(marcas[i]) * 1000 : null })),
    caixas, msgs, pedidos, falhas: saude.filter((x) => x.fonte.startsWith("suporte:") && !x.ok).map(({ fonte, msg, desde }) => ({ loja: fonte.slice(8), msg, desde })),
  };
}

async function salvarSuporte(env, c, user) {
  const b = banco(env), lojas = lojasSuporte(env);
  if (!lojas.some((l) => l.key === c?.loja)) throw new Error("Loja desconhecida.");
  if (c.acao === "caixa") {
    const email = String(c.email || "").trim().toLowerCase(), responsavel = String(c.responsavel || "").trim().slice(0, 40);
    if (email && !EMAIL.test(email)) throw new Error("E-mail da caixa inválido.");
    const caixas = await caixasSuporte(b);
    if (email && caixas[c.loja]?.email && caixas[c.loja].email !== email) await b.marcarSincronia(`suporte:${c.loja}`, "0"); // caixa nova: começa do zero
    caixas[c.loja] = { email, responsavel, por: user.email, em: new Date().toISOString() };
    await b.gravar("suporte-caixas", caixas);
    return { ok: true, caixas };
  }
  if (c.acao === "sincronizar") {
    if (!contaDeServico(env)) throw new Error("O Google ainda não está ligado: falta o segredo GOOGLE_SERVICE_ACCOUNT no Worker.");
    const r = await sincronizarSuporte(env, c.loja);
    if (!r[c.loja]) throw new Error("Cadastre o e-mail da caixa desta loja primeiro.");
    if (r[c.loja].erro) throw new Error(r[c.loja].erro);
    return { ok: true, ...r[c.loja] };
  }
  throw new Error("Ação desconhecida.");
}
