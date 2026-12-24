// Login pela Cloudflare Access, no mesmo padrão do Office e do Financeiro.
// O Access coloca na requisição um token assinado com o e-mail de quem entrou.
// Conferir a assinatura aqui garante que ninguém chega aos números por fora do login.

const CERTS_TTL = 3600 * 1000;
let certs = { issuer: "", keys: new Map(), at: 0 };

export async function authenticate(request, env) {
  const team = (env.ACCESS_TEAM_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const aud = env.ACCESS_AUD || "";
  if (!team || !aud) throw new Error("O login do support-dealer ainda não foi configurado (ACCESS_TEAM_DOMAIN e ACCESS_AUD).");
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) throw new Error("Entre pelo login da empresa.");

  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Login inválido.");
  const header = JSON.parse(base64UrlText(parts[0]));
  const payload = JSON.parse(base64UrlText(parts[1]));
  if (header.alg !== "RS256") throw new Error("Login inválido.");

  const issuer = `https://${team}`;
  const key = await publicKey(issuer, header.kid);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, base64UrlBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  const t = Date.now() / 1000;
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!valid || payload.iss !== issuer || !auds.includes(aud) || !(payload.exp > t) || (payload.nbf && payload.nbf > t + 60)) {
    throw new Error("Login inválido ou vencido. Recarregue a página.");
  }

  const email = String(payload.email || "").toLowerCase();
  if (!email.includes("@")) throw new Error("Login sem e-mail.");
  const allowed = (env.ALLOWED_EMAILS || "").toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(email)) throw new Error("Este e-mail não tem acesso ao support-dealer.");
  return { email, name: displayName(email) };
}

async function publicKey(issuer, kid) {
  const fresh = certs.issuer === issuer && Date.now() - certs.at < CERTS_TTL;
  if (!fresh || !certs.keys.has(kid)) {
    const res = await fetch(`${issuer}/cdn-cgi/access/certs`);
    if (!res.ok) throw new Error("Não foi possível conferir o login agora.");
    const { keys = [] } = await res.json();
    const map = new Map();
    for (const jwk of keys) {
      map.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    }
    certs = { issuer, keys: map, at: Date.now() };
  }
  const key = certs.keys.get(kid);
  if (!key) throw new Error("Login inválido.");
  return key;
}

function base64UrlBytes(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function base64UrlText(s) {
  return new TextDecoder().decode(base64UrlBytes(s));
}

// "matheus.souza@apolloentity.com" vira "Matheus".
export function displayName(email) {
  const first = email.split("@")[0].split(/[._-]/)[0] || email;
  return first.charAt(0).toUpperCase() + first.slice(1);
}
