// Análise do Suporte (v1.64, Matheus 17/12/2026; protótipo aprovado em 17/12/2026). Dados: GET /api/suporte (mensagens
// guardadas pelo Worker a partir do Gmail de cada caixa, sem dados de cliente). Contas em suporte-contas.js.
import { D, H, FAIXAS, calcular, diaBR, faixas, horaBR, mediana, montarConversas, nDias, semResposta, semRespostaNoPeriodo, semanaBR, somar, ultimoCliente } from "./suporte-contas.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const nf = (n) => Number(n || 0).toLocaleString("pt-BR");
const pct = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const fmtH = (h) => (h == null ? "–" : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${h.toFixed(h < 10 ? 1 : 0).replace(".", ",")} h` : `${(h / 24).toFixed(1).replace(".", ",")} dias`);
const CORES = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9", "#000000"];

let dados = null, C = [], AGORA = 0, HOJE = "", lojasSel = new Set(), periodo = "7", pessoa = "", filaToda = false;
const ordem = { equipe: ["resp", -1], lojas: ["novas", -1] };

function aviso(t, tipo = "") { const a = $("aviso"); a.className = `aviso ${tipo}`; a.textContent = t; a.hidden = !t; }
const nomeLoja = (k) => dados.lojas.find((l) => l.key === k)?.nome || k;
const ligadas = () => dados.lojas.filter((l) => dados.caixas[l.key]?.email);
const pessoas = () => [...new Set(ligadas().map((l) => dados.caixas[l.key].responsavel || "Sem responsável"))];
function ava(nome) {
  const i = pessoas().indexOf(nome), cor = CORES[(i < 0 ? 6 : i) % CORES.length];
  return `<span class="sp-pessoa"><span class="sp-ava" style="background:${cor}">${esc((nome || "?")[0])}</span>${esc(nome)}</span>`;
}

async function carregar() {
  const r = await fetch("/api/suporte", { cache: "no-store" });
  const j = await r.json().catch(() => ({ erro: `erro ${r.status}` }));
  if (!r.ok || j.erro) { aviso(`Não foi possível ler o Suporte: ${j.erro || r.status}`, "erro"); return; }
  dados = j; AGORA = j.agora; HOJE = j.hoje;
  C = montarConversas(j.msgs, j.caixas);
  tudo();
}

function intervalo() {
  if (periodo === "hoje") return [HOJE, HOJE];
  if (periodo === "ontem") return [somar(HOJE, -1), somar(HOJE, -1)];
  if (periodo === "mes") return [HOJE.slice(0, 8) + "01", HOJE];
  return [somar(HOJE, -Number(periodo) + 1), HOJE];
}
const anterior = (de, ate) => { const n = nDias(de, ate); return [somar(de, -n), somar(de, -1)]; };
const naLoja = (c) => !lojasSel.size || lojasSel.has(c.k);
const daPessoa = (c) => !pessoa || c.quem === pessoa;
const filtradas = () => C.filter((c) => naLoja(c) && daPessoa(c));

function ligar() {
  const el = $("ligar"), sem = !dados.conectado, nenhuma = !ligadas().length;
  el.hidden = !(sem || nenhuma);
  $("painel").hidden = sem || nenhuma;
  if (sem) {
    el.innerHTML = `<h2>Ligar o Gmail das lojas</h2><p class="sub">Falta a chave do Google no sistema. Passo a passo (feito uma vez, por um administrador do Google Workspace):</p>
      <ol class="sp-passos">
        <li>No <b>Google Cloud</b> (console.cloud.google.com), crie o projeto <code>Dealer Suporte</code> e ative a <b>Gmail API</b>.</li>
        <li>Em IAM › Contas de serviço, crie <code>dealer-suporte</code>, gere uma chave <b>JSON</b> e anote o <b>ID do cliente</b> (número longo).</li>
        <li>No <b>Admin do Google</b> (admin.google.com) › Segurança › Controles de API › Delegação em todo o domínio, adicione esse ID com o escopo <code>https://www.googleapis.com/auth/gmail.readonly</code>.</li>
        <li>Na <b>Cloudflare</b> › Workers › dealer-operacional › Configurações › Variáveis e segredos, crie o segredo <code>GOOGLE_SERVICE_ACCOUNT</code> e cole o conteúdo inteiro do arquivo JSON.</li>
        <li>Volte aqui, preencha o e-mail da caixa da loja abaixo e clique em <b>Ler agora</b>.</li>
      </ol>`;
  } else if (nenhuma) el.innerHTML = `<h2>Google ligado</h2><p class="sub">Conta de serviço: <b>${esc(dados.contaServico)}</b>. Agora preencha o e-mail da caixa de uma loja em "Quem cuida de qual caixa" e clique em <b>Ler agora</b>.</p>`;
}

function filtros() {
  const L = ligadas();
  $("lojas").innerHTML = (L.length > 1 ? `<button class="cb-pilula todas" data-todas="1" aria-pressed="${!lojasSel.size}">Todas as lojas</button>` : "") +
    L.map((l) => `<button class="cb-pilula" data-loja="${l.key}" aria-pressed="${L.length === 1 || lojasSel.has(l.key)}">${esc(l.nome)}</button>`).join("");
  $("periodos").innerHTML = [["hoje", "Hoje"], ["ontem", "Ontem"], ["7", "7 dias"], ["30", "30 dias"], ["mes", "Este mês"]].map(([k, n]) => `<button class="cb-pilula" data-per="${k}" aria-pressed="${periodo === k}">${n}</button>`).join("");
  $("pessoa").innerHTML = `<option value="">Toda a equipe</option>` + pessoas().map((p) => `<option ${pessoa === p ? "selected" : ""}>${esc(p)}</option>`).join("");
}

function variacao(a, b, inverso = false) {
  if (!b) return "";
  const v = (a - b) / b;
  if (Math.abs(v) < 0.02) return `<span class="sub">igual ao período anterior</span>`;
  const ruim = inverso ? v < 0 : v > 0;
  return `<span class="${ruim ? "sp-pior" : "sp-melhor"}">${v > 0 ? "▲" : "▼"} ${Math.round(Math.abs(v) * 100)}%</span> vs. período anterior`;
}

function kpis(L, R, A) {
  const fila = semResposta(L, AGORA), velha = fila.length ? Math.min(...fila.map((c) => ultimoCliente(c))) : null, mais24 = fila.filter((c) => AGORA - ultimoCliente(c) > 24 * H).length;
  $("kpis").innerHTML = `
    <div class="cb-kpi k-re"><b><i class="m m-re">◆</i>Chegaram</b><strong class="num">${nf(R.chegaram)}</strong><span>${nf(R.novas.length)} conversas novas · ${variacao(R.chegaram, A.chegaram)}</span></div>
    <div class="cb-kpi" style="border-top-color:var(--ok)"><b><i class="m m-ok">●</i>Respondidos</b><strong class="num">${nf(R.respondidos)}</strong><span>${variacao(R.respondidos, A.respondidos, true)}</span></div>
    <div class="cb-kpi k-tot"><b>⏱ 1ª resposta (mediana)</b><strong class="num">${fmtH(R.med)}</strong><span>${pct(R.em24)} respondidas em até 24 h · antes ${fmtH(A.med)}</span></div>
    <div class="cb-kpi k-cb"><b><i class="m m-cb">■</i>Sem resposta agora</b><strong class="num">${fila.length}</strong><span>${mais24} esperando há mais de 24 h${velha ? ` · a mais antiga há ${fmtH((AGORA - velha) / H)}` : ""}</span></div>`;
}

function grafico(L, de, ate) {
  let ini = de; if (nDias(de, ate) < 14) ini = somar(ate, -13);
  const dias = []; for (let d = ini; d <= ate; d = somar(d, 1)) dias.push(d);
  const ch = Object.fromEntries(dias.map((d) => [d, 0])), rs = { ...ch };
  for (const c of L) { for (const t of c.cli) { const d = diaBR(t); if (d in ch) ch[d]++; } for (const t of c.resp) { const d = diaBR(t); if (d in rs) rs[d]++; } }
  // só conversas que chegaram no período; dia fora do período (gráfico de 14 dias) fica sem ponto
  const sr = Object.fromEntries(dias.map((d) => [d, d >= de && d <= ate ? semRespostaNoPeriodo(L, de, ate, Math.min(AGORA, Date.parse(d + "T23:59:59-03:00"))).length : null]));
  const W = 1100, Hh = 260, pe = 26, topo = 10, esq = 34, max = Math.max(1, ...dias.map((d) => Math.max(ch[d], rs[d], sr[d] ?? 0)));
  const y = (v) => topo + (Hh - topo - pe) * (1 - v / max), larg = (W - esq) / dias.length, bw = Math.min(16, larg * 0.32);
  let s = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Chegaram e respondidos por dia">`;
  for (let i = 0; i <= 4; i++) { const v = Math.round((max * i) / 4); s += `<line x1="${esq}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--border)"/><text x="${esq - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="var(--text-3)">${v}</text>`; }
  const pts = [];
  dias.forEach((d, i) => {
    const x = esq + i * larg + larg / 2, op = d >= de && d <= ate ? 1 : 0.35;
    s += `<rect x="${x - bw - 1}" y="${y(ch[d])}" width="${bw}" height="${Hh - pe - y(ch[d])}" rx="2" fill="var(--re)" opacity="${op}"/><rect x="${x + 1}" y="${y(rs[d])}" width="${bw}" height="${Hh - pe - y(rs[d])}" rx="2" fill="var(--ok)" opacity="${op}"/>`;
    if (sr[d] != null) pts.push([x, y(sr[d])]);
    if (dias.length <= 16 || i % Math.ceil(dias.length / 16) === 0) s += `<text x="${x}" y="${Hh - 8}" font-size="11" text-anchor="middle" fill="var(--text-3)">${dm(d)}</text>`;
    s += `<rect x="${x - larg / 2}" y="0" width="${larg}" height="${Hh - pe}" fill="transparent" data-dia="${d}" data-ch="${ch[d]}" data-rs="${rs[d]}" data-sr="${sr[d] ?? "–"}"/>`;
  });
  s += `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="var(--cb)" stroke-width="2"/>` + pts.map(([x, yy]) => `<rect x="${x - 3.5}" y="${yy - 3.5}" width="7" height="7" fill="var(--cb)"/>`).join("");
  $("graf").innerHTML = s + "</svg>" + (nDias(de, ate) < 14 ? `<p class="sub" style="margin:4px 0 0">Período curto: o gráfico mostra 14 dias até o fim do período; os dias fora dele ficam mais claros.</p>` : "");
}

