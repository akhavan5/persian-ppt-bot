// رندر صفحه‌های سئو (کلیدواژه‌ای). داده‌ها در landing-data.ts هستند.
import { PAGES, PAGE_BY_SLUG, type Page, type Section } from "./landing-data";
import { POSTS, POST_BY_SLUG } from "./blog-data";
import { IMG_CSS, heroAlt, heroFigure, heroImages, heroPreload, imageNode, imageTags, pageImagePaths, stepsAlt, stepsFigure, stepsSection } from "./seo-images";

export const BRAND = "پاورپوینت‌ساز فارسی";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// [متن](/مسیر) → لینک داخلی
export const inline = (s: string) => esc(s)
  .replace(/\[([^\]]+)\]\((\/(?!\/)[A-Za-z0-9\-#/._]*)\)/g, (_m, t: string, h: string) => `<a href="${h}"${/\.zip$/.test(h) ? " download" : ""}>${t}</a>`)
  .replace(/\[([^\]]+)\]\((https:\/\/t\.me\/[A-Za-z0-9_]+)\)/g, '<a href="$2" rel="noopener" target="_blank">$1</a>');
export const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
export const jsonLd = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");

export const fa = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
export const faDate = (iso: string) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

/** گره‌های مشترک داده‌ی ساختاریافته‌ی همه‌ی صفحه‌های Worker (سازمان و وب‌سایت)؛ یک‌جا تعریف شده تا با صفحه‌ی اصلی هماهنگ بماند. */
export function siteNodes(SITE: string) {
  return [
    {
      "@type": "Organization", "@id": `${SITE}/#org`, name: BRAND, alternateName: ["pptsaz", "pptsaz.ir", "پاورپوینت ساز فارسی", "پاورپوینت ساز", "پاور ساز", "اسلایدساز"], url: `${SITE}/`,
      logo: { "@type": "ImageObject", url: `${SITE}/icon-512.png`, width: 512, height: 512 }, description: "ابزار آنلاین ساخت پاورپوینت فارسی و قابل‌ویرایش با هوش مصنوعی", email: "info@pptsaz.ir",
      contactPoint: { "@type": "ContactPoint", email: "info@pptsaz.ir", url: "https://t.me/pptsaz_bot", contactType: "customer support", areaServed: "IR", availableLanguage: "fa" }, sameAs: ["https://t.me/pptsaz_bot"],
    },
    { "@type": "WebSite", "@id": `${SITE}/#website`, name: BRAND, alternateName: ["پاورپوینت ساز فارسی", "پاورپوینت ساز", "پاور ساز", "اسلایدساز", "pptsaz.ir"], url: `${SITE}/`, inLanguage: "fa-IR", publisher: { "@id": `${SITE}/#org` } },
  ];
}

/** Google Analytics 4 (gtag.js) برای pptsaz.ir؛ Measurement ID: G-7W4KTFJGE9. اول head قرار می‌گیرد. */
export const GA_SCRIPT = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-7W4KTFJGE9"></script>
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config','G-7W4KTFJGE9');
</script>`;

/** اسکریپت تبلیغ بومی یکتانت؛ در head همه‌ی صفحه‌های سئو و وبلاگ، قبل از اسکریپت مدیاد. */
export const YEKTANET_SCRIPT = `<script>
!function(e,t,n){
  e.yektanetAnalyticsObject=n,
  e[n]=e[n]||function(){e[n].q.push(arguments)},
  e[n].q=e[n].q||[];
  var a=t.getElementsByTagName("head")[0],
      r=new Date,
      c="https://cdn.yektanet.ir/superscript-v2/Pq312DDt/native-49323/yn_pub.js?v="
          +r.getFullYear().toString()+"0"+r.getMonth()+"0"+r.getDate()+"0"+r.getHours(),
      s=t.createElement("link");
  s.rel="preload",
  s.as="script",
  s.href=c,
  a.appendChild(s);
  var l=t.createElement("script");
  l.async=!0,
  l.src=c,
  a.appendChild(l);
}(window,document,"yektanet");
</script>`;

/** اسکریپت مدیاد (mediaad). */
export const MEDIAAD_SCRIPT = `<script type="text/javascript">
(function () {
  const head = document.getElementsByTagName("head")[0];
  const script = document.createElement("script");
  script.type = "text/javascript";
  script.async = true;
  script.src = "https://s1.mediaad.org/serve/pptsaz.ir/loader.js";
  head.appendChild(script);
})();
</script>`;

/** جایگاه تبلیغ تصویری یکتانت (زیر بخش مقاله‌های مرتبط). فقط در محتوای اصلی (داخل article) قرار می‌گیرد، نه سایدبار؛ شناسه را تغییر ندهید و کلاس/آیدی حاوی ad/banner به آن اضافه نکنید. */
export const YEKTANET_SLOT = `<div id="pos-article-display-124201"></div>`;

/** چهار جایگاه تبلیغ مدیاد؛ بالای بخش مقاله‌های مرتبط. شناسه‌ها را تغییر ندهید. */
export const MEDIAAD_BESIDE_YEKTANET_SLOTS = `<div id="mediaad-Rly2g" ></div> <div id="mediaad-6pnV7"></div> <div id="mediaad-B3z4d" ></div> <div id="mediaad-9yw2Y" ></div> <div id="mediaad-JR4kY" ></div>`;

/** جایگاه تبلیغ مدیاد؛ زیر تصویر اصلی. شناسه را تغییر ندهید. */
export const MEDIAAD_HERO_SLOT = `<div id="mediaad-rm4mJ" ></div>`;

/** جایگاه تبلیغ مدیاد؛ زیر بخش‌های محتوایی. شناسه را تغییر ندهید. */
export const MEDIAAD_CONTENT_SLOT = `<div style="text-align:center;margin:16px 0"><a href="https://1xai.ir/?utm_source=pptsaz&amp;utm_medium=banner&amp;utm_campaign=grant7" target="_blank" rel="noopener"><img src="/img/1xai-728x90.png" srcset="/img/1xai-728x90.png 1x, /img/1xai-728x90-2x.png 2x" width="728" height="90" alt="1xAi؛ همهٔ هوش‌های مصنوعی در یک‌جا" loading="lazy" decoding="async" style="max-width:100%;height:auto;border-radius:8px"></a></div>`;

/** جایگاه تبلیغ چسبان مدیاد؛ خودش جای نمایش را پیدا می‌کند، فقط یک‌بار در هر صفحه (قبل از فوتر). شناسه را تغییر ندهید. */
export const MEDIAAD_STICKY_SLOT = `<div id="mediaad-3e9jx" ></div>
<div id="mediaad-jgzw8"></div>
<div id="mediaad-DAqEP"></div>
<div id="mediaad-v9vV2"></div>
<div id="mediaad-2vpgl" ></div>
<div id="mediaad-y3OND" ></div>`;

/** سربرگ‌های امنیتی و کش مشترک پاسخ‌های HTML ساخته‌شده در Worker. stale-while-revalidate: بازدید بعد از انقضا هم فوری جواب می‌گیرد. */
export const HTML_HEADERS: Record<string, string> = {
  "content-type": "text/html; charset=utf-8", "content-language": "fa",
  "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400", vary: "Accept-Encoding",
  "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()", "strict-transport-security": "max-age=31536000; includeSubDomains",
};

/** اگر صفحه بخش «مرحله‌ای» (steps) دارد، همان مراحل ظاهرشده را به‌صورت HowTo معرفی می‌کند (بدون متن اضافه که در صفحه دیده نشود). */
export function howToNode(url: string, sections: Section[]) {
  const sec = sections.find((x) => x.steps && x.steps.length >= 3);
  if (!sec?.steps) return undefined;
  return {
    "@type": "HowTo", "@id": `${url}#howto`, name: sec.h2, inLanguage: "fa-IR", isPartOf: { "@id": `${url}#webpage` },
    step: sec.steps.map((x, i) => ({ "@type": "HowToStep", position: i + 1, name: x.t, text: plain(x.d) })),
  };
}

