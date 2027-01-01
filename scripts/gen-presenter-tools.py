# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای ارائه‌دهنده‌ی سایت: public/tools/presenter/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-presenter-tools.py
محتوا و فرم هر ابزار در scripts/presenter_tools_data.py است؛ منطق هر ابزار در public/tools/presenter/js/<slug>.js، هسته‌ی رنگ در presenter-core.js و کمک‌تابع‌های مشترک در public/tools/persian/persian-core.js.
این ابزارها همه‌چیز را در مرورگر پردازش می‌کنند (بدون کتابخانه‌ی خارجی)؛ پس هر صفحه چهار اسکریپت می‌خواند: persian-core.js، presenter-core.js، js/<slug>.js و tools.js.
اجزای مشترک صفحه (head، هدر، FAQ) از gen-pdf-tools.py می‌آید تا ظاهر و سئوی دسته‌ها یکدست بماند.
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from presenter_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "presenter")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/presenter"
FOOTER = G.FOOTER  # فوتر مشترک (شامل لینک ابزارهای ارائه‌دهنده) در gen-pdf-tools.py
CTA = '''<div class="cta"><strong style="font-size:1.1rem">متن آماده است؟ پاورپوینتش را بساز</strong><p>موضوع یا متنت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/tools/speech-time-calculator", "⏱️ محاسبه‌ی زمان سخنرانی"), ("/tools/slide-count-calculator", "🧮 ماشین‌حساب تعداد اسلاید"), ("/tools/persian", "🔤 ابزارهای متن فارسی"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/image", "🖼️ ابزارهای عکس"), ("/tools/pdf", "📄 ابزارهای PDF")]
GUIDES = [("/", "ساخت پاورپوینت فارسی با هوش مصنوعی"), ("/text-to-pptx", "ساخت پاورپوینت از متن"), ("/tools", "همه‌ی ابزارهای رایگان")]
SAFE_T = 'آماده\u200cی استفاده در ارائه'
SAFE = '<ul><li>زمان\u200cسنج با نمایش تمام\u200cصفحه روی پروژکتور خوانا است.</li><li>کد رنگ HEX و اندازه\u200cی اسلاید را مستقیم در پاورپوینت و گوگل\u200cاسلایدز وارد می\u200cکنی.</li><li>رابط و خروجی\u200cها فارسی\u200cاند و ارقام فارسی نمایش داده می\u200cشود.</li><li>برای ارائه‌ی کلاسی، جلسه‌ی کاری و دفاع به کار می‌آید.</li></ul>'


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/persian/persian.css">\n<link rel="stylesheet" href="/tools/presenter/presenter.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای ارائه‌دهنده", HUB), (t["og"], url))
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
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/presenter">ابزارهای ارائه‌دهنده</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="presenter/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += f'<section class="card"><h2>{SAFE_T}</h2>{SAFE}</section>\n'
    chips = "".join(f'<a class="chip" href="/tools/presenter/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/presenter">همه‌ی ابزارهای ارائه‌دهنده ←</a>'
    o += f'<section class="card"><h2>ابزارهای ارائه‌دهنده مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in t.get("extra", []) + [x for x in OTHER if x[0] not in [e[0] for e in t.get("extra", [])]][:4])
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    o += f'<script src="/tools/persian/persian-core.js" defer></script>\n<script src="/tools/presenter/presenter-core.js" defer></script>\n<script src="/tools/presenter/presenter-pptx.js" defer></script>\n<script src="/tools/presenter/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای ارائه‌دهنده این سایت چه کارهایی می‌کنند؟", "شش کار: زمان‌سنج ارائه با شمارش معکوس، بررسی کنتراست رنگ متن و پس‌زمینه، ساخت پالت و گرادیان، محاسبه‌ی ابعاد اسلاید، ساخت فهرست ارجاع APA و ساخت جدول زمانی (Timeline) متنی."),
    ("ابزارها را چطور کنار هم استفاده کنم؟", "برای یک ارائه‌ی کامل: اندازه‌ی اسلاید را با ماشین‌حساب ابعاد تنظیم کن، پالت رنگ بساز، کنتراست متن و پس‌زمینه را بسنج، منابع را با APA بنویس و پیش از ارائه با زمان‌سنج تمرین کن."),
    ("برای استفاده ثبت‌نام لازم است؟", "نه؛ همه‌ی ابزارها رایگان‌اند و بدون ثبت‌نام و ورود کار می‌کنند. صفحه را باز کن و شروع کن."),
    ("زمان‌سنج ارائه را روی پروژکتور هم می‌شود نمایش داد؟", "بله؛ با دکمه‌ی «تمام‌صفحه» عدد شمارش معکوس درشت و از دور خوانا نمایش داده می‌شود، و هشدار پیش از پایان و بوق پایان دارد."),
    ("برای انتخاب رنگ اسلاید خوانا چه کنم؟", "رنگ متن و پس‌زمینه را در «بررسی کنتراست رنگ» بسنج تا به حداقل استاندارد ۴٫۵ به ۱ برسد و برای ساخت رنگ‌های هماهنگ از «مولد پالت و گرادیان» استفاده کن."),
    ("روی گوشی هم کار می‌کنند؟", "بله؛ در مرورگر گوشی اجرا می‌شوند و کادرها و دکمه‌ها برای لمس طراحی شده‌اند."),
]


def hub_page():
    url = HUB
    title = "ابزارهای ارائه‌دهنده رایگان | زمان‌سنج ارائه، کنتراست رنگ، پالت و ارجاع APA"
    desc = "شش ابزار رایگان برای ارائه‌دهنده‌ها: زمان‌سنج ارائه با شمارش معکوس، بررسی کنتراست رنگ، مولد پالت و گرادیان، ماشین‌حساب ابعاد اسلاید، ساخت ارجاع APA و جدول زمانی؛ رایگان و بدون نیاز به نصب."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای ارائه‌دهنده رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای ارائه‌دهنده", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای ارائه‌دهنده رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/presenter/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/presenter/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/presenter/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای ارائه‌دهنده</nav>
<section class="hero"><h1><em>ابزارهای ارائه‌دهنده؛ زمان، رنگ، اندازه و منبع</em></h1><p class="lead">زمان ارائه را با شمارش معکوس کنترل کن، کنتراست رنگ اسلاید را بسنج، پالت و گرادیان بساز، اندازه‌ی اسلاید را حساب کن، ارجاع APA بنویس و جدول زمانی بساز؛ همه در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ رابط کاملاً فارسی</li><li>⚡ نتیجه‌ی آنی</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای ارائه‌دهنده‌ی پاورپوینت‌ساز شش ابزار آنلاین‌اند که برای آماده‌کردن و اجرای یک ارائه لازم می‌شوند و همه همان لحظه در مرورگر خودت نتیجه می‌دهند؛ ورود و ثبت‌نام هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چطور از این ابزارها بهترین نتیجه را بگیرم؟</h2><p>برای یک ارائه‌ی کامل، ابزارها را به این ترتیب به کار ببر: اندازه‌ی اسلاید را با ماشین‌حساب ابعاد تنظیم کن، پالت رنگ بساز، کنتراست متن و پس‌زمینه را بسنج، منبع‌ها را با APA بنویس و پیش از ارائه با زمان‌سنج تمرین کن.</p>
<p>برای محاسبه‌ی تعداد اسلاید مناسب هر زمان، <a href="/tools/slide-count-calculator">ماشین‌حساب تعداد اسلاید</a> و برای تخمین زمان یک متن، <a href="/tools/speech-time-calculator">محاسبه‌ی زمان سخنرانی</a> را ببین. ابزارهای متن (شمارش کلمه، تبدیل تاریخ و عدد) در <a href="/tools/persian">ابزارهای متن فارسی</a> هستند. بعد از آماده‌شدن محتوا، <a href="/">پاورپوینت‌ساز فارسی</a> فایل PPTX قابل‌ویرایش می‌سازد. ابزارهای دیگر: <a href="/tools/office">ابزارهای آفیس</a>، <a href="/tools/pdf">ابزارهای PDF</a>، <a href="/tools/image">ابزارهای عکس</a> و <a href="/tools">همه‌ی ابزارهای رایگان</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>مشخصات خودت (زمان، رنگ، اندازه یا منبع) را وارد کن.</li><li>نتیجه را کپی کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(HUB_FAQ)}</section>
{CTA}
</main>
{FOOTER}
<script src="/tools/tools.js" defer></script>
<script src="/ndk.js" defer></script>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی ارائه‌دهنده‌ها")