function calor(L, de, ate) {
  const M = Array.from({ length: 7 }, () => Array(24).fill(0)), conta = Array(7).fill(0);
  for (let d = de; d <= ate; d = somar(d, 1)) conta[new Date(d + "T12:00:00Z").getUTCDay()]++;
  for (const c of L) for (const t of c.cli) { const d = diaBR(t); if (d >= de && d <= ate) M[semanaBR(t)][horaBR(t)]++; }
  const med = M.map((l, s) => l.map((v) => (conta[s] ? v / conta[s] : 0)));
  const max = Math.max(0.01, ...med.flat()), ordemS = [1, 2, 3, 4, 5, 6, 0], nomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  let h = `<div class="sp-calor"><span></span>${Array.from({ length: 24 }, (_, i) => `<span class="h">${i % 3 === 0 ? i + "h" : ""}</span>`).join("")}`;
  for (const s of ordemS) h += `<span>${nomes[s]}</span>` + med[s].map((v, i) => { const a = v / max; return `<span class="c" style="background:color-mix(in srgb,var(--re) ${Math.round(6 + a * 94)}%,var(--surface-3))" data-calor="${nomes[s]} ${i}h–${i + 1}h|${v.toFixed(1).replace(".", ",")}">${a > 0.55 && v >= 1 ? Math.round(v) : ""}</span>`; }).join("");
  const pico = ordemS.flatMap((s) => med[s].map((v, i) => [v, s, i])).sort((a, b) => b[0] - a[0])[0];
  $("calor").innerHTML = h + `</div><p class="sub" style="margin:8px 0 0">${pico[0] ? `Pico: <b>${nomes[pico[1]]} às ${pico[2]}h</b> (${pico[0].toFixed(1).replace(".", ",")} e-mails por hora, em média). ` : "Nenhum e-mail no período. "}${nDias(de, ate) < 7 ? "Com menos de 7 dias, alguns dias da semana ficam vazios. " : ""}Cor mais forte = mais e-mails.</p>`;
}