/** مسیر → صفحه‌ی سئو (با یا بدون اسلش پایانی). */
export function findLanding(pathname: string): { page: Page; trailingSlash: boolean } | undefined {
  const m = /^\/([a-z0-9-]+)(\/?)$/.exec(pathname);
  if (!m) return undefined;
  const page = PAGE_BY_SLUG.get(m[1]);
  return page ? { page, trailingSlash: m[2] === "/" } : undefined;
}

/** ورودی‌های sitemap برای همه‌ی صفحه‌ها. */
export function landingSitemapEntries(site: string): string {
  return PAGES.map((p) => `  <url>\n    <loc>${site}/${p.slug}</loc>\n    <lastmod>${p.updated}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n${imageTags(site, pageImagePaths("landing", p.slug, !!stepsSection(p.sections)))}  </url>\n`).join("");
}

export const LANDING_PATHS = PAGES.map((p) => `/${p.slug}`);

export const CSS = `@font-face{font-family:Vazirmatn;font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/Vazirmatn-Regular.woff2) format("woff2"),url(https://fonts.gstatic.com/s/vazirmatn/v16/Dxxo8j6PP2D_kU2muijlGMWWMmk.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC}
@font-face{font-family:Vazirmatn;font-style:normal;font-weight:700;font-display:swap;src:url(/fonts/Vazirmatn-Bold.woff2) format("woff2"),url(https://fonts.gstatic.com/s/vazirmatn/v16/Dxxo8j6PP2D_kU2muijlGMWWMmk.woff2) format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC}
html:root body,html:root body *:not(svg):not(svg *):not(code):not(pre):not(kbd){font-family:Vazirmatn,Tahoma,"Segoe UI",Arial,sans-serif!important}
:root{--bg:#f8faff;--card:#fff;--text:#0f1b33;--muted:#5b6b86;--line:#e3e9f5;--primary:#2563eb;--primary-2:#06b6d4;--soft:#eef4ff;--radius:16px;--shadow:0 1px 2px rgba(15,27,51,.05),0 10px 30px rgba(37,99,235,.08)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:70px}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.9 Vazirmatn,Tahoma,system-ui,sans-serif;background-image:radial-gradient(900px 420px at 85% -80px,#dbe8ff 0,transparent 70%),radial-gradient(700px 360px at 5% 0,#d9f6fb 0,transparent 70%);background-repeat:no-repeat}
a{color:var(--primary)}
.wrap{max-width:860px;margin:0 auto;padding:0 18px}
.wide{max-width:1040px}
header.top{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.88);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
header .in{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px}
.brand{white-space:nowrap;flex-shrink:0;display:flex;align-items:center;gap:10px;font-weight:800;font-size:1.05rem;color:var(--text);text-decoration:none}
.brand i{font-style:normal;display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,var(--primary),var(--primary-2));color:#fff;font-size:20px;box-shadow:0 6px 16px rgba(37,99,235,.3)}
nav.links{display:flex;gap:12px;flex-wrap:nowrap}
nav.links a{color:var(--muted);text-decoration:none;font-size:.86rem;font-weight:600;white-space:nowrap}
nav.links a:hover,nav.links a[aria-current]{color:var(--primary)}
@media(max-width:1180px){nav.links{display:none}}
.btn{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:12px;padding:12px 24px;font-weight:700;cursor:pointer;text-decoration:none;background:linear-gradient(135deg,var(--primary),#1d4ed8);color:#fff;box-shadow:0 6px 18px rgba(37,99,235,.28);transition:.15s}
.btn:hover{transform:translateY(-1px);box-shadow:0 10px 22px rgba(37,99,235,.34)}
.btn.ghost{background:#fff;color:var(--text);border:1px solid var(--line);box-shadow:none}
.btn.ghost:hover{border-color:var(--primary);color:var(--primary)}
.btn.sm{padding:7px 16px;font-size:.88rem;border-radius:10px}
.crumb{padding:16px 0 0;font-size:.85rem;color:var(--muted)}
.crumb ol{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0}
.crumb li+li::before{content:"‹";margin-inline-end:6px;color:#9aa8c2}
.crumb a{color:var(--muted);text-decoration:none}.crumb a:hover{color:var(--primary)}
.hero{text-align:center;padding:30px 0 22px}
h1{font-size:clamp(1.55rem,4.2vw,2.35rem);margin:0 0 14px;line-height:1.55;font-weight:800}
h1 em{font-style:normal;background:linear-gradient(135deg,var(--primary),var(--primary-2));-webkit-background-clip:text;background-clip:text;color:transparent;padding:.25em .1em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.lead{font-size:1.07rem;color:var(--muted);margin:0 auto 22px;max-width:720px}
.cta-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.trust{display:flex;gap:8px 18px;justify-content:center;flex-wrap:wrap;color:var(--muted);font-size:.86rem;margin:18px 0 6px}
.trust span{unicode-bidi:isolate;direction:rtl}
article section{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:22px 24px;margin:18px 0}
h2{font-size:1.28rem;margin:0 0 10px;font-weight:800;line-height:1.6}
h3{font-size:1rem;margin:0 0 4px}
p{margin:0 0 12px}
ul{margin:0 0 12px;padding-inline-start:22px}li{margin-bottom:6px}
ol.steps{list-style:none;counter-reset:s;margin:0 0 6px;padding:0;display:grid;gap:12px}
ol.steps li{counter-increment:s;display:grid;grid-template-columns:36px 1fr;gap:12px;margin:0}
ol.steps li::before{content:counter(s,persian);display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--soft);color:var(--primary);font-weight:800}
ol.steps p{margin:0;color:var(--muted);font-size:.95rem}
.tbl{overflow-x:auto;margin:6px 0 12px;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;min-width:420px;font-size:.95rem}
th,td{padding:10px 14px;text-align:right;border-bottom:1px solid var(--line);vertical-align:top}
th{background:var(--soft);font-weight:700}
tr:last-child td{border-bottom:0}
td:first-child{white-space:nowrap;font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips a{display:inline-block;border:1px dashed #c5d3ee;border-radius:999px;padding:5px 14px;font-size:.9rem;color:var(--text);text-decoration:none;background:#fff}
.chips a:hover{border-color:var(--primary);color:var(--primary)}
details{border:1px solid var(--line);border-radius:12px;background:#fff;margin-bottom:10px}
summary{cursor:pointer;font-weight:700;padding:13px 16px;list-style:none;display:flex;justify-content:space-between;gap:10px}
summary::after{content:"+";color:var(--primary);font-size:1.3rem;line-height:1}
details[open] summary::after{content:"−"}
summary::-webkit-details-marker{display:none}
details p{padding:0 16px 14px;margin:0;color:#34415c}
.rel{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
.rel a{display:block;border:1px solid var(--line);border-radius:12px;padding:14px 16px;background:#fff;text-decoration:none;color:var(--text);font-weight:700}
.rel a:hover{border-color:var(--primary);color:var(--primary)}
.rel span{display:block;font-weight:400;font-size:.85rem;color:var(--muted);margin-top:2px}
.final{text-align:center;background:linear-gradient(135deg,#eaf1ff,#e1f8fc)}
.final p{color:var(--muted)}
.stores{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center}.store{display:inline-flex;line-height:0;transition:transform .15s}.store:hover{transform:translateY(-2px)}.store img{display:block;height:44px;width:auto;max-width:100%}.store.tall img{height:54px}.store.mk img{background:#fff;border:1px solid #d6dbe6;border-radius:10px;padding:5px 14px;height:44px;box-sizing:border-box}.ft .apps .stores{justify-content:flex-start}.ft .apps .store img{height:38px}.ft .apps .store.tall img{height:46px}.ft .apps .store.mk img{height:38px}
footer{margin-top:34px;border-top:1px solid var(--line);background:#fff;padding:26px 0 18px;font-size:.9rem}
.ft{display:grid;gap:18px;grid-template-columns:1.2fr 1fr 1fr}
@media(max-width:720px){.ft{grid-template-columns:1fr}}
footer h4{margin:0 0 8px;font-size:.95rem}
footer ul{list-style:none;padding:0;margin:0}
.ft .all{grid-column:1/-1}.ft ul.cols{columns:200px 3;column-gap:22px}.ft ul.cols li{break-inside:avoid}
footer li{margin-bottom:4px}
footer a{color:var(--muted);text-decoration:none}footer a:hover{color:var(--primary)}
.coffee{display:flex;align-items:center;gap:14px;max-width:440px;padding:12px 18px;border-radius:18px;background:linear-gradient(135deg,#fff4e0,#ffe9cc);border:1px dashed #e0a458;color:#6b4326!important;transition:transform .2s,border-color .2s}.coffee:hover{transform:translateY(-2px);border-style:solid;color:#6b4326!important}.coffee span{display:grid;line-height:1.6;flex:1}.coffee b{color:#4a2c14;font-size:.98rem}.coffee small{color:#8a6a4c;font-size:.78rem}.coffee i{font-style:normal;font-size:1.2rem;transition:transform .2s}.coffee:hover i{transform:translateX(-4px)}.cup .st{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;opacity:.0;animation:steam 3s ease-in-out infinite}.cup .st{stroke-dasharray:1 0}.cup .bd{fill:#c98a55}.cup .hd{fill:none;stroke:#c98a55;stroke-width:3.2;stroke-linecap:round}.cup .sc{fill:#8a5a35}@keyframes steam{0%{opacity:0;transform:translateY(5px)}40%{opacity:.85}100%{opacity:0;transform:translateY(-5px)}}.coffee:hover .cup{animation:sip .7s ease-in-out}@keyframes sip{40%{transform:rotate(-12deg)}}@media(prefers-reduced-motion:reduce){.cup .st{animation:none;opacity:.7}.coffee:hover .cup{animation:none}}
.copy{margin-top:16px;padding-top:12px;border-top:1px solid var(--line);color:var(--muted);font-size:.85rem}
.skip{position:absolute;inset-inline-start:12px;top:-60px;z-index:50;background:var(--primary);color:#fff;padding:8px 16px;border-radius:0 0 10px 10px;text-decoration:none;font-weight:700}
.skip:focus{top:0}
.upd{color:var(--muted);font-size:.86rem;margin:10px 0 0}
a:focus-visible,summary:focus-visible,.btn:focus-visible{outline:3px solid #93b4f8;outline-offset:2px;border-radius:6px}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.btn{transition:none}}`;

