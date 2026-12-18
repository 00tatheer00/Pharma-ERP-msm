// Minimal stand-in for Supabase on localhost:54321, for local end-to-end tests only.
import http from "node:http";
import crypto from "node:crypto";

const SECRET = "super-secret-jwt-token-with-at-least-32-characters-long";
const USERS = {
  "admin@test.pk": { id: "11111111-1111-1111-1111-111111111111", password: "pass1234" },
  "cashier@test.pk": { id: "22222222-2222-2222-2222-222222222222", password: "pass1234" },
  "inventory@test.pk": { id: "33333333-3333-3333-3333-333333333333", password: "pass1234" },
};
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
export function sign(payload) {
  const h = b64({ alg: "HS256", typ: "JWT" }), p = b64(payload);
  const s = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}
function verify(token) {
  const [h, p, s] = (token || "").split(".");
  if (!s) return null;
  const ok = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url") === s;
  return ok ? JSON.parse(Buffer.from(p, "base64url").toString()) : null;
}
const userObj = (email, id) => ({ id, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
function session(email, id) {
  const now = Math.floor(Date.now() / 1000);
  return { access_token: sign({ sub: id, role: "authenticated", aud: "authenticated", email, exp: now + 3600, iat: now }),
    token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r-" + id, user: userObj(email, id) };
}
const send = (res, code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(body === undefined ? "" : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const body = await readBody(req);
  const bearer = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (url.pathname === "/auth/v1/token") {
    const data = JSON.parse(body.toString() || "{}");
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const id = String(data.refresh_token || "").slice(2);
      const email = Object.keys(USERS).find((e) => USERS[e].id === id);
      return email ? send(res, 200, session(email, id)) : send(res, 400, { error: "invalid_grant" });
    }
    const u = USERS[data.email];
    if (!u || u.password !== data.password) return send(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials" });
    return send(res, 200, session(data.email, u.id));
  }
  if (url.pathname === "/auth/v1/user") {
    const c = verify(bearer);
    if (!c || c.role !== "authenticated") return send(res, 401, { msg: "invalid token" });
    return send(res, 200, userObj(c.email, c.sub));
  }
  if (url.pathname === "/auth/v1/logout") return send(res, 204);
  if (url.pathname.startsWith("/storage/v1/object/")) return send(res, 200, { Key: url.pathname.slice(19) });
  if (url.pathname.startsWith("/rest/v1/")) {
    const target = "http://localhost:3001" + url.pathname.slice(8) + url.search;
    const headers = { ...req.headers }; delete headers.host; delete headers["content-length"];
    const r = await fetch(target, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
    const out = Buffer.from(await r.arrayBuffer());
    const h = {}; r.headers.forEach((v, k) => { if (!["content-encoding", "transfer-encoding", "content-length"].includes(k)) h[k] = v; });
    res.writeHead(r.status, h); return res.end(out);
  }
  send(res, 404, { msg: "not mocked: " + url.pathname });
}).listen(54321, () => console.log("gateway on 54321"));
