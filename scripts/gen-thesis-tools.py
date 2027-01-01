# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای پایان‌نامه‌ی سایت: public/tools/thesis/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-thesis-tools.py
محتوا و فرم هر ابزار در scripts/thesis_tools_data.py است؛ منطق هر ابزار در public/tools/thesis/js/<slug>.js و کمک‌تابع‌ها در thesis-core.js.
کتابخانه‌های لازم هر ابزار با کلید libs مشخص می‌شود (pdf = pdf-core.js، docx = thesis-docx.js، date = مبدل تاریخ شمسی).
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from thesis_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "thesis")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/thesis"
FOOTER = G.FOOTER  # فوتر مشترک (شامل لینک ابزارهای پایان‌نامه) در gen-pdf-tools.py
CTA = '''<div class="cta"><strong style="font-size:1.1rem">متن آماده است؟ پاورپوینتش را بساز</strong><p>موضوع یا متنت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/tools/pdf", "📄 ابزارهای PDF"), ("/tools/persian", "🔤 ابزارهای متن فارسی"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/presenter", "🎤 ابزارهای ارائه‌دهنده"), ("/tools/presenter/apa-reference-generator", "📚 ساخت ارجاع APA")]
GUIDES = [("/", "ساخت پاورپوینت دفاع با هوش مصنوعی"), ("/pdf-to-pptx", "تبدیل PDF پایان‌نامه به پاورپوینت"), ("/tools", "همه‌ی ابزارهای رایگان")]
ADS_HEAD = '''<script>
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
</script>
<script type="text/javascript">
(function (){
  const head = document.getElementsByTagName("head")[0];
  const script = document.createElement("script");
  script.type = "text/javascript";
  script.async = true;
  script.src = "https://s1.mediaad.org/serve/pptsaz.ir/loader.js";
  head.appendChild(script);
})();
</script>
'''
ADS_TAIL = '''<div id="mediaad-3e9jx" ></div>
<div id="mediaad-jgzw8"></div>
<div id="mediaad-DAqEP"></div>
<div id="mediaad-v9vV2"></div>
<div id="mediaad-2vpgl" ></div>
<div id="mediaad-y3OND" ></div>
'''


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    h = h.replace('</head>', ADS_HEAD + '</head>', 1)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/persian/persian.css">\n<link rel="stylesheet" href="/tools/thesis/thesis.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای پایان‌نامه", HUB), (t["og"], url))
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "inLanguage": "fa-IR", "dateModified": MODIFIED, "isPartOf": WEB},
        {"@type": "WebApplication", "@id": url + "#app", "name": t["og"], "url": url, "description": t["desc"] + " رایگان و بدون نیاز به ثبت‌نام",
         "applicationCategory": "UtilitiesApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "inLanguage": "fa-IR",
         "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "IRR", "availability": "https://schema.org/InStock"},
         "provider": ORG, "featureList": t["feats"], "image": f"{SITE}/og-image.png"},
        crumb, G.faq_ld(t["faq"]),
        {"@type": "HowTo", "name": t["howto"], "inLanguage": "fa-IR", "step": [{"@type": "HowToStep", "position": i + 1, "text": s} for i, s in enumerate(t["steps"])]},
    ]}
    o = head(t["title"], t["desc"], url, t["og"], ld)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/thesis">ابزارهای پایان‌نامه</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="presenter/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    chips = "".join(f'<a class="chip" href="/tools/thesis/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/thesis">همه‌ی ابزارهای پایان‌نامه ←</a>'
    o += f'<section class="card"><h2>ابزارهای پایان‌نامه مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in t.get("extra", []) + [x for x in OTHER if x[0] not in [e[0] for e in t.get("extra", [])]][:4])
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    libs = ["/tools/persian/persian-core.js"]
    if "pdf" in t["libs"]:
        libs.append("/tools/pdf/pdf-core.js")
    if "docx" in t["libs"]:
        libs.append("/tools/thesis/thesis-docx.js")
    if "date" in t["libs"]:
        libs.append("/tools/persian/js/shamsi-miladi-date-converter.js")
    libs += ["/tools/thesis/thesis-core.js", f"/tools/thesis/js/{t['js']}.js", "/tools/tools.js"]
    o += "".join(f'<script src="{u}" defer></script>\n' for u in libs) + ADS_TAIL + '<script src="/ndk.js" defer></script>\n' + "</body>\n</html>\n"
    return o


HUB_FAQ = [
    ("ابزارهای پایان‌نامه چه کارهایی می‌کنند؟", "هفت کار: ساخت صفحه‌ی عنوان و جلد، شماره‌گذاری PDF با ابجد و عدد، ساخت فهرست‌ها، برنامه‌ریزی نگارش، شمارش کلمه و پیشرفت فصل‌ها، چک‌لیست قالب‌بندی و تقسیم زمان دفاع."),
    ("برای استفاده ثبت‌نام لازم است؟", "نه؛ همه‌ی ابزارها رایگان‌اند و بدون ورود کار می‌کنند."),
    ("فایل و متن من آپلود می‌شود؟", "نه؛ پردازش در مرورگر خودت انجام می‌شود."),
    ("خروجی‌ها با شیوه‌نامه‌ی دانشگاه من یکی است؟", "شیوه‌نامه‌ها فرق دارند؛ پیش از تحویل خروجی را با شیوه‌نامه‌ی دانشگاهت مقایسه کن."),
]


def hub_page():
    url = HUB
    title = "ابزارهای پایان‌نامه رایگان | صفحه عنوان، شماره‌گذاری، فهرست و زمان‌بندی"
    desc = "هفت ابزار رایگان پایان‌نامه: صفحه‌ی عنوان و جلد، شماره‌گذاری ابجد و عدد، فهرست مطالب و شکل‌ها، برنامه‌ریز نگارش، پیشرفت فصل‌ها، چک‌لیست و زمان دفاع."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای پایان‌نامه", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای پایان‌نامه", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای پایان‌نامه", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/thesis/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/thesis/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/thesis/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای پایان‌نامه</nav>
<section class="hero"><h1><em>ابزارهای رایگان پایان‌نامه</em></h1><p class="lead">از برنامه‌ریزی نگارش تا صفحه‌ی عنوان، شماره‌گذاری، فهرست‌ها و روز دفاع؛ همه در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ رابط کاملاً فارسی</li><li>🔒 بدون آپلود</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> هفت ابزار آنلاین برای کارهای وقت‌گیر پایان‌نامه؛ رایگان و بدون ثبت‌نام.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>از کدام ابزار شروع کنم؟</h2><p>اول با برنامه‌ریز نگارش زمان فصل‌ها را مشخص کن، حین نوشتن پیشرفت را پیگیری کن، در پایان صفحه‌ی عنوان، فهرست‌ها و شماره‌ی صفحه‌ها را بساز و با چک‌لیست بازبینی کن. برای دفاع، زمان را تقسیم کن و اسلایدها را با <a href="/">پاورپوینت‌ساز فارسی</a> بساز.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>مشخصات، متن یا فایل خودت را وارد کن.</li><li>نتیجه را کپی یا دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(HUB_FAQ)}</section>
{CTA}
</main>
{FOOTER}
<script src="/tools/tools.js" defer></script>
{ADS_TAIL}<script src="/ndk.js" defer></script>
</body>
</html>
'''
    return o


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "js"), exist_ok=True)
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(hub_page())
    for t in TOOLS:
        with open(os.path.join(ROOT, t["slug"] + ".html"), "w", encoding="utf-8") as f:
            f.write(tool_page(t))
        if not os.path.exists(os.path.join(ROOT, "js", t["js"] + ".js")):
            print("هشدار: فایل js/" + t["js"] + ".js نیست")
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی پایان‌نامه")