function desenharFaixas(R) {
  const tot = R.novas.length, sem = R.novas.filter((c) => !c.resp.length).length, cont = faixas(R.primeiras);
  const cor = ["var(--ok)", "var(--ok)", "var(--ab)", "var(--ab)", "var(--cb)", "var(--cb)"], forma = ["●", "●", "▲", "▲", "■", "■"];
  const linha = (rot, n, c, f) => `<div class="cb-linha sp-faixa"><span><i class="m" style="color:${c}">${f}</i>${rot}</span><div class="cb-trilho"><span style="width:${tot ? (n / tot) * 100 : 0}%;background:${c}"></span></div><span class="num"><b>${tot ? Math.round((n / tot) * 100) : 0}%</b> · ${n}</span></div>`;
  $("faixas").innerHTML = FAIXAS.map(([n], i) => linha(n, cont[i], cor[i], forma[i])).join("") + linha("ainda sem resposta", sem, "var(--text-3)", "○") +
    `<p class="sub" style="margin:8px 0 0">De ${nf(tot)} conversas novas no período. Mediana: <b>${fmtH(R.med)}</b>.</p>`;
}

function th(tab, col, rot) { const [c, d] = ordem[tab]; return `<th><button class="cb-ord ${c === col ? "ativo" : ""}" data-tab="${tab}" data-col="${col}">${rot}${c === col ? (d < 0 ? " ↓" : " ↑") : ""}</button></th>`; }
const ordenar = (tab, l) => { const [c, d] = ordem[tab]; return l.sort((a, b) => (typeof a[c] === "string" ? a[c].localeCompare(b[c]) * -d : ((a[c] ?? -1e9) - (b[c] ?? -1e9)) * d)); };