export function renderSection(s: Section): string {
  let h = `<section><h2>${esc(s.h2)}</h2>`;
  for (const p of s.paras ?? []) h += `<p>${inline(p)}</p>`;
  if (s.steps) h += `<ol class="steps">${s.steps.map((x) => `<li><div><h3>${esc(x.t)}</h3><p>${inline(x.d)}</p></div></li>`).join("")}</ol>`;
  if (s.list) h += `<ul>${s.list.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>`;
  if (s.table) {
    h += `<div class="tbl" tabindex="0" role="region" aria-label="${esc(s.h2)}"><table><thead><tr><th scope="col">${esc(s.table.head[0])}</th><th scope="col">${esc(s.table.head[1])}</th></tr></thead><tbody>`;
    h += s.table.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${inline(r[1])}</td></tr>`).join("");
    h += `</tbody></table></div>`;
  }
  for (const p of s.after ?? []) h += `<p>${inline(p)}</p>`;
  return h + `</section>`;
}

/** فوتر مشترک صفحه‌های سئو و وبلاگ: ردیف اول (برند، مخاطب‌ها، پیوندهای سایت) و دو فهرست کامل راهنماها و مقاله‌ها. */
export function renderFooter(): string {
  const audiences = PAGES.filter((x) => x.audience).map((x) => `<li><a href="/${x.slug}">${esc(x.nav)}</a></li>`).join("");
  const guides = PAGES.filter((x) => !x.audience).map((x) => `<li><a href="/${x.slug}">${esc(x.nav)}</a></li>`).join("");
  const arts = POSTS.map((x) => `<li><a href="/blog/${x.slug}">${esc(x.nav)}</a></li>`).join("");
  return `<footer>
  <div class="wrap wide">
    <div class="ft">
      <div>
        <a class="brand" href="/"><i>📊</i><span>${BRAND}</span></a>
        <p style="margin-top:10px;color:var(--muted)">از یک موضوع ساده تا ارائه‌ای کامل و آماده‌ی نمایش؛ فارسی، راست‌به‌چپ و قابل‌ویرایش.</p>
        <p style="margin-top:8px;color:var(--muted)">تماس: <a href="https://t.me/pptsaz_bot" rel="noopener" target="_blank">@pptsaz_bot</a> · <a href="mailto:info@pptsaz.ir">info@pptsaz.ir</a> · <a href="tel:+989393704036" style="direction:ltr;unicode-bidi:isolate">09393704036</a></p>
      </div>
      <div><h4>برای چه کسانی؟</h4><ul>${audiences}</ul></div>
      <div><h4>پیوندهای سایت</h4><ul><li><a href="/#features">ویژگی‌ها</a></li><li><a href="/#how">نحوه‌ی کار</a></li><li><a href="/#usecases">مخاطبان</a></li><li><a href="/#pricing">تعرفه</a></li><li><a href="/#apps">دانلود اپ</a></li><li><a href="/#faq">پرسش‌های متداول</a></li><li><a href="/blog">وبلاگ</a></li><li><a href="/#contact">تماس با ما</a></li></ul></div>
      <div class="all apps"><h4>دانلود اپلیکیشن</h4><div class="stores"><a class="store" href="https://cafebazaar.ir/app/ir.pptsaz.app" target="_blank" rel="noopener noreferrer"><img src="/img/stores/bazaar.png" width="421" height="125" alt="دریافت اپ اندروید پاورپوینت‌ساز از کافه‌بازار" loading="lazy" decoding="async"></a><a class="store mk" href="https://myket.ir/app/ir.pptsaz.app" target="_blank" rel="noopener noreferrer"><img src="/img/stores/myket.svg" width="978" height="308" alt="دریافت اپ اندروید پاورپوینت‌ساز از مایکت" loading="lazy" decoding="async"></a><a class="store" href="https://sibche.com/applications/paorpoyntsaz" target="_blank" rel="noopener noreferrer"><img src="/img/stores/sibche.svg" width="135" height="40" alt="دریافت نسخه iOS پاورپوینت‌ساز از سیبچه" loading="lazy" decoding="async"></a><a class="store tall" href="https://sibirani.com/apps/pptsaz-ir/?utm_source=pptsaz-ir&amp;utm_medium=badge" target="_blank" rel="noopener noreferrer"><img src="/img/stores/sibirani.svg" width="379" height="164" alt="دریافت نسخه iOS پاورپوینت‌ساز از سیب ایرانی" loading="lazy" decoding="async"></a><a class="store tall" href="https://sibapp.com/applications/pptsaz" target="_blank" rel="noopener noreferrer"><img src="/img/stores/sibapp.svg" width="964" height="384" alt="دریافت نسخه iOS پاورپوینت‌ساز از سیب‌اپ" loading="lazy" decoding="async"></a><a class="store" href="https://anardoni.com/ios/app/irpptsazapp" target="_blank" rel="noopener noreferrer"><img src="/img/stores/anardoni.webp" width="540" height="160" alt="دریافت نسخه iOS پاورپوینت‌ساز از اناردونی" loading="lazy" decoding="async"></a><a class="store" href="https://iapps.ir/app/paorpoynt-saz-hosh-msnoaay/714593784191" target="_blank" rel="noopener noreferrer"><img src="https://developer.iapps.ir/badges/iapps-badge-blue-fa.svg" alt="دریافت نسخه iOS پاورپوینت‌ساز از آی‌اپس" loading="lazy" decoding="async"></a><a class="store" href="https://app-star.store/app.php?id=pptsaz" target="_blank" rel="noopener noreferrer"><img src="/img/stores/appstar.svg" width="1046" height="374" alt="دریافت نسخه iOS پاورپوینت‌ساز از اپ‌استار" loading="lazy" decoding="async"></a><a class="store" href="https://sibjo.ir/app/pptsaz" target="_blank" rel="noopener noreferrer"><img src="/img/stores/sibjo.png" width="720" height="215" alt="دریافت نسخه iOS پاورپوینت‌ساز از سیبجو" loading="lazy" decoding="async"></a></div></div>
      <div class="all"><a class="coffee" href="/support"><svg class="cup" viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path class="st" d="M16 10c-2 3 2 4 0 8M24 8c-2.4 3.6 2.4 5 0 10M32 10c-2 3 2 4 0 8"/><path class="bd" d="M9 22h28v8a11 11 0 0 1-11 11h-6A11 11 0 0 1 9 30z"/><path class="hd" d="M37 25h2.5a4.5 4.5 0 0 1 0 9H36"/><rect class="sc" x="12" y="43" width="22" height="2.5" rx="1.2"/></svg><span><b>یه قهوه مهمونم کن</b><small>اگر پاورپوینت‌ساز به کارت اومد، حمایتت خرج سرور و امکانات تازه می‌شه</small></span><i aria-hidden="true">←</i></a></div>
      <div class="all"><h4>راهنماها</h4><ul class="cols">${guides}</ul></div>
      <div class="all"><h4>از وبلاگ</h4><ul class="cols">${arts}<li><a href="/blog">همه‌ی مقاله‌ها</a></li></ul></div>
    </div>
    <div class="copy">© ${BRAND} (pptsaz.ir) — همه‌ی حقوق محفوظ است. · قدرت‌گرفته از <a href="https://1xai.ir" target="_blank" rel="noopener" style="unicode-bidi:isolate">1xAi</a></div>
  </div>
</footer>`;
}

// مقاله‌های وبلاگ مرتبط با هر صفحه (برای لینک‌دهی داخلی)
const ARTICLES_FOR: Record<string, string[]> = {
  student: ["how-many-slides", "class-presentation-tips", "ai-powerpoint-prompt-persian", "ai-presentation-sample-slides", "time-management-presentation-sample", "make-powerpoint-from-scratch"],
  "thesis-defense": ["thesis-defense-slides-guide", "thesis-defense-powerpoint-how-to", "defense-judges-common-questions", "how-to-defend-your-presentation", "how-many-slides"],
  teacher: ["persian-powerpoint-design", "how-many-slides", "presentation-topic-ideas", "class-presentation-tips"],
  business: ["ai-powerpoint-charts", "persian-powerpoint-design", "how-many-slides", "entrepreneurship-presentation-sample"],
  free: ["ai-powerpoint-step-by-step", "free-powerpoint-templates-persian", "chatgpt-powerpoint-persian", "ai-powerpoint-faq-persian", "powerpoint-ai-without-credit-card-persian"],
  "ppt-saz": ["best-way-persian-powerpoint", "best-persian-font-powerpoint", "ai-powerpoint-step-by-step", "pptsaz-honest-comparison"],
  compare: ["foreign-ai-presentation-tools-persian-test", "pptsaz-honest-comparison", "best-ai-powerpoint-makers-persian", "chatgpt-powerpoint-persian", "ai-powerpoint-faq-persian", "gemini-copilot-powerpoint-persian"],
  "text-to-pptx": ["ai-powerpoint-prompt-persian", "best-way-persian-powerpoint", "ai-powerpoint-charts"],
  "word-to-pptx": ["best-way-persian-powerpoint", "fix-persian-powerpoint-broken", "persian-rtl-slides"],
  "pdf-to-pptx": ["best-way-persian-powerpoint", "thesis-defense-slides-guide", "ai-powerpoint-prompt-persian"],
  "telegram-bot": ["ai-powerpoint-mobile-telegram", "ai-powerpoint-faq-persian", "ai-powerpoint-step-by-step"],
  "ai-powerpoint-maker": ["ai-powerpoint-prompt-persian", "chatgpt-powerpoint-persian", "ai-powerpoint-step-by-step", "gemini-copilot-powerpoint-persian"],
  "online-powerpoint-maker": ["ai-powerpoint-step-by-step", "ai-powerpoint-mobile-telegram", "best-way-persian-powerpoint", "make-powerpoint-from-scratch"],
  "canva-alternative": ["foreign-ai-presentation-tools-persian-test", "pptsaz-honest-comparison", "best-ai-powerpoint-makers-persian", "persian-powerpoint-design", "ai-powerpoint-faq-persian"],
  "gamma-alternative": ["foreign-ai-presentation-tools-persian-test", "pptsaz-honest-comparison", "best-ai-powerpoint-makers-persian", "chatgpt-powerpoint-persian", "ai-powerpoint-faq-persian", "gemini-copilot-powerpoint-persian"],
  "slide-maker": ["ai-powerpoint-step-by-step", "persian-powerpoint-design", "how-many-slides"],
  "pitch-deck": ["ai-powerpoint-charts", "persian-powerpoint-design", "how-many-slides", "entrepreneurship-presentation-sample"],
  "proposal-presentation": ["thesis-defense-slides-guide", "defense-judges-common-questions", "how-many-slides", "class-presentation-tips"],
  "article-presentation": ["ai-powerpoint-prompt-persian", "best-way-persian-powerpoint", "how-many-slides"],
  "school-presentation": ["class-presentation-tips", "presentation-topic-ideas", "how-many-slides", "time-management-presentation-sample", "make-powerpoint-from-scratch"],
  "ppt-with-images": ["persian-powerpoint-design", "ai-powerpoint-step-by-step", "free-powerpoint-templates-persian"],
  "speaker-notes": ["class-presentation-tips", "how-to-defend-your-presentation", "how-many-slides", "ai-powerpoint-prompt-persian"],
  "medical-presentation": ["mental-health-presentation-sample", "thesis-defense-slides-guide", "how-many-slides", "persian-rtl-slides"],
  "engineering-presentation": ["thesis-defense-slides-guide", "defense-judges-common-questions", "ai-powerpoint-charts", "persian-rtl-slides"],
  "law-presentation": ["defense-judges-common-questions", "how-to-defend-your-presentation", "thesis-defense-slides-guide", "how-many-slides"],
  "management-presentation": ["entrepreneurship-presentation-sample", "ai-powerpoint-charts", "how-many-slides", "persian-powerpoint-design"],
  "clergy-presentation": ["class-presentation-tips", "persian-powerpoint-design", "best-persian-font-powerpoint", "how-many-slides"],
  "iranian-powerpoint-maker": ["foreign-ai-presentation-tools-persian-test", "best-ai-powerpoint-makers-persian", "pptsaz-honest-comparison", "ai-powerpoint-faq-persian", "powerpoint-ai-without-credit-card-persian", "gemini-copilot-powerpoint-persian"],
  "persian-powerpoint-templates": ["free-powerpoint-templates-persian", "best-persian-font-powerpoint", "persian-powerpoint-design", "persian-rtl-slides"],
  "konkur-presentation": ["time-management-presentation-sample", "class-presentation-tips", "how-many-slides", "presentation-topic-ideas"],
  "ready-made-powerpoint": ["free-powerpoint-templates-persian", "presentation-topic-ideas", "class-presentation-tips", "persian-powerpoint-design", "make-powerpoint-from-scratch"],
};

// ۲۵ مهر ۱۴۰۵: صفحه‌های قابلیت‌ها (لینک، اینفوگرافیک، جزوه، Excel) و مقاله‌های جدید؛ به‌جای دست‌زدن به فهرست‌های بالا، اینجا به آن‌ها اضافه می‌شوند
const MORE_ARTICLES: Record<string, string[]> = {
  "link-to-pptx": ["webpage-to-presentation-guide", "pdf-link-to-powerpoint-tools-compared", "best-way-persian-powerpoint", "ai-powerpoint-prompt-persian"],
  "infographic-maker": ["persian-infographic-guide", "handout-vs-slides-vs-infographic", "persian-powerpoint-design", "best-persian-font-powerpoint"],
  "handout-maker": ["handout-vs-slides-vs-infographic", "class-presentation-tips", "persian-infographic-guide", "how-to-defend-your-presentation"],
  "excel-to-pptx": ["excel-data-presentation-guide", "ai-powerpoint-charts", "how-many-slides", "entrepreneurship-presentation-sample"],
  student: ["self-introduction-presentation-sample", "global-warming-presentation-sample"],
  "school-presentation": ["global-warming-presentation-sample", "self-introduction-presentation-sample"],
  teacher: ["handout-vs-slides-vs-infographic", "persian-infographic-guide"],
  business: ["excel-data-presentation-guide", "handout-vs-slides-vs-infographic"],
  "management-presentation": ["excel-data-presentation-guide"],
  "medical-presentation": ["persian-infographic-guide"],
  "thesis-defense": ["handout-vs-slides-vs-infographic"],
  "text-to-pptx": ["webpage-to-presentation-guide", "excel-data-presentation-guide"],
  "word-to-pptx": ["handout-vs-slides-vs-infographic"],
  "pdf-to-pptx": ["pdf-link-to-powerpoint-tools-compared", "webpage-to-presentation-guide"],
  "article-presentation": ["webpage-to-presentation-guide", "pdf-link-to-powerpoint-tools-compared"],
  compare: ["pdf-link-to-powerpoint-tools-compared"],
  "iranian-powerpoint-maker": ["pdf-link-to-powerpoint-tools-compared"],
  "ppt-with-images": ["persian-infographic-guide"],
  "speaker-notes": ["handout-vs-slides-vs-infographic"],
  "slide-maker": ["handout-vs-slides-vs-infographic"],
  "persian-powerpoint-templates": ["persian-infographic-guide"],
  "telegram-bot": ["webpage-to-presentation-guide"],
  "ai-powerpoint-maker": ["webpage-to-presentation-guide"],
};
for (const [page, slugs] of Object.entries(MORE_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];

// ۱۰ آبان ۱۴۰۵: صفحه‌ها و مقاله‌های کلیدواژه‌های سرچ کنسول (فونت فارسی، ساخت با گوشی، موضوع مدرسه و ساده، انگلیسی در متن فارسی)
const SEO_ARTICLES: Record<string, string[]> = {
  "persian-font-download": ["best-persian-font-powerpoint", "fix-persian-powerpoint-broken", "english-in-persian-powerpoint-fix", "persian-rtl-slides", "persian-powerpoint-design"],
  "mobile-powerpoint-maker": ["ai-powerpoint-mobile-telegram", "ai-powerpoint-prompt-persian", "ai-powerpoint-faq-persian", "webpage-to-presentation-guide"],
  "school-presentation": ["school-presentation-topics", "simple-powerpoint-topics"],
  student: ["simple-powerpoint-topics", "school-presentation-topics"],
  teacher: ["school-presentation-topics"],
  "konkur-presentation": ["school-presentation-topics"],
  free: ["simple-powerpoint-topics"],
  "ready-made-powerpoint": ["school-presentation-topics", "simple-powerpoint-topics"],
  "word-to-pptx": ["english-in-persian-powerpoint-fix"],
  "persian-powerpoint-templates": ["english-in-persian-powerpoint-fix"],
  "telegram-bot": ["ai-powerpoint-prompt-persian"],
  "text-to-pptx": ["english-in-persian-powerpoint-fix"],
};
for (const [page, slugs] of Object.entries(SEO_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];

// صفحه‌های جدید در بخش «راهنماهای مرتبط» صفحه‌های قدیمی (لینک‌دهی داخلی دوطرفه)
const MORE_RELATED: Record<string, string[]> = {
  free: ["link-to-pptx", "infographic-maker", "handout-maker", "excel-to-pptx"],
  "ppt-saz": ["link-to-pptx", "infographic-maker", "handout-maker", "excel-to-pptx"],
  student: ["handout-maker"],
  teacher: ["handout-maker", "infographic-maker"],
  business: ["excel-to-pptx", "infographic-maker"],
  "management-presentation": ["excel-to-pptx"],
  "school-presentation": ["infographic-maker"],
  "medical-presentation": ["infographic-maker"],
  "text-to-pptx": ["link-to-pptx", "excel-to-pptx"],
  "word-to-pptx": ["handout-maker", "link-to-pptx"],
  "pdf-to-pptx": ["link-to-pptx", "excel-to-pptx"],
  "article-presentation": ["link-to-pptx"],
  "ppt-with-images": ["infographic-maker"],
  "speaker-notes": ["handout-maker"],
  "slide-maker": ["infographic-maker", "handout-maker", "link-to-pptx"],
  "telegram-bot": ["link-to-pptx", "infographic-maker", "handout-maker"],
  "ai-powerpoint-maker": ["link-to-pptx", "infographic-maker"],
  "online-powerpoint-maker": ["link-to-pptx"],
  "persian-powerpoint-templates": ["infographic-maker"],
};

const SEO_RELATED: Record<string, string[]> = {
  free: ["mobile-powerpoint-maker", "persian-font-download"],
  "telegram-bot": ["mobile-powerpoint-maker"],
  "text-to-pptx": ["mobile-powerpoint-maker", "persian-font-download"],
  "online-powerpoint-maker": ["mobile-powerpoint-maker"],
  "pdf-to-pptx": ["mobile-powerpoint-maker"],
  "ppt-saz": ["persian-font-download", "mobile-powerpoint-maker"],
  student: ["persian-font-download", "mobile-powerpoint-maker"],
  "thesis-defense": ["persian-font-download"],
  "school-presentation": ["mobile-powerpoint-maker", "persian-font-download"],
  "slide-maker": ["persian-font-download"],
  "word-to-pptx": ["persian-font-download"],
  "ready-made-powerpoint": ["persian-font-download"],
  "persian-powerpoint-templates": ["persian-font-download"],
  "ai-powerpoint-maker": ["mobile-powerpoint-maker"],
};
for (const [page, slugs] of Object.entries(SEO_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];

// ۱۰ آبان ۱۴۰۵ (۲): صفحه‌های «تبدیل عکس به پاورپوینت آنلاین» و «چت جی پی تی پاورپوینت ساز»، بازنویسی «اسلاید ساز هوش مصنوعی» و مقاله‌های جدول فارسی و عکس جزوه
const NEW_ARTICLES: Record<string, string[]> = {
  "image-to-pptx": ["photo-to-powerpoint-ocr-tips", "pdf-link-to-powerpoint-tools-compared", "webpage-to-presentation-guide", "ai-powerpoint-mobile-telegram"],
  "chatgpt-powerpoint-maker": ["chatgpt-powerpoint-persian", "ai-powerpoint-prompt-persian", "best-ai-powerpoint-makers-persian", "pptsaz-honest-comparison", "powerpoint-ai-without-credit-card-persian", "ai-powerpoint-faq-persian"],
  "slide-maker": ["persian-table-in-slide", "ai-powerpoint-prompt-persian", "chatgpt-powerpoint-persian"],
  "ai-powerpoint-maker": ["persian-table-in-slide"],
  "pdf-to-pptx": ["photo-to-powerpoint-ocr-tips"],
  "mobile-powerpoint-maker": ["photo-to-powerpoint-ocr-tips"],
  "telegram-bot": ["photo-to-powerpoint-ocr-tips"],
  "text-to-pptx": ["chatgpt-powerpoint-persian"],
  free: ["chatgpt-powerpoint-persian", "photo-to-powerpoint-ocr-tips"],
  business: ["persian-table-in-slide"],
  "management-presentation": ["persian-table-in-slide"],
  "excel-to-pptx": ["persian-table-in-slide"],
  "persian-powerpoint-templates": ["persian-table-in-slide"],
  "medical-presentation": ["persian-table-in-slide"],
  "ppt-saz": ["persian-table-in-slide"],
  "persian-font-download": ["persian-table-in-slide"],
};
for (const [page, slugs] of Object.entries(NEW_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];

const NEW_RELATED: Record<string, string[]> = {
  "pdf-to-pptx": ["image-to-pptx"],
  "text-to-pptx": ["image-to-pptx", "chatgpt-powerpoint-maker"],
  "word-to-pptx": ["image-to-pptx"],
  "mobile-powerpoint-maker": ["image-to-pptx", "chatgpt-powerpoint-maker"],
  "telegram-bot": ["image-to-pptx"],
  free: ["image-to-pptx", "chatgpt-powerpoint-maker", "slide-maker"],
  student: ["image-to-pptx", "slide-maker"],
  "school-presentation": ["image-to-pptx"],
  "article-presentation": ["image-to-pptx"],
  "online-powerpoint-maker": ["slide-maker", "image-to-pptx", "chatgpt-powerpoint-maker"],
  "ai-powerpoint-maker": ["slide-maker", "chatgpt-powerpoint-maker", "image-to-pptx"],
  "ppt-saz": ["chatgpt-powerpoint-maker", "image-to-pptx"],
  compare: ["chatgpt-powerpoint-maker"],
  "gamma-alternative": ["chatgpt-powerpoint-maker"],
  "canva-alternative": ["chatgpt-powerpoint-maker"],
  "iranian-powerpoint-maker": ["chatgpt-powerpoint-maker"],
  "ppt-with-images": ["image-to-pptx"],
  "slide-maker": ["chatgpt-powerpoint-maker", "image-to-pptx", "text-to-pptx"],
};
for (const [page, slugs] of Object.entries(NEW_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];

// ۱۰ آبان ۱۴۰۵ (۳): صفحه‌های «موضوع برای پاورپوینت» و «پاورپوینت صوتی و پادکست» و مقاله‌ی «جدا شدن حروف فارسی»
const TOPIC_AUDIO_ARTICLES: Record<string, string[]> = {
  "powerpoint-topics": ["presentation-topic-ideas", "simple-powerpoint-topics", "school-presentation-topics", "ai-powerpoint-topic-tips", "how-many-slides", "self-introduction-presentation-sample"],
  "audio-slide-podcast": ["class-presentation-tips", "how-to-defend-your-presentation", "handout-vs-slides-vs-infographic", "ai-powerpoint-step-by-step"],
  "persian-font-download": ["persian-letters-separated-powerpoint"],
  "word-to-pptx": ["persian-letters-separated-powerpoint"],
  "text-to-pptx": ["persian-letters-separated-powerpoint"],
  "mobile-powerpoint-maker": ["persian-letters-separated-powerpoint"],
  "persian-powerpoint-templates": ["persian-letters-separated-powerpoint"],
  free: ["persian-letters-separated-powerpoint"],
  "ppt-saz": ["persian-letters-separated-powerpoint"],
  "school-presentation": ["presentation-topic-ideas"],
  student: ["presentation-topic-ideas"],
};
for (const [page, slugs] of Object.entries(TOPIC_AUDIO_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];

const TOPIC_AUDIO_RELATED: Record<string, string[]> = {
  student: ["powerpoint-topics", "audio-slide-podcast"],
  teacher: ["powerpoint-topics", "audio-slide-podcast"],
  "konkur-presentation": ["powerpoint-topics", "audio-slide-podcast"],
  "school-presentation": ["powerpoint-topics"],
  "ready-made-powerpoint": ["powerpoint-topics"],
  "slide-maker": ["powerpoint-topics", "audio-slide-podcast"],
  free: ["powerpoint-topics", "audio-slide-podcast"],
  "ppt-saz": ["audio-slide-podcast"],
  "ai-powerpoint-maker": ["powerpoint-topics", "audio-slide-podcast"],
  "online-powerpoint-maker": ["powerpoint-topics"],
  "telegram-bot": ["audio-slide-podcast"],
  "speaker-notes": ["audio-slide-podcast"],
  "handout-maker": ["audio-slide-podcast"],
  "infographic-maker": ["audio-slide-podcast"],
  "thesis-defense": ["audio-slide-podcast"],
};
for (const [page, slugs] of Object.entries(TOPIC_AUDIO_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];

// ۶ آذر ۱۴۰۵: لینک‌دهی دوطرفه‌ی صفحه‌ها و مقاله‌های کلیدواژه‌ی جدید (site-powerpoint-maker، powerpoint-maker-app، student-powerpoint-template، table-slide-maker و ۱۰ مقاله)
const KW_ARTICLES: Record<string, string[]> = {
  "site-powerpoint-maker": ["best-ai-powerpoint-makers-persian", "google-slides-persian-online", "pptsaz-honest-comparison", "ai-powerpoint-faq-persian"],
  "powerpoint-maker-app": ["ai-powerpoint-mobile-telegram", "infographic-with-phone", "google-slides-persian-online"],
  "student-powerpoint-template": ["sixth-grade-presentation-topics", "school-presentation-topics", "class-presentation-tips", "free-powerpoint-templates-persian"],
  "table-slide-maker": ["persian-table-in-slide", "ai-powerpoint-charts", "excel-data-presentation-guide"],
  student: ["university-presentation-ideas"],
  "school-presentation": ["sixth-grade-presentation-topics"],
  "powerpoint-topics": ["sixth-grade-presentation-topics", "university-presentation-ideas"],
  "ppt-with-images": ["images-for-powerpoint"],
  "handout-maker": ["handout-design-guide"],
  "infographic-maker": ["infographic-with-phone"],
  "engineering-presentation": ["building-code-19-presentation"],
  "persian-font-download": ["reversed-text-powerpoint-fix", "powerpoint-language-persian", "persian-numbers-powerpoint"],
  "online-powerpoint-maker": ["google-slides-persian-online"],
  compare: ["google-slides-persian-online"],
  "mobile-powerpoint-maker": ["infographic-with-phone"],
  "slide-maker": ["persian-table-in-slide"],
};
for (const [page, slugs] of Object.entries(KW_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];
const KW_RELATED: Record<string, string[]> = {
  free: ["site-powerpoint-maker"],
  "online-powerpoint-maker": ["site-powerpoint-maker", "powerpoint-maker-app"],
  "iranian-powerpoint-maker": ["site-powerpoint-maker"],
  "ai-powerpoint-maker": ["site-powerpoint-maker"],
  compare: ["site-powerpoint-maker"],
  "ppt-saz": ["site-powerpoint-maker", "powerpoint-maker-app"],
  "mobile-powerpoint-maker": ["powerpoint-maker-app"],
  "telegram-bot": ["powerpoint-maker-app"],
  "school-presentation": ["student-powerpoint-template"],
  "persian-powerpoint-templates": ["student-powerpoint-template"],
  "ready-made-powerpoint": ["student-powerpoint-template"],
  teacher: ["student-powerpoint-template"],
  "slide-maker": ["table-slide-maker"],
  "excel-to-pptx": ["table-slide-maker"],
  "text-to-pptx": ["table-slide-maker"],
};
for (const [page, slugs] of Object.entries(KW_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];

// ۷ آذر ۱۴۰۵: لینک‌دهی دوطرفه‌ی صفحه‌ها و مقاله‌های جدید (file-to-pptx، school-conference-maker و ۹ مقاله‌ی landing-data-kw2 / blog-data-kw2)
const KW2_ARTICLES: Record<string, string[]> = {
  "file-to-pptx": ["thesis-to-powerpoint-ai", "multi-photo-to-powerpoint", "pdf-link-to-powerpoint-tools-compared", "webpage-to-presentation-guide", "excel-data-presentation-guide"],
  "image-to-pptx": ["multi-photo-to-powerpoint"],
  "thesis-defense": ["thesis-to-powerpoint-ai"],
  "handout-maker": ["handout-meaning-powerpoint", "ai-handout-writing"],
  "infographic-maker": ["what-is-infographic-poster"],
  "persian-font-download": ["word-spacing-persian-powerpoint-fix"],
  "text-to-pptx": ["word-spacing-persian-powerpoint-fix"],
  "school-conference-maker": ["school-conference-topic-ideas", "seventh-grade-presentation-topics", "sixth-grade-presentation-topics", "school-presentation-topics", "class-presentation-tips", "how-many-slides"],
  "school-presentation": ["seventh-grade-presentation-topics", "school-conference-topic-ideas"],
  "powerpoint-topics": ["seventh-grade-presentation-topics", "school-conference-topic-ideas"],
  "student-powerpoint-template": ["seventh-grade-presentation-topics"],
  business: ["introduction-slide-powerpoint"],
  student: ["introduction-slide-powerpoint"],
};
for (const [page, slugs] of Object.entries(KW2_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];
const KW2_RELATED: Record<string, string[]> = {
  "word-to-pptx": ["file-to-pptx"],
  "pdf-to-pptx": ["file-to-pptx"],
  "image-to-pptx": ["file-to-pptx"],
  "excel-to-pptx": ["file-to-pptx"],
  "link-to-pptx": ["file-to-pptx"],
  "text-to-pptx": ["file-to-pptx"],
  "thesis-defense": ["file-to-pptx"],
  free: ["file-to-pptx", "school-conference-maker"],
  "ai-powerpoint-maker": ["file-to-pptx"],
  "slide-maker": ["file-to-pptx", "school-conference-maker"],
  "ppt-saz": ["file-to-pptx"],
  "site-powerpoint-maker": ["file-to-pptx"],
  "school-presentation": ["school-conference-maker"],
  "student-powerpoint-template": ["school-conference-maker"],
  "powerpoint-topics": ["school-conference-maker"],
  teacher: ["school-conference-maker"],
  "konkur-presentation": ["school-conference-maker"],
  "speaker-notes": ["school-conference-maker"],
  student: ["school-conference-maker"],
};
for (const [page, slugs] of Object.entries(KW2_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];

// ۸ آذر ۱۴۰۵: لینک‌دهی صفحه‌ها به سه مقاله‌ی جدید blog-data-kw3 (املای پاورپوینت، هوش مصنوعی رایگان، سایت پاورپوینت آنلاین)
const KW3_ARTICLES: Record<string, string[]> = {
  free: ["free-ai-powerpoint-makers-persian"],
  "ai-powerpoint-maker": ["free-ai-powerpoint-makers-persian"],
  "online-powerpoint-maker": ["online-powerpoint-sites-persian"],
  "site-powerpoint-maker": ["online-powerpoint-sites-persian"],
  "iranian-powerpoint-maker": ["online-powerpoint-sites-persian"],
  "ppt-saz": ["powerpoint-spelling-names"],
  "powerpoint-topics": ["powerpoint-spelling-names"],
};
for (const [page, slugs] of Object.entries(KW3_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];

// ۱۷ آذر ۱۴۰۵: لینک‌دهی دوطرفه‌ی صفحه‌ی «پیشینه پژوهش با هوش مصنوعی» (literature-review-maker) و دو مقاله‌ی blog-data-review
const REVIEW_ARTICLES: Record<string, string[]> = {
  "literature-review-maker": ["literature-review-guide", "ai-literature-review-real-sources", "thesis-defense-slides-guide", "thesis-to-powerpoint-ai"],
  "theoretical-foundations-maker": ["literature-review-guide", "ai-literature-review-real-sources", "thesis-defense-slides-guide"],
  "thesis-defense": ["literature-review-guide"],
  "proposal-presentation": ["literature-review-guide"],
  "article-presentation": ["literature-review-guide", "ai-literature-review-real-sources"],
  "handout-maker": ["ai-literature-review-real-sources"],
  student: ["literature-review-guide"],
};
for (const [page, slugs] of Object.entries(REVIEW_ARTICLES)) ARTICLES_FOR[page] = [...new Set([...(ARTICLES_FOR[page] ?? []), ...slugs])];
const REVIEW_RELATED: Record<string, string[]> = {
  "literature-review-maker": ["theoretical-foundations-maker"],
  "theoretical-foundations-maker": ["literature-review-maker"],
  "thesis-defense": ["literature-review-maker"],
  "proposal-presentation": ["literature-review-maker"],
  "article-presentation": ["literature-review-maker"],
  "handout-maker": ["literature-review-maker"],
  "infographic-maker": ["literature-review-maker"],
  student: ["literature-review-maker"],
  free: ["literature-review-maker"],
  "ppt-saz": ["literature-review-maker"],
  "file-to-pptx": ["literature-review-maker"],
  "audio-slide-podcast": ["literature-review-maker"],
  "engineering-presentation": ["literature-review-maker"],
  "medical-presentation": ["literature-review-maker"],
  "telegram-bot": ["literature-review-maker"],
};
for (const [page, slugs] of Object.entries(REVIEW_RELATED)) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), ...slugs])];
// ادبیات تحقیق (مبانی نظری): لینک از صفحه‌های دانشگاهی
for (const page of ["thesis-defense", "proposal-presentation", "article-presentation", "student", "handout-maker", "ppt-saz"]) MORE_RELATED[page] = [...new Set([...(MORE_RELATED[page] ?? []), "theoretical-foundations-maker"])];

/** مقاله → صفحه‌های فرودی که به آن لینک می‌دهند؛ برای لینک برگشتی از مقاله به صفحه‌های ابزار (لینک‌دهی داخلی دوطرفه). */
export const LANDINGS_FOR_POST: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const [page, slugs] of Object.entries(ARTICLES_FOR)) for (const s of slugs) m.set(s, [...(m.get(s) ?? []), page]);
  return m;
})();

export function renderLanding(p: Page, SITE: string): string {
  const url = `${SITE}/${p.slug}`;
  const h1Text = p.h1.join("");
  const articles = (ARTICLES_FOR[p.slug] ?? []).map((s) => POST_BY_SLUG.get(s)).filter((x) => !!x);
  const related = [...new Set([...p.related, ...(MORE_RELATED[p.slug] ?? [])])].filter((slug) => slug !== p.slug).map((slug) => PAGE_BY_SLUG.get(slug)).filter((x): x is Page => !!x);

  const howTo = howToNode(url, p.sections);
  const hero = heroImages("landing", p.slug);
  const alt = heroAlt(p.nav);
  const stepsSec = stepsSection(p.sections);
  const stepsAltText = stepsSec?.steps ? stepsAlt(stepsSec.h2, stepsSec.steps) : "";
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      ...siteNodes(SITE),
      imageNode(SITE, hero.og, alt),
      ...(stepsSec ? [imageNode(SITE, { path: `/img/steps/${p.slug}.webp`, w: 1200, h: 630 }, stepsAltText)] : []),
      {
        "@type": "WebPage", "@id": `${url}#webpage`, url, name: p.title, description: p.desc, inLanguage: "fa-IR",
        isPartOf: { "@id": `${SITE}/#website` }, breadcrumb: { "@id": `${url}#breadcrumb` }, publisher: { "@id": `${SITE}/#org` }, mainEntity: { "@id": `${url}#faq` },
        primaryImageOfPage: { "@id": `${SITE}${hero.og.path}#image` }, image: { "@id": `${SITE}${hero.og.path}#image` }, dateModified: p.updated,
        ...(p.audience ? { audience: { "@type": "Audience", audienceType: p.audience } } : {}),
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: BRAND, item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: p.nav, item: url },
        ],
      },
      {
        "@type": "FAQPage", "@id": `${url}#faq`, isPartOf: { "@id": `${url}#webpage` }, inLanguage: "fa-IR",
        mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plain(f.a) } })),
      },
      ...(howTo ? [{ ...howTo, image: { "@id": `${SITE}/img/steps/${p.slug}.webp#image` } }] : []),
    ],
  };

  const nav = PAGES.filter((x) => x.slug !== "ppt-saz" && x.menu !== false).map((x) => `<a href="/${x.slug}"${x.slug === p.slug ? ' aria-current="page"' : ""}>${esc(x.nav)}</a>`).join("") + `<a href="/blog">وبلاگ</a><a href="/#pricing">تعرفه</a>`;

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="author" content="${BRAND}">
<meta name="theme-color" content="#2563eb">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="fa-IR" href="${url}">
<link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fa_IR">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(h1Text)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${hero.og.path}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(h1Text)}">
<meta name="twitter:description" content="${esc(p.desc)}">
<meta name="twitter:image" content="${SITE}${hero.og.path}">
<meta name="twitter:image:alt" content="${esc(alt)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="پاورپوینت‌ساز">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
${heroPreload("landing", p.slug)}
<link rel="preload" href="/fonts/Vazirmatn-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/Vazirmatn-Bold.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">${jsonLd(ld)}</script>
<style>${CSS}${IMG_CSS}</style>
${GA_SCRIPT}
${YEKTANET_SCRIPT}
${MEDIAAD_SCRIPT}
</head>
<body>
<a class="skip" href="#main">رفتن به محتوا</a>
<header class="top">
  <div class="wrap wide in">
    <a class="brand" href="/" aria-label="${BRAND}"><i>📊</i><span>${BRAND}</span></a>
    <nav class="links" aria-label="منوی اصلی">${nav}</nav>
    <a class="btn sm" href="/#topic">ساخت رایگان</a>
  </div>
