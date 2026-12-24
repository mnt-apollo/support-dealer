// Testes do Suporte (node cloud/test.mjs). Rode antes de cada commit. Vieram do Operacional em 24/12/2026.
import assert from "node:assert/strict";
import * as G from "./gmail.js";
import * as S from "../web/suporte-contas.js";
let n = 0;
const t = (nome, fn) => { fn(); n += 1; console.log("ok -", nome); };

t("suporte: tipo, demanda, pedido e conversas", () => {
  const cx = "support@apolloblades.com";
  assert.equal(G.tipoDaMensagem({ from: "Ana <support@apolloblades.com>" }, ["SENT"], cx), 2);
  assert.equal(G.tipoDaMensagem({ from: "John <john@gmail.com>" }, ["INBOX"], cx), 1);
  assert.equal(G.tipoDaMensagem({ from: "Shopify <mailer@shopify.com>", replyTo: "john@gmail.com" }, ["INBOX"], cx), 1);
  assert.equal(G.tipoDaMensagem({ from: "Shopify <mailer@shopify.com>" }, ["INBOX"], cx), 0);
  assert.equal(G.tipoDaMensagem({ from: "x@loja.com", listUnsubscribe: "<mailto:x>" }, ["INBOX"], cx), 0);
  assert.equal(G.tipoDaMensagem({ from: "x@gmail.com" }, ["INBOX", "CATEGORY_PROMOTIONS"], cx), 0);
  assert.equal(G.tipoDaMensagem({ from: cx, autoSubmitted: "auto-replied" }, ["SENT"], cx), 0);
  assert.equal(G.classificar("Where is my order #27688?", ""), "Onde está meu pedido");
  assert.equal(G.classificar("Re: Bestellung", "Ich möchte meine Bestellung stornieren"), "Cancelamento");
  assert.equal(G.classificar("Order", "I still haven't received my package"), "Atraso na entrega");
  assert.equal(G.classificar("Hello", "The knife arrived broken"), "Produto com defeito");
  assert.equal(G.classificar("Hi", "Thanks"), "Outros");
  assert.equal(G.pedidoDe("Where is my order #27688?", ""), "#27688");
  assert.equal(G.pedidoDe("Bestellung Nr. 12345", ""), "#12345");
  const h = 3600e3, t0 = Date.parse("2026-12-15T12:00:00Z");
  const msgs = [["apollo", "a", t0 - h, 2, null, null], ["apollo", "a", t0, 1, "Reembolso", "#1"], ["apollo", "a", t0 + 2 * h, 2, null, null],
    ["apollo", "b", t0, 1, "Outros", null], ["apollo", "c", t0, 2, null, null]];
  const C = S.montarConversas(msgs, { apollo: { responsavel: "Ana" } });
  assert.equal(C.length, 2); // "c" só tem equipe
  const a = C.find((c) => c.thread === "a");
  assert.deepEqual([a.resp.length, a.demanda, a.pedido, a.quem], [1, "Reembolso", "#1", "Ana"]);
  assert.equal(S.semResposta(C, t0 + 3 * h).length, 1); // só a "b"
  const velha = { thread: "v", t0: t0 - 5 * 24 * h, cli: [t0 - 5 * 24 * h], resp: [] };
  assert.equal(S.semResposta([...C, velha], t0 + 3 * h).length, 2);
  assert.equal(S.semRespostaNoPeriodo([...C, velha], "2026-12-15", "2026-12-15", t0 + 3 * h).length, 1); // a "v" chegou antes do período
  const R = S.calcular(C, "2026-12-15", "2026-12-15");
  assert.deepEqual([R.chegaram, R.respondidos, R.novas.length, R.med], [2, 1, 2, 2]);
});

console.log(`${n} testes ok`);

// Os scripts da página são módulos; declaração repetida derruba a página inteira. Confere a sintaxe de todos.
{
  const { readdirSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  for (const pasta of ["../web/", "./"]) {
    const dir = new URL(pasta, import.meta.url);
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) {
      try { execFileSync(process.execPath, ["--experimental-default-type=module", "--check", new URL(f, dir).pathname], { stdio: "pipe" }); }
      catch (e) { console.error(`${pasta}${f}: ${String(e.stderr || e.message).split("\n").slice(0, 5).join(" ")}`); process.exitCode = 1; }
    }
  }
}