function equipe(de, ate) {
  const L = C.filter(naLoja), dentro = (t) => { const d = diaBR(t); return d >= de && d <= ate; }, fila = semResposta(L, AGORA);
  const linhas = pessoas().map((p) => {
    const minhas = L.filter((c) => c.quem === p);
    const resp = minhas.reduce((s, c) => s + c.resp.filter(dentro).length, 0);
    const conv = minhas.filter((c) => c.resp.some(dentro));
    const prim = minhas.filter((c) => dentro(c.t0) && c.resp.length).map((c) => (c.resp[0] - c.t0) / H);
    const novas = minhas.filter((c) => dentro(c.t0)).length;
    const dmd = {}; for (const c of conv) dmd[c.demanda] = (dmd[c.demanda] || 0) + 1;
    return { p, nome: p, resp, conv: conv.length, porDia: resp / nDias(de, ate), med: mediana(prim), em24: novas ? prim.filter((h) => h <= 24).length / novas : null, fila: fila.filter((c) => c.quem === p).length, top: Object.entries(dmd).sort((a, b) => b[1] - a[1])[0]?.[0] || "–" };
  });
  const tot = linhas.reduce((s, l) => s + l.resp, 0);
  $("t-equipe").innerHTML = `<thead><tr>${th("equipe", "nome", "Pessoa")}<th class="esq">Caixas</th>${th("equipe", "resp", "Respostas")}${th("equipe", "porDia", "Por dia")}${th("equipe", "conv", "Conversas")}${th("equipe", "med", "1ª resposta (mediana)")}${th("equipe", "em24", "Em até 24 h")}${th("equipe", "fila", "Sem resposta agora")}<th class="esq">Demanda mais comum</th></tr></thead><tbody>` +
    ordenar("equipe", linhas).map((l) => `<tr${pessoa && pessoa !== l.p ? ' style="opacity:.45"' : ""}><td>${ava(l.p)}</td><td class="esq">${ligadas().filter((x) => (dados.caixas[x.key].responsavel || "Sem responsável") === l.p).map((x) => `<span class="sp-chip">${esc(x.nome)}</span>`).join("")}</td>
      <td class="num"><b>${nf(l.resp)}</b><span class="det">${tot ? Math.round((l.resp / tot) * 100) : 0}% do total</span></td><td class="num">${l.porDia.toFixed(1).replace(".", ",")}</td><td class="num">${nf(l.conv)}</td>
      <td class="num">${fmtH(l.med)}</td><td class="num">${pct(l.em24)}</td><td class="num ${l.fila ? "urg" : ""}">${l.fila ? "■ " : ""}${l.fila}</td><td class="esq">${esc(l.top)}</td></tr>`).join("") + "</tbody>";
}