</header>
<main class="wrap" id="main">
  <nav class="crumb" aria-label="مسیر صفحه"><ol><li><a href="/">${BRAND}</a></li><li><span aria-current="page">${esc(p.nav)}</span></li></ol></nav>
  <div class="hero">
    <h1>${esc(p.h1[0])}<em>${esc(p.h1[1])}</em>${esc(p.h1[2])}</h1>
    <p class="lead">${esc(p.lead)}</p>
    <div class="cta-row"><a class="btn" href="/#topic">${esc(p.cta)}</a><a class="btn ghost" href="/#pricing">مشاهده‌ی تعرفه</a></div>
    <div class="trust"><span dir="rtl">🆓&#8207; ۱ ارائه‌ی رایگانِ ثبت‌نام &#8207;+ ۱ اعتبار رایگان در روز، وقتی اعتبارت تمام شود</span><span>🔤 راست‌به‌چپ و فونت فارسی</span><span>✏️ کاملاً قابل‌ویرایش</span></div>
    <p class="upd">آخرین به‌روزرسانی: <time datetime="${p.updated}">${faDate(p.updated)}</time></p>
  </div>
  <article>
    ${heroFigure("landing", p.slug, alt, `${p.nav}؛ نمونه‌ی اسلایدهای فارسی راست‌به‌چپ و قابل‌ویرایش که با ${BRAND} ساخته می‌شود`)}
    ${MEDIAAD_HERO_SLOT}
