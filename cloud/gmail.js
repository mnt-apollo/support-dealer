// Suporte (v1.64, Matheus 17/12/2026): leitura das caixas de e-mail das lojas no Gmail (Google Workspace).
// SOMENTE LEITURA (escopo gmail.readonly). Conta de serviço do Google Cloud com delegação em todo o domínio: o Worker
// assina um JWT com a chave da conta (segredo GOOGLE_SERVICE_ACCOUNT, o JSON inteiro) e pede um token "em nome" da caixa.
// Do e-mail fica só: id, conversa (thread), horário, tipo (cliente/equipe/ignorado), demanda, nº do pedido e, nos
// ignorados, o domínio do remetente (para conferir o filtro). Nome, endereço e texto do cliente NÃO são guardados:
// o assunto e o começo do texto (snippet) só passam por `classificar` e são descartados.

export const ESCOPO = "https://www.googleapis.com/auth/gmail.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me/";

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlTexto = (s) => b64url(new TextEncoder().encode(s));
function pemParaBytes(pem) {
  const b = atob(String(pem).replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out.buffer;
}

export function contaDeServico(env) {
  if (!env.GOOGLE_SERVICE_ACCOUNT) return null;
  try {
    const sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT);
    return sa.client_email && sa.private_key ? sa : null;
  } catch { return null; }
}