function demandas(R, A) {
  const cont = (l) => { const o = {}; for (const c of l) o[c.demanda] = (o[c.demanda] || 0) + 1; return o; };
  const a = cont(R.novas), b = cont(A.novas), tot = R.novas.length, max = Math.max(1, ...Object.values(a));
  const linhas = Object.entries(a).sort((x, y) => y[1] - x[1]);
  $("t-demandas").innerHTML = linhas.length ? `<thead><tr><th>Demanda</th><th style="width:30%"></th><th>Conversas</th><th>% do total</th><th>vs. anterior</th><th>1ª resposta (mediana)</th><th>Sem resposta agora</th><th class="esq">Loja com mais</th></tr></thead><tbody>` +
    linhas.map(([n, v]) => {
      const l = R.novas.filter((c) => c.demanda === n), med = mediana(l.filter((c) => c.resp.length).map((c) => (c.resp[0] - c.t0) / H));
      const pl = {}; for (const c of l) pl[c.k] = (pl[c.k] || 0) + 1; const top = Object.entries(pl).sort((x, y) => y[1] - x[1])[0];
      const ant = b[n] || 0, va = ant ? (v - ant) / ant : null;
      return `<tr><td><b>${esc(n)}</b></td><td style="min-width:180px"><div class="cb-trilho"><span style="width:${(v / max) * 100}%;background:var(--re)"></span></div></td><td class="num">${nf(v)}</td><td class="num">${Math.round((v / tot) * 100)}%</td>
        <td class="num">${va == null ? `<span class="sub">novo</span>` : Math.abs(va) < 0.05 ? `<span class="sub">=</span>` : `<span class="${va > 0 ? "sp-pior" : "sp-melhor"}">${va > 0 ? "▲" : "▼"} ${Math.round(Math.abs(va) * 100)}%</span>`}</td>
        <td class="num">${fmtH(med)}</td><td class="num">${semResposta(l, AGORA).length}</td><td class="esq">${top ? `${esc(nomeLoja(top[0]))} <span class="sub">(${top[1]})</span>` : "–"}</td></tr>`;
    }).join("") + "</tbody>" : `<tbody><tr><td class="sub">Nenhuma conversa nova no período.</td></tr></tbody>`;
}

function porLoja(de, ate) {
  const dentro = (t) => { const d = diaBR(t); return d >= de && d <= ate; };
  const linhas = ligadas().filter((l) => !lojasSel.size || lojasSel.has(l.key)).map(({ key: k, nome }) => {
    const L = C.filter((c) => c.k === k && daPessoa(c)), novas = L.filter((c) => dentro(c.t0));
    let ped = 0, temPed = false; for (let d = de; d <= ate; d = somar(d, 1)) { const v = dados.pedidos[`${k}|${d}`]; if (v != null) { ped += v; temPed = true; } }
    const prim = novas.filter((c) => c.resp.length).map((c) => (c.resp[0] - c.t0) / H);
    const dmd = {}; for (const c of novas) dmd[c.demanda] = (dmd[c.demanda] || 0) + 1;
    return { k, nome, novas: novas.length, chegaram: L.reduce((s, c) => s + c.cli.filter(dentro).length, 0), resp: L.reduce((s, c) => s + c.resp.filter(dentro).length, 0), por100: temPed && ped ? (novas.length / ped) * 100 : null, med: mediana(prim), em24: novas.length ? prim.filter((h) => h <= 24).length / novas.length : null, fila: semResposta(L, AGORA).length, top: Object.entries(dmd).sort((a, b) => b[1] - a[1])[0]?.[0] || "–", dono: dados.caixas[k].responsavel || "Sem responsável" };
  });
  $("t-lojas").innerHTML = `<thead><tr>${th("lojas", "nome", "Loja")}<th class="esq">Responsável</th>${th("lojas", "novas", "Conversas novas")}${th("lojas", "chegaram", "E-mails que chegaram")}${th("lojas", "resp", "Respondidos")}${th("lojas", "por100", "Por 100 pedidos")}${th("lojas", "med", "1ª resposta (mediana)")}${th("lojas", "em24", "Em até 24 h")}${th("lojas", "fila", "Sem resposta agora")}<th class="esq">Demanda nº 1</th></tr></thead><tbody>` +
    ordenar("lojas", linhas).map((l) => `<tr><td><button class="cb-ord" style="color:var(--text)" data-so-loja="${l.k}">${esc(l.nome)}</button></td><td class="esq">${ava(l.dono)}</td><td class="num"><b>${nf(l.novas)}</b></td><td class="num">${nf(l.chegaram)}</td><td class="num">${nf(l.resp)}</td>
      <td class="num">${l.por100 == null ? "–" : l.por100.toFixed(1).replace(".", ",")}</td><td class="num">${fmtH(l.med)}</td><td class="num">${pct(l.em24)}</td><td class="num ${l.fila ? "urg" : ""}">${l.fila ? "■ " : ""}${l.fila}</td><td class="esq">${esc(l.top)}</td></tr>`).join("") + "</tbody>";
}