${p.sections.map((x) => renderSection(x) + (x === stepsSec ? stepsFigure("landing", p.slug, stepsAltText, `مراحل ${x.h2}`) : "")).join("\n")}
    ${MEDIAAD_CONTENT_SLOT}
    <section>
      <h2>${esc(p.topicsTitle)}</h2>
      <p style="color:var(--muted);font-size:.92rem">روی هر مورد بزن تا در کادر موضوع قرار بگیرد و بتوانی آن را تغییر بدهی.</p>
      <div class="chips">${p.topics.map((t) => `<a rel="nofollow" href="/?topic=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>
    </section>
    <section>
      <h2>پرسش‌های متداول</h2>
${p.faq.map((f) => `      <details><summary>${esc(f.q)}</summary><p>${inline(f.a)}</p></details>`).join("\n")}
    </section>
    ${MEDIAAD_BESIDE_YEKTANET_SLOTS}
${articles.length ? `    <section>
      <h2>مقاله‌های مرتبط در وبلاگ</h2>
      <div class="rel">${articles.map((a) => `<a href="/blog/${a!.slug}">${esc(a!.nav)}<span>${esc(a!.category)}</span></a>`).join("")}</div>
    </section>
` : ""}    ${YEKTANET_SLOT}
    <section>
      <h2>راهنماهای مرتبط</h2>
      <div class="rel">${related.map((r) => `<a href="/${r.slug}">${esc(r.nav)}<span>${esc(r.title.split("|")[0].trim())}</span></a>`).join("")}</div>
    </section>
    <section class="final">
      <h2>آماده‌ای شروع کنی؟</h2>
      <p>موضوع را بنویس و ظرف چند دقیقه فایل PPTX فارسی و قابل‌ویرایش را بگیر.</p>
      <a class="btn" href="/#topic">${esc(p.cta)}</a>
    </section>
  </article>
</main>
${MEDIAAD_STICKY_SLOT}
${renderFooter()}
<script src="/pwa.js" defer></script><script src="/support.js" defer></script>
<!-- آخرین کد داخل تگ body: بنر ادکسو -->
<script type="text/javascript" src="https://adexofiles.ir/script/panel.adexo.ir_banner.js?sid=906"></script>
<script src="/ndk.js" defer></script>
</body>
</html>
`;
}
