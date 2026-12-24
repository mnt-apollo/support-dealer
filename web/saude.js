// v4.54 (Matheus 23/11/2026): banner fixo no topo de todas as páginas quando alguma rotina (coleta da Shopify, COGS,
// anúncios, fluxo de caixa, estoque...) está falhando. Lê /api/saude a cada 2 minutos; some sozinho quando volta.
const fmt = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
function ha(iso) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}
// v4.57: o X fecha o banner. Fica fechado para AQUELAS falhas (fonte + início); falha nova ou que recomeça reabre.
const CHAVE = "saudeFechadas";
const lerFechadas = () => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE) || "[]")); } catch { return new Set(); } };
const id = (f) => `${f.fonte}|${f.desde}`;
let ultimas = [];
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }

async function verificar() {
  if (new URLSearchParams(location.search).has("demo")) return;
  let d;
  try {
    const res = await fetch("/api/saude", { credentials: "include" });
    if (!res.ok) return;
    d = await res.json();
  } catch { return; }
  let faixa = document.getElementById("faixa-falhas");
  ultimas = d.falhas || [];
  const fechadas = lerFechadas();
  const falhas = ultimas.filter((f) => !fechadas.has(id(f)));
  if (!falhas.length) { faixa?.remove(); return; }
  if (!faixa) {
    faixa = el("div", "faixa-falhas");
    faixa.id = "faixa-falhas";
    faixa.setAttribute("role", "alert");
    const alvo = document.getElementById("conteudo") || document.querySelector("main") || document.body;
    alvo.prepend(faixa);
  }
  faixa.replaceChildren();
  const titulo = el("div", "faixa-falhas-titulo", falhas.length === 1 ? "⚠ Uma rotina está falhando" : `⚠ ${falhas.length} rotinas estão falhando`);
  const x = el("button", "faixa-falhas-x", "×");
  x.type = "button";
  x.title = "Fechar (volta se aparecer uma falha nova)";
  x.setAttribute("aria-label", "Fechar aviso");
  x.onclick = () => {
    try { localStorage.setItem(CHAVE, JSON.stringify(ultimas.map(id))); } catch {}
    faixa.remove();
  };
  faixa.append(x, titulo);
  const ul = el("ul");
  for (const f of falhas) {
    const li = el("li");
    li.append(el("b", "", f.nome), document.createTextNode(` · desde ${fmt(f.desde)} (${ha(f.desde)})`));
    if (f.msg) li.append(el("div", "faixa-falhas-msg", f.msg));
    ul.append(li);
  }
  faixa.append(ul, el("div", "faixa-falhas-rodape", "Os números que dependem dessas fontes podem estar desatualizados. O aviso some sozinho quando voltar a funcionar."));
}

verificar();
setInterval(verificar, 120e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) verificar(); });
