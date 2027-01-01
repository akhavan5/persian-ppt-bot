# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای متن فارسی سایت: public/tools/persian/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-persian-tools.py
محتوا و فرم هر ابزار در scripts/persian_tools_data.py است؛ منطق هر ابزار در public/tools/persian/js/<slug>.js و هسته‌ی مشترک در public/tools/persian/persian-core.js.
این ابزارها فقط متن را در مرورگر پردازش می‌کنند (بدون کتابخانه‌ی خارجی)؛ پس هر صفحه سه اسکریپت می‌خواند: persian-core.js، js/<slug>.js و tools.js.
اجزای مشترک صفحه (head، هدر، FAQ) از gen-pdf-tools.py می‌آید تا ظاهر و سئوی دسته‌ها یکدست بماند.
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from persian_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "persian")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/persian"
FOOTER = G.FOOTER  # فوتر مشترک (شامل لینک ابزارهای متن فارسی) در gen-pdf-tools.py
CTA = '''<div class="cta"><strong style="font-size:1.1rem">متن آماده است؟ پاورپوینتش را بساز</strong><p>موضوع یا متنت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/tools/persian-text-fixer", "🛠️ اصلاح متن فارسی"), ("/tools/persian-digits-converter", "🔢 تبدیل ارقام فارسی و انگلیسی"), ("/tools/speech-time-calculator", "⏱️ محاسبه‌ی زمان سخنرانی"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/pdf", "📄 ابزارهای PDF"), ("/tools/image", "🖼️ ابزارهای عکس")]
GUIDES = [("/", "ساخت پاورپوینت فارسی با هوش مصنوعی"), ("/text-to-pptx", "ساخت پاورپوینت از متن"), ("/tools", "همه‌ی ابزارهای رایگان")]
SAFE_T = 'ساخته\u200cشده برای متن فارسی'
SAFE = '<ul><li>ی و ک، ارقام فارسی و عربی، نیم\u200cفاصله و جهت راست\u200cبه\u200cچپ درست شناخته و نمایش داده می\u200cشود.</li><li>با هر تایپ، نتیجه همان لحظه به\u200cروز می\u200cشود؛ بدون دکمه\u200cی اضافه و بدون انتظار.</li><li>روی گوشی، تبلت و رایانه بدون نصب کار می\u200cکند.</li><li>نتیجه را با یک کلیک کپی یا دانلود کن و در ورد، پاورپوینت\u200cساز یا ابزار بعدی بگذار.</li></ul>'


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/persian/persian.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای متن فارسی", HUB), (t["og"], url))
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
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/persian">ابزارهای متن فارسی</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="persian/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += f'<section class="card"><h2>{SAFE_T}</h2>{SAFE}</section>\n'
    chips = "".join(f'<a class="chip" href="/tools/persian/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/persian">همه‌ی ابزارهای متن فارسی ←</a>'
    o += f'<section class="card"><h2>ابزارهای متن فارسی مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in t.get("extra", []) + [x for x in OTHER if x[0] not in [e[0] for e in t.get("extra", [])]][:4])
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    o += f'<script src="/tools/persian/persian-core.js" defer></script>\n{"".join(f'<script src="{u}" defer></script>' + chr(10) for u in t.get("extra_libs", []))}<script src="/tools/persian/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای متن فارسی این سایت چه کارهایی می‌کنند؟", "هشت کار: تبدیل تاریخ شمسی و میلادی، تبدیل عدد به حروف، شمارش کلمه و نویسه، یافتن و جایگزینی متن، حذف سطرهای تکراری، مرتب‌سازی سطرها، تبدیل Markdown به متن ساده و ساخت جدول Markdown از CSV."),
    ("ابزارها را چطور کنار هم استفاده کنم؟", "خروجی هر ابزار را می‌شود در ابزار بعدی گذاشت؛ مثلاً متن را با «اصلاح متن فارسی» تمیز کن، با «یافتن و جایگزینی» ویرایش کن، با «حذف سطر تکراری» و «مرتب‌سازی» مرتب کن و در «شمارنده‌ی کلمه» با سقف پیامک و توییت بسنج."),
    ("برای استفاده ثبت‌نام لازم است؟", "نه؛ همه‌ی ابزارها رایگان‌اند و بدون ثبت‌نام و ورود کار می‌کنند. صفحه را باز کن و شروع کن."),
    ("روی گوشی هم کار می‌کنند؟", "بله؛ در مرورگر گوشی اجرا می‌شوند و کادرها و دکمه‌ها برای لمس طراحی شده‌اند."),
    ("برای ی و ک عربی و حروف جداشده‌ی کپی از PDF چه کنم؟", "از ابزار «اصلاح متن فارسی» استفاده کن که ی و ک عربی، کشیده، فاصله‌ی اضافه و حروف جداشده را یک‌جا درست می‌کند؛ «یافتن و جایگزینی» هم برای جایگزینی‌های دلخواه است."),
    ("نتیجه را چطور ذخیره کنم؟", "با دکمه‌ی «کپی نتیجه» آن را در ورد یا هر برنامه‌ی دیگر بچسبان، یا با «دانلود فایل» به‌صورت فایل متنی بگیر."),
]


def hub_page():
    url = HUB
    title = "ابزارهای متن فارسی آنلاین رایگان | تبدیل تاریخ، عدد به حروف، شمارنده کلمه"
    desc = "هشت ابزار رایگان برای متن فارسی: تبدیل تاریخ شمسی و میلادی، عدد به حروف، شمارنده‌ی کلمه و نویسه، یافتن و جایگزینی، حذف و مرتب‌سازی سطرها، Markdown به متن ساده و CSV به جدول Markdown؛ رایگان و بدون نیاز به نصب."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای متن فارسی آنلاین رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای متن فارسی", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای متن فارسی آنلاین رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/persian/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/persian/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/persian/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای متن فارسی</nav>
<section class="hero"><h1><em>ابزارهای متن فارسی؛ تاریخ، عدد، شمارش و ویرایش</em></h1><p class="lead">تاریخ شمسی و میلادی را تبدیل کن، عدد را به حروف بنویس، کلمه و نویسه بشمار، متن را جایگزین و مرتب کن و Markdown و CSV را به متن و جدول درآور؛ همه در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ رابط کاملاً فارسی</li><li>⚡ نتیجه‌ی آنی</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای متن فارسی پاورپوینت‌ساز هشت ابزار آنلاین‌اند که متن، تاریخ و عدد را همان لحظه و بدون انتظار در مرورگر خودت پردازش می‌کنند؛ ورود و ثبت‌نام هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چطور از این ابزارها بهترین نتیجه را بگیرم؟</h2><p>ابزارها را زنجیروار به کار ببر: متن کپی‌شده از PDF یا چت‌بات را با <a href="/tools/persian-text-fixer">اصلاح متن فارسی</a> تمیز کن، با «یافتن و جایگزینی» ویرایش کن، با «حذف سطر تکراری» و «مرتب‌سازی سطرها» مرتب کن و در پایان با «شمارنده‌ی کلمه» ببین به سقف پیامک، توییت یا متا می‌رسد یا نه. نتیجه‌ی هر مرحله با یک کلیک کپی می‌شود و برای مرحله‌ی بعد آماده است.</p>
<p>برای ارقام، <a href="/tools/persian-digits-converter">تبدیل ارقام فارسی و انگلیسی</a> را ببین. بعد از آماده‌شدن متن، <a href="/">پاورپوینت‌ساز فارسی</a> فایل PPTX قابل‌ویرایش می‌سازد. ابزارهای دیگر: <a href="/tools/office">ابزارهای آفیس</a>، <a href="/tools/pdf">ابزارهای PDF</a>، <a href="/tools/image">ابزارهای عکس</a> و <a href="/tools">همه‌ی ابزارهای رایگان</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>متن، تاریخ یا عدد خودت را بنویس یا بچسبان.</li><li>نتیجه را کپی یا دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی متن فارسی")
