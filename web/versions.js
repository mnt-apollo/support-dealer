// Versões do Suporte, da mais nova para a mais antiga. A primeira é a que está no ar e aparece no pé da barra lateral
// ("Suporte v1.1"). REGRA: toda mudança publicada ganha uma versão nova aqui no topo (data e o que mudou, em português
// simples). Este arquivo também cria o botão claro/escuro que a barra lateral aciona (data-tema="#versao .tema-botao").
export const VERSIONS = [
  { v: "v1.2", date: "28/12/2026", notes: ["Sub-abas por loja na barra lateral: Todas as lojas e Apollo Blades (página da Apollo Blades ainda em construção)."] },
  { v: "v1.1", date: "24/12/2026", notes: ["Tema claro e escuro: o botão do menu da conta (na barra lateral) agora troca o tema também no Suporte."] },
  { v: "v1.0", date: "24/12/2026", notes: ["Análise do Suporte no espaço próprio (support.apolloentity.com), vinda do Operacional."] },
];

function h(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

// Linha com a versão e o botão claro/escuro. O botão de tema é acionado pela barra lateral (data-tema do shell.js).
export function versionTag() {
  const b = h("button", "version-tag", `Suporte ${VERSIONS[0].v}`);
  b.type = "button";
  b.title = "Ver as versões do Suporte";
  b.onclick = versionsDialog;
  const linha = h("div", "versao-linha");
  linha.append(b, botaoTema());
  return linha;
}

// Claro/escuro: a escolha fica guardada neste navegador (data-tema no <html>); sem escolha, segue o sistema.
const SOL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const LUA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
function temaAtual() {
  const t = document.documentElement.dataset.tema;
  if (t === "claro" || t === "escuro") return t;
  return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}
function botaoTema() {
  const b = h("button", "tema-botao");
  b.type = "button";
  const pintar = () => {
    const escuro = temaAtual() === "escuro";
    b.innerHTML = escuro ? SOL : LUA;
    b.title = escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro";
    b.setAttribute("aria-label", b.title);
  };
  b.onclick = () => {
    const novo = temaAtual() === "escuro" ? "claro" : "escuro";
    document.documentElement.dataset.tema = novo;
    try { localStorage.setItem("tema", novo); } catch {}
    pintar();
  };
  pintar();
  return b;
}

function versionsDialog() {
  document.getElementById("versions-dialog")?.remove();
  const back = h("div", "dialog-back");
  back.id = "versions-dialog";
  const box = h("div", "dialog");
  box.append(h("h2", "", "Versões do Suporte"));
  const list = h("ol", "version-list");
  VERSIONS.forEach((r, i) => {
    const li = h("li");
    const head = h("div", "vhead");
    head.append(h("strong", "", r.v), h("span", "", r.date));
    if (!i) head.append(h("em", "", "atual"));
    const ul = h("ul");
    for (const n of r.notes) ul.append(h("li", "", n));
    li.append(head, ul);
    list.append(li);
  });
  const close = h("button", "primary", "Fechar");
  close.type = "button";
  const done = () => back.remove();
  close.onclick = done;
  back.onclick = (e) => { if (e.target === back) done(); };
  document.addEventListener("keydown", function esc(e) {
    if (e.key === "Escape") { done(); document.removeEventListener("keydown", esc); }
  });
  const actions = h("div", "actions");
  actions.append(close);
  box.append(list, actions);
  back.append(box);
  document.body.append(back);
}

// No pé da barra lateral aparece a versão do Suporte (não a do Dealer). Clicar abre o histórico.
function versaoNoPe() {
  const pe = document.querySelector(".sh-pe-ver");
  if (!pe) return false;
  pe.textContent = `Suporte ${VERSIONS[0].v}`;
  pe.title = `Versão ${VERSIONS[0].v} · ${VERSIONS[0].date}`;
  pe.onclick = versionsDialog;
  return true;
}
if (typeof document !== "undefined") {
  // Botão de tema escondido que a barra lateral aciona (data-tema="#versao .tema-botao").
  const pronto = () => { const v = document.getElementById("versao"); if (v && !v.firstChild) v.append(versionTag()); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pronto); else pronto();
  if (!versaoNoPe()) {
    const obs = new MutationObserver(() => { if (versaoNoPe()) obs.disconnect(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }
}