const linkGmail = (c) => `https://mail.google.com/mail/?authuser=${encodeURIComponent(dados.caixas[c.k]?.email || "")}#all/${encodeURIComponent(c.thread)}`;
function fila() {
  const l = semResposta(filtradas(), AGORA).map((c) => ({ c, ult: ultimoCliente(c) })).sort((a, b) => a.ult - b.ult);
  const ver = filaToda ? l : l.slice(0, 20);
  $("t-fila").innerHTML = l.length ? `<thead><tr><th>Esperando há</th><th class="esq">Loja</th><th class="esq">Pedido</th><th class="esq">Demanda</th><th>E-mails do cliente</th><th class="esq">Já respondida?</th><th class="esq">Responsável</th><th></th></tr></thead><tbody>` +
    ver.map(({ c, ult }) => { const h = (AGORA - ult) / H, urg = h > 24; return `<tr><td class="esq num ${urg ? "urg" : ""}">${urg ? "■ " : "▲ "}${fmtH(h)}<span class="det">desde ${dm(diaBR(ult))} ${String(horaBR(ult)).padStart(2, "0")}h</span></td><td class="esq">${esc(nomeLoja(c.k))}</td><td class="esq"><b>${esc(c.pedido || "–")}</b></td><td class="esq">${esc(c.demanda)}</td><td class="num">${c.cli.length}</td><td class="esq">${c.resp.length ? `Sim, ${c.resp.length}× <span class="sub">(cliente voltou a escrever)</span>` : "Não"}</td><td class="esq">${ava(c.quem)}</td><td><a class="botao" target="_blank" rel="noopener" href="${esc(linkGmail(c))}">Abrir no Gmail ↗</a></td></tr>`; }).join("") + "</tbody>"
    : `<tbody><tr><td class="sub esq">Nenhuma conversa esperando resposta. <i class="m m-ok">●</i></td></tr></tbody>`;
  $("fila-mais").innerHTML = l.length > ver.length ? `<button class="botao" data-fila-mais="1">Mostrar mais (${l.length - ver.length} restantes)</button>` : "";
}

function caixas() {
  const quando = (l) => l.sincronizado ? `lida ${new Date(l.sincronizado).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}` : "";
  const falha = (k) => dados.falhas.find((f) => f.loja === k);
  $("t-caixas").innerHTML = `<thead><tr><th>Loja</th><th class="esq">E-mail da caixa</th><th class="esq">Responsável</th><th class="esq">Situação</th><th></th></tr></thead><tbody>` +
    dados.lojas.map((l) => { const c = dados.caixas[l.key] || {}, f = falha(l.key);
      return `<tr class="sp-caixa" data-caixa="${l.key}"><td><b>${esc(l.nome)}</b></td><td class="esq"><input type="email" data-c="email" value="${esc(c.email || "")}" placeholder="support@loja.com" aria-label="E-mail da caixa da ${esc(l.nome)}"></td>
        <td class="esq"><input data-c="responsavel" value="${esc(c.responsavel || "")}" placeholder="Nome" aria-label="Responsável pela ${esc(l.nome)}" style="min-width:120px"></td>
        <td class="esq">${f ? `<span class="urg">■ ${esc(f.msg)}</span>` : c.email ? `<span class="sub">${quando(l) || "ainda não lida"}</span>` : `<span class="sub">não ligada</span>`}</td>
        <td><button class="botao" data-salvar="${l.key}">Guardar</button>${c.email && dados.conectado ? ` <button class="botao primario" data-ler="${l.key}">Ler agora</button>` : ""}</td></tr>`; }).join("") + "</tbody>";
}

