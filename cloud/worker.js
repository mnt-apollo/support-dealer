// support-dealer: confere o login (Cloudflare Access), confere no Office se a pessoa tem o espaço e entrega a pasta web/.
import { authenticate } from "./auth.js";

const texto = (msg, status) => new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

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

    if (env.PORTAL?.registrar && !url.pathname.startsWith("/api/") && /^\/$|\.html$/.test(url.pathname)) {
      ctx.waitUntil(env.PORTAL.registrar({ app, email: user.email, caminho: url.pathname, metodo: request.method, pais: request.cf?.country || "", ip: request.headers.get("CF-Connecting-IP") || "" }).catch(() => {}));
    }

    if (url.pathname === "/api/eu") return json(user);
    // Menu da barra lateral: o mesmo que a pessoa vê no Office.
    if (url.pathname === "/api/menu") return json(eu || {});
    if (url.pathname.startsWith("/api/")) return json({ erro: "não encontrado" }, 404);

    return env.ASSETS.fetch(request);
  },
};
