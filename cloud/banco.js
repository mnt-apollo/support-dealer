// Banco do Suporte: um Durable Object com SQLite, como no Office, Financeiro e Operacional (de onde o Suporte veio em
// 24/12/2026). Guarda os e-mails das caixas (sem dados do cliente), as marcas de sincronia, o cadastro das caixas e a saúde.
// Regras: cada CREATE num try; gravar só o que mudou; nunca função no SQL em JOIN/IN; no máximo 100 variáveis por consulta.
import { DurableObject } from "cloudflare:workers";

const PARTE = 90;
export function emPartes(lista, f) {
  const out = [];
  for (let i = 0; i < lista.length; i += PARTE) out.push(...f(lista.slice(i, i + PARTE)));
  return out;
}

export class Banco extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    const criar = (f) => { try { f(); } catch {} };
    criar(() => this.sql.exec(`CREATE TABLE IF NOT EXISTS sincronia (fonte TEXT PRIMARY KEY, quando TEXT)`));
    criar(() => this.sql.exec(`CREATE TABLE IF NOT EXISTS dados (chave TEXT PRIMARY KEY, valor TEXT, atualizado TEXT)`));
    // tipo 1 = cliente, 2 = equipe, 0 = ignorado (automático/sistema; `dominio` do remetente só nesses, para conferir).
    criar(() => this.sql.exec(`CREATE TABLE IF NOT EXISTS suporte (id TEXT PRIMARY KEY, loja TEXT, thread TEXT, em INTEGER, tipo INTEGER, demanda TEXT, pedido TEXT, dominio TEXT)`));
    criar(() => this.sql.exec(`CREATE INDEX IF NOT EXISTS suporte_loja_em ON suporte (loja, em)`));
    criar(() => this.sql.exec(`CREATE TABLE IF NOT EXISTS saude (fonte TEXT PRIMARY KEY, nome TEXT, ok INTEGER, msg TEXT, desde TEXT, atualizado TEXT, avisado TEXT)`));
  }

  // ---- Suporte (v1.64)
  suporteNovos(ids) {
    const tem = new Set(emPartes(ids, (p) => this.sql.exec(`SELECT id FROM suporte WHERE id IN (${p.map(() => "?").join(",")})`, ...p).toArray().map((r) => r.id)));
    return ids.filter((id) => !tem.has(id));
  }
  suporteSalvar(linhas) {
    for (const l of linhas) this.sql.exec(`INSERT OR IGNORE INTO suporte VALUES (?,?,?,?,?,?,?,?)`, l.id, l.loja, l.thread, l.em, l.tipo, l.demanda, l.pedido, l.dominio);
    return linhas.length;
  }
  // Mensagens de cliente e equipe desde `desde` (ms), em listas curtas: [loja, thread, em, tipo, demanda, pedido].
  suporteDesde(desde) {
    return this.sql.exec(`SELECT loja, thread, em, tipo, demanda, pedido FROM suporte WHERE tipo > 0 AND em >= ? ORDER BY em`, desde).toArray().map((r) => [r.loja, r.thread, r.em, r.tipo, r.demanda, r.pedido]);
  }
  // Conferência do filtro: contagem por tipo e os domínios mais comuns entre os ignorados (sem endereços).
  suporteDiag(loja, desde) {
    const tipos = this.sql.exec(`SELECT tipo, COUNT(*) n FROM suporte WHERE loja = ? AND em >= ? GROUP BY tipo`, loja, desde).toArray();
    const ignorados = this.sql.exec(`SELECT dominio, COUNT(*) n FROM suporte WHERE loja = ? AND em >= ? AND tipo = 0 GROUP BY dominio ORDER BY n DESC LIMIT 40`, loja, desde).toArray();
    const demandas = this.sql.exec(`SELECT demanda, COUNT(*) n FROM suporte WHERE loja = ? AND em >= ? AND tipo = 1 GROUP BY demanda ORDER BY n DESC`, loja, desde).toArray();
    return { tipos, ignorados, demandas };
  }
  marcarSincronia(fonte, valor) {
    try { this.sql.exec(`INSERT OR REPLACE INTO sincronia VALUES (?, ?)`, fonte, valor || new Date().toISOString()); } catch {}
  }

  sincronia(fonte) {
    try { return this.sql.exec(`SELECT quando FROM sincronia WHERE fonte = ?`, fonte).toArray()[0]?.quando || null; } catch { return null; }
  }

  // Grava só se mudou. `valor` é JSON (objeto ou lista).
  gravar(chave, valor) {
    try {
      const texto = JSON.stringify(valor);
      const atual = this.sql.exec(`SELECT valor FROM dados WHERE chave = ?`, chave).toArray()[0];
      if (atual?.valor === texto) return false;
      this.sql.exec(`INSERT OR REPLACE INTO dados VALUES (?, ?, ?)`, chave, texto, new Date().toISOString());
      return true;
    } catch (e) {
      // v1.57: antes o erro era engolido e a tela dizia "Guardado"; agora volta para quem gravou.
      throw new Error(`Não foi possível guardar no banco: ${e?.message || e}`);
    }
  }

  // Todos os dados cujo nome começa com `prefixo` ({chave: valor}).
  // v1.57: lê, junta e grava numa vez só, dentro do banco. Dois campos do mesmo cartão salvos ao mesmo tempo (ex.: observação
  // e andamento) não apagam mais um ao outro, como acontecia com ler pelo Worker e gravar depois.
  juntar(chave, parcial, seDecidida) {
    const r = this.sql.exec(`SELECT valor FROM dados WHERE chave = ?`, chave).toArray()[0];
    const atual = r ? JSON.parse(r.valor) : {};
    const novo = { ...atual, ...parcial };
    if (seDecidida && !atual.decisao) novo.decisao = seDecidida;
    this.gravar(chave, novo);
    return novo;
  }

  lerPrefixo(prefixo) {
    try {
      const out = {};
      for (const r of this.sql.exec(`SELECT chave, valor FROM dados WHERE chave >= ? AND chave < ?`, prefixo, prefixo + "\uffff").toArray()) out[r.chave] = JSON.parse(r.valor);
      return out;
    } catch { return {}; }
  }

  // Mesmo comportamento do Financeiro: toda rotina chama saude(fonte, nome, ok, msg) no sucesso e no erro.
  saude(fonte, nome, ok, msg = "") {
    try {
      const agora = new Date().toISOString();
      const texto = String(msg || "").slice(0, 300);
      const u = this.sql.exec(`SELECT ok, msg, nome, desde, atualizado, avisado FROM saude WHERE fonte = ?`, fonte).toArray()[0];
      if (ok) {
        if (!u) this.sql.exec(`INSERT INTO saude VALUES (?,?,?,?,?,?,?)`, fonte, nome, 1, "", agora, agora, null);
        else if (!u.ok || u.nome !== nome) this.sql.exec(`UPDATE saude SET ok = 1, nome = ?, msg = ?, desde = ?, atualizado = ? WHERE fonte = ?`, nome, u.ok ? "" : u.msg, u.ok ? u.desde : agora, agora, fonte);
        return;
      }
      if (!u) { this.sql.exec(`INSERT INTO saude VALUES (?,?,?,?,?,?,?)`, fonte, nome, 0, texto, agora, agora, null); return; }
      if (u.ok) { this.sql.exec(`UPDATE saude SET ok = 0, nome = ?, msg = ?, desde = ?, atualizado = ?, avisado = NULL WHERE fonte = ?`, nome, texto, agora, agora, fonte); return; }
      if (u.msg !== texto || u.nome !== nome || Date.parse(agora) - Date.parse(u.atualizado || 0) > 3600e3) this.sql.exec(`UPDATE saude SET nome = ?, msg = ?, atualizado = ? WHERE fonte = ?`, nome, texto, agora, fonte);
    } catch {}
  }

  listaSaude() {
    try { return this.sql.exec(`SELECT fonte, nome, ok, msg, desde, atualizado, avisado FROM saude`).toArray(); } catch { return []; }
  }
}