function tudo() {
  ligar(); caixas();
  if ($("painel").hidden) return;
  if (ligadas().length === 1) lojasSel = new Set();
  filtros();
  const [de, ate] = intervalo(), [ad, aa] = anterior(de, ate), L = filtradas(), R = calcular(L, de, ate), A = calcular(L, ad, aa);
  kpis(L, R, A); grafico(L, de, ate); calor(L, de, ate); desenharFaixas(R); equipe(de, ate); demandas(R, A); porLoja(de, ate); fila();
  const ult = Math.max(0, ...ligadas().map((l) => l.sincronizado || 0));
  $("atualizado").textContent = ult ? `Lido do Gmail às ${new Date(ult).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}` : "";
}

async function enviar(corpo) {
  const r = await fetch("/api/suporte", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({ erro: `erro ${r.status}` }));
  if (!r.ok || j.erro) throw new Error(j.erro || `erro ${r.status}`);
  return j;
}

document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button"); if (!b || !dados) return;
  if (b.dataset.todas) { lojasSel.clear(); filaToda = false; tudo(); }
  else if (b.dataset.loja) { if (ligadas().length > 1) { lojasSel.has(b.dataset.loja) ? lojasSel.delete(b.dataset.loja) : lojasSel.add(b.dataset.loja); if (lojasSel.size === ligadas().length) lojasSel.clear(); } filaToda = false; tudo(); }
  else if (b.dataset.soLoja) { if (ligadas().length > 1) lojasSel = new Set([b.dataset.soLoja]); filaToda = false; tudo(); scrollTo({ top: 0, behavior: "smooth" }); }
  else if (b.dataset.per) { periodo = b.dataset.per; tudo(); }
  else if (b.dataset.filaMais) { filaToda = true; fila(); }
  else if (b.dataset.tab) { const t = b.dataset.tab, c = b.dataset.col; ordem[t] = [c, ordem[t][0] === c ? -ordem[t][1] : c === "nome" ? 1 : -1]; tudo(); }
  else if (b.dataset.salvar) {
    const tr = b.closest("tr"), loja = b.dataset.salvar;
    b.disabled = true;
    try {
      const j = await enviar({ acao: "caixa", loja, email: tr.querySelector('[data-c="email"]').value, responsavel: tr.querySelector('[data-c="responsavel"]').value });
      dados.caixas = j.caixas; C = montarConversas(dados.msgs, dados.caixas); aviso(""); tudo();
    } catch (e) { aviso(`Não guardou: ${e.message}`, "erro"); }
    b.disabled = false;
  } else if (b.dataset.ler) {
    const loja = b.dataset.ler; b.disabled = true; b.textContent = "Lendo…";
    aviso(`Lendo os e-mails da ${nomeLoja(loja)} no Gmail. Na primeira vez são 60 dias: até 1.000 e-mails por vez.`);
    try {
      const j = await enviar({ acao: "sincronizar", loja });
      await carregar();
      aviso(`${nomeLoja(loja)}: ${nf(j.lidas)} e-mails lidos agora (${nf(j.cliente)} de clientes, ${nf(j.equipe)} da equipe, ${nf(j.ignoradas)} automáticos/propaganda ignorados).${j.faltam ? ` Faltam ${nf(j.faltam)}: clique em Ler agora de novo ou espere a leitura automática (15 em 15 min).` : ""}`, "ok");
    } catch (e) { aviso(`Não leu: ${e.message}`, "erro"); }
    b.disabled = false; b.textContent = "Ler agora";
  }
});
$("pessoa").addEventListener("change", (e) => { pessoa = e.target.value; filaToda = false; tudo(); });
const dica = $("dica");
document.addEventListener("mousemove", (e) => {
  const r = e.target.closest?.("[data-dia],[data-calor]");
  if (!r) { dica.hidden = true; return; }
  if (r.dataset.dia) dica.innerHTML = `<b>${dm(r.dataset.dia)}</b><span><em><i class="m m-re">◆</i>Chegaram</em><b>${r.dataset.ch}</b></span><span><em><i class="m m-ok">●</i>Respondidos</em><b>${r.dataset.rs}</b></span><span><em><i class="m m-cb">■</i>Sem resposta às 23h59</em><b>${r.dataset.sr}</b></span>`;
  else { const [t, v] = r.dataset.calor.split("|"); dica.innerHTML = `<b>${t}</b><span><em>E-mails por hora (média)</em><b>${v}</b></span>`; }
  dica.hidden = false; dica.style.left = Math.min(innerWidth - 240, e.clientX + 14) + "px"; dica.style.top = e.clientY + 14 + "px";
});
carregar();
