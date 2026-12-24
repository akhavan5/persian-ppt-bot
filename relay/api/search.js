// رله‌ی واحد Tavily + Exa + Gamma روی Vercel (Edge) — فایل: api/search.js ← آدرس نهایی: https://<پروژه>.vercel.app/api/search
// متغیر محیطی لازم در Vercel: RELAY_TOKEN
// هدر x-relay-target: «tavily»، «exa» (پیش‌فرض، سازگار با قبل)، «gamma» (مسیر در x-relay-path) یا «gamma-file» (آدرس در x-relay-url)
export const config = { runtime: "edge" };

const UA = "persian-ppt-bot/1.0 (+https://pptsaz.ir)";
const forbidden = () => new Response("forbidden", { status: 403 });

function reply(r) {
  const headers = { "content-type": r.headers.get("content-type") || "application/json" };
  for (const h of ["retry-after", "cf-ray"]) if (r.headers.get(h)) headers[h] = r.headers.get(h);
  return new Response(r.body, { status: r.status, headers });
}

export default async function handler(req) {
  const token = process.env.RELAY_TOKEN;
  if (!token || req.headers.get("x-relay-token") !== token) return forbidden();
  const target = (req.headers.get("x-relay-target") || "").toLowerCase();

  if (target === "gamma") {
    const path = req.headers.get("x-relay-path") || "";
    const url = new URL(path, "https://public-api.gamma.app");
    if (url.host !== "public-api.gamma.app" || !url.pathname.startsWith("/v1.0/")) return forbidden();
    const headers = { "user-agent": UA, accept: "application/json", "x-api-key": req.headers.get("x-api-key") || "" };
    const type = req.headers.get("content-type");
    if (type) headers["content-type"] = type;
    const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();
    return reply(await fetch(url, { method: req.method, headers, body }));
  }

  if (target === "gamma-file") {
    let url;
    try { url = new URL(req.headers.get("x-relay-url") || ""); } catch { return forbidden(); }
    if (url.protocol !== "https:" || !(url.hostname === "gamma.app" || url.hostname.endsWith(".gamma.app"))) return forbidden();
    return reply(await fetch(url, { headers: { "user-agent": UA } }));
  }

  const tavily = target === "tavily";
  const r = await fetch(tavily ? "https://api.tavily.com/search" : "https://api.exa.ai/search", {
    method: "POST",
    headers: tavily
      ? { "content-type": "application/json", authorization: req.headers.get("authorization") || "" }
      : { "content-type": "application/json", "x-api-key": req.headers.get("x-api-key") || "" },
    body: await req.text(),
  });
  return reply(r);
}