// Token de 1 h por caixa, guardado em memória enquanto o Worker vive.
const tokens = new Map();
export async function tokenDaCaixa(env, caixa) {
  const t = tokens.get(caixa);
  if (t && t.exp > Date.now() + 120e3) return t.valor;
  const sa = contaDeServico(env);
  if (!sa) throw new Error("Falta o segredo GOOGLE_SERVICE_ACCOUNT (chave JSON da conta de serviço) no Worker.");
  const agora = Math.floor(Date.now() / 1000);
  const corpo = `${b64urlTexto(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64urlTexto(JSON.stringify({ iss: sa.client_email, sub: caixa, scope: ESCOPO, aud: TOKEN_URL, iat: agora, exp: agora + 3600 }))}`;
  const chave = await crypto.subtle.importKey("pkcs8", pemParaBytes(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const assinatura = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch(TOKEN_URL, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${corpo}.${b64url(assinatura)}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    const e = j.error_description || j.error || `erro ${r.status}`;
    // Mensagens mais comuns, em português.
    if (/unauthorized_client/i.test(j.error || "")) throw new Error(`O Google recusou: a delegação em todo o domínio não está liberada para esta conta de serviço com o escopo gmail.readonly (Admin do Google › Segurança › Controles de API). (${e})`);
    if (/invalid_grant/i.test(j.error || "")) throw new Error(`O Google recusou a caixa ${caixa}: confira se o endereço existe nesta organização. (${e})`);
    throw new Error(`Token do Google: ${e}`);
  }
  tokens.set(caixa, { valor: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
  return j.access_token;
}

export async function gmail(token, caminho, params = {}) {
  const u = new URL(API + caminho);
  for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) u.searchParams.append(k, x);
  for (let tentativa = 0; ; tentativa++) {
    const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500) && tentativa < 2) { await new Promise((ok) => setTimeout(ok, 800 * (tentativa + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    throw new Error(`Gmail ${r.status}: ${j.error?.message || "sem mensagem"}`);
  }
}

// ---------------------------------------------------------------- regras (puras, testadas em cloud/test.mjs)

const enderecos = (s) => (String(s || "").match(/[^\s<>,"']+@[^\s<>,"']+/g) || []).map((x) => x.toLowerCase());
export const dominio = (s) => (enderecos(s)[0] || "").split("@")[1] || "";
const AUTOMATICO = /(^|[.@_-])(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|notify|alerts?|bounce|newsletter|news|marketing|info@.*\.(shopify|paypal))/i;
const DOMINIOS_SISTEMA = /(^|\.)(shopify\.com|shopifyemail\.com|paypal\.com|paypal\.[a-z.]+|stripe\.com|google\.com|googlemail\.com|facebookmail\.com|meta\.com|klaviyo\.com|klaviyomail\.com|17track\.net|aliexpress\.com|amazon\.[a-z.]+|trustpilot\.com|judge\.me|loox\.io|gorgias\.com|zendesk\.com|apple\.com|microsoft\.com|linkedin\.com|tiktok\.com|mailchimp\.com|sendgrid\.net|wiio\.|flowborder\.com)$/i;

// tipo: 1 = cliente, 2 = equipe (enviado pela caixa), 0 = ignorado (automático, sistema, propaganda).
// `cab` = cabeçalhos {from, to, replyTo, autoSubmitted, precedence, listUnsubscribe}; `labels` do Gmail.
export function tipoDaMensagem(cab, labels, caixa) {
  const de = enderecos(cab.from)[0] || "", dom = de.split("@")[1] || "", dCaixa = String(caixa).toLowerCase().split("@")[1];
  if ((labels || []).includes("SENT") || de === String(caixa).toLowerCase()) return /^(auto-generated|auto-replied)/i.test(cab.autoSubmitted || "") ? 0 : 2;
  if ((labels || []).some((l) => /^CATEGORY_(PROMOTIONS|SOCIAL|FORUMS)$/.test(l))) return 0;
  // Formulário de contato da Shopify (e afins): chega de um endereço do sistema, com o cliente no Reply-To.
  const resp = enderecos(cab.replyTo).find((x) => x !== de && !AUTOMATICO.test(x) && x.split("@")[1] !== dCaixa);
  if (resp && (DOMINIOS_SISTEMA.test(dom) || AUTOMATICO.test(de))) return 1;
  if (dom === dCaixa) return 0; // outra caixa da própria loja (avisos internos)
  if (DOMINIOS_SISTEMA.test(dom) || AUTOMATICO.test(de)) return 0;
  if (/^(auto-generated|auto-replied)/i.test(cab.autoSubmitted || "")) return 0;
  if (/^(bulk|list|junk)$/i.test(String(cab.precedence || "").trim())) return 0;
  if (cab.listUnsubscribe) return 0;
  return 1;
}

// Demanda pelo assunto + começo do texto. Lojas em vários idiomas: inglês, alemão, holandês, norueguês, francês,
// espanhol, italiano e português. A ORDEM importa (a primeira que casa vale). Ajustar com a conferência da página.
export const DEMANDAS = [
  ["Chargeback ou disputa", /chargeback|\bdispute|disputa|paypal (case|claim)|\bclaim\b|bank(en)? (has|will)|reklamation bei/],
  ["Cancelamento", /cancel|annul|stornier|storno|avbestill|kansell|opzeggen|annuleer|anular/],
  ["Reembolso", /refund|money back|reembols|rückerstatt|erstattung|geld zurück|terugbetal|refusjon|pengene? tilbake|rimbors|rembourse|devolver (o|meu) dinheiro/],
  ["Troca ou devolução", /\breturn|exchange|devolu|\btroca|trocar|retour|rücksend|umtausch|zurückschick|\bretur|bytte|ruilen|\breso\b|cambiar|échange|échanger/],
  ["Produto com defeito", /broken|damaged|defect|faulty|not working|doesn.?t work|stopped working|kaputt|beschädigt|defekt|ødelagt|skadet|\bstuk\b|kapot|defeito|quebrad|danificad|\brotto|cassé|abîmé|roto\b/],
  ["Tamanho ou medida", /\bsize|sizing|too (small|big|large|tight|loose)|größe|groesse|størrelse|\bmaat\b|tamanho|taglia|taille|talla\b/],
  ["Alterar endereço", /(change|wrong|update|correct|new).{0,20}address|address.{0,15}(change|wrong|update|correct)|adresse (ändern|falsch|endre|feil)|adres wijzig|endere[çc]o|cambiar (la )?direcci|changer (d.)?adresse/],
  ["Pagamento ou cobrança", /payment|charged twice|double charged|charged (me )?(two|2)|invoice|receipt|\bzahlung|rechnung|betaling|faktura|pagamento|cobran|fattura|paiement|factura|klarna|afterpay|\bvat\b|customs (fee|charge|duty)|zoll|toll/],
  ["Atraso na entrega", /delay|\blate\b|still (not|haven|hasn|didn)|not (yet )?(arrived|received|delivered)|haven.?t (received|got)|never (arrived|received)|verspät|noch nicht|nicht angekommen|nicht erhalten|forsink|ikke mottatt|ikke kommet|vertraag|nog niet|niet ontvangen|atras|n[ãa]o (chegou|recebi)|ritardo|en retard|pas reçu/],
  ["Onde está meu pedido", /track|where is my|order status|shipping|shipped|delivery|deliver|sendung|lieferung|wo ist|versand|sporing|levering|hvor er|bestilling|bezorging|waar is|pakket|rastre|entrega|meu pedido|spedizione|livraison|colis|where.{0,10}(order|package|parcel)/],
  ["Dúvida antes da compra", /do you (have|ship|sell)|can i (order|buy|get)|in stock|available|discount|coupon|promo code|vorrätig|rabatt|auf lager|tilgjengelig|op voorraad|korting|dispon[íi]vel|desconto|cupom/],
];
export function classificar(assunto, texto) {
  const s = `${assunto || ""} ${texto || ""}`.toLowerCase().replace(/^\s*(re|aw|sv|fwd?|wg|antw)\s*:\s*/g, "");
  for (const [n, re] of DEMANDAS) if (re.test(s)) return n;
  return "Outros";
}

// Nº do pedido: "#27688", "order 27688", "Bestellung Nr. 27688", "#AB27688".
export function pedidoDe(assunto, texto) {
  const s = `${assunto || ""} ${texto || ""}`;
  const m = s.match(/#\s?([A-Z]{0,3}\d{4,7})\b/i) || s.match(/\b(?:order|bestellung|bestilling|bestelling|pedido|commande|ordine)\s*(?:no\.?|nr\.?|number|nummer|n[ºo°]\.?)?\s*:?\s*#?\s?(\d{4,7})\b/i);
  return m ? `#${m[1].toUpperCase()}` : null;
}

// ---------------------------------------------------------------- coleta de uma caixa

const CABS = ["From", "To", "Reply-To", "Subject", "Auto-Submitted", "Precedence", "List-Unsubscribe"];
export const DIAS_INICIO = 60;
const POR_RODADA = 1000; // mensagens novas lidas por vez (v1.65: era 250; a 1ª carga da Apollo tinha ~6.500 e-mails)

// `b` = banco. Lista as mensagens desde a última sincronia (com 1 h de folga), lê só as que ainda não estão guardadas,
// guarda e avança a marca quando a lista inteira foi lida. Devolve contagens.
export async function sincronizarCaixa(env, b, loja, caixa) {
  const marca = `suporte:${loja}`;
  const ultima = Number((await b.sincronia(marca)) || 0);
  const desde = ultima ? ultima - 3600 : Math.floor(Date.now() / 1000) - DIAS_INICIO * 86400;
  const token = await tokenDaCaixa(env, caixa);
  const ids = [];
  let pagina = null, maiorData = 0;
  do {
    const j = await gmail(token, "messages", { q: `after:${desde} -in:chats`, maxResults: 500, ...(pagina ? { pageToken: pagina } : {}) });
    for (const m of j.messages || []) ids.push(m.id);
    pagina = j.nextPageToken;
  } while (pagina && ids.length < 20000);
  const novos = await b.suporteNovos(ids);
  const agora = novos.slice(0, POR_RODADA);
  const linhas = [];
  for (let i = 0; i < agora.length; i += 25) {
    const lote = await Promise.all(agora.slice(i, i + 25).map((id) => gmail(token, `messages/${id}`, { format: "metadata", metadataHeaders: CABS })));
    for (const m of lote) {
      const h = Object.fromEntries((m.payload?.headers || []).map((x) => [x.name.toLowerCase(), x.value]));
      const cab = { from: h.from, to: h.to, replyTo: h["reply-to"], autoSubmitted: h["auto-submitted"], precedence: h.precedence, listUnsubscribe: h["list-unsubscribe"] };
      const tipo = tipoDaMensagem(cab, m.labelIds, caixa);
      const em = Number(m.internalDate) || 0;
      maiorData = Math.max(maiorData, em);
      linhas.push({
        id: m.id, loja, thread: m.threadId, em, tipo,
        demanda: tipo === 1 ? classificar(h.subject, m.snippet) : null,
        pedido: tipo !== 0 ? pedidoDe(h.subject, m.snippet) : null,
        dominio: tipo === 0 ? dominio(h.from) : null,
      });
    }
  }
  if (linhas.length) await b.suporteSalvar(linhas);
  const terminou = novos.length <= POR_RODADA;
  // Marca = início da rodada (o "after:" do Gmail é por segundo); só avança quando não ficou nada para trás.
  if (terminou) await b.marcarSincronia(marca, String(Math.floor(Date.now() / 1000)));
  return { listadas: ids.length, novas: novos.length, lidas: linhas.length, faltam: Math.max(0, novos.length - linhas.length), cliente: linhas.filter((l) => l.tipo === 1).length, equipe: linhas.filter((l) => l.tipo === 2).length, ignoradas: linhas.filter((l) => l.tipo === 0).length };
}
