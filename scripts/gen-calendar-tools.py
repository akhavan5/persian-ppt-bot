# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای زمان، تقویم و مناسبت: public/tools/calendar/.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-calendar-tools.py
محتوا و فرم هر ابزار در scripts/calendar_tools_data.py است؛ منطق در public/tools/calendar/js/<slug>.js و calendar-core.js.
تبدیل شمسی و میلادی از public/tools/persian/js/shamsi-miladi-date-converter.js می‌آید.
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from calendar_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "calendar")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/calendar"
FOOTER = G.FOOTER  # فوتر مشترک (شامل لینک ابزارهای زمان و تقویم) در gen-pdf-tools.py
CTA = '''<div class="cta"><strong style="font-size:1.1rem">ارائه هم داری؟ پاورپوینتش را بساز</strong><p>موضوع یا متنت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/tools/business", "🗂️ ابزارهای اداری و دفتری"), ("/tools/finance", "💼 ابزارهای کسب‌وکار و مالی"), ("/tools/teacher", "🍎 ابزارهای معلم و مدرسه"), ("/tools/persian", "🔤 ابزارهای متن فارسی")]
GUIDES = [("/", "ساخت پاورپوینت فارسی با هوش مصنوعی"), ("/text-to-pptx", "ساخت پاورپوینت از متن"), ("/tools", "همه‌ی ابزارهای رایگان")]
SAFE_T = 'درباره‌ی حریم خصوصی'
SAFE = '<p>محاسبه‌ها در مرورگر خودت انجام می‌شود و آنچه می‌نویسی برای محاسبه به سرور فرستاده نمی‌شود.</p>'


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/persian/persian.css">\n<link rel="stylesheet" href="/tools/calendar/calendar.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای زمان و تقویم", HUB), (t["og"], url))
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
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/calendar">ابزارهای زمان و تقویم</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="calendar/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += f'<section class="card"><h2>{SAFE_T}</h2>{SAFE}</section>\n'
    chips = "".join(f'<a class="chip" href="/tools/calendar/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/calendar">همه‌ی ابزارهای زمان و تقویم ←</a>'
    o += f'<section class="card"><h2>ابزارهای زمان و تقویم مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in t.get("extra", []) + [x for x in OTHER if x[0] not in [e[0] for e in t.get("extra", [])]][:4])
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    libs = ["persian/persian-core.js", "persian/js/shamsi-miladi-date-converter.js", "calendar/calendar-core.js"] + (["calendar/hafez-data.js"] if t["slug"] == "hafez-fal" else []) + [f"calendar/js/{t['js']}.js", "tools.js"]
    o += "".join(f'<script src="/tools/{p}" defer></script>\n' for p in libs) + '<script src="/ndk.js" defer></script>\n' + "</body>\n</html>\n"
    return o


HUB_FAQ = [
    ("در ابزارهای زمان و تقویم چه چیزی هست؟", "اختلاف دو تاریخ، محاسبه‌ی سن، مهلت‌ها، تبدیل شمسی و قمری و میلادی، شمارش معکوس، ابجد، اوقات شرعی و فال حافظ."),
    ("تاریخ‌های قمری دقیق‌اند؟", "محاسبه‌ای‌اند و ممکن است یک روز با تقویم رسمی ایران فرق کنند؛ امکان تنظیم دستی هست."),
    ("اطلاعات ذخیره می‌شود؟", "محاسبه در مرورگر خودت است."),
]


def hub_page():
    url = HUB
    title = "ابزارهای تقویم: سن، اختلاف تاریخ، مهلت و اوقات شرعی"
    desc = "هشت ابزار رایگان: اختلاف دو تاریخ شمسی، سن، مهلت‌ها، تبدیل سه تقویم، شمارش معکوس، ابجد، اوقات شرعی و فال حافظ."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای زمان و تقویم", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای زمان و تقویم", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای زمان و تقویم", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/calendar/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/calendar/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/calendar/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای زمان و تقویم</nav>
<section class="hero"><h1><em>زمان، تقویم و مناسبت</em></h1><p class="lead">سن و سررسید را حساب کن، تاریخ را تبدیل کن، اوقات شرعی بگیر و برای رویدادت شمارش معکوس بساز.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ تقویم شمسی</li><li>⚡ نتیجه‌ی آنی</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> همه‌ی محاسبه‌ها در مرورگر انجام می‌شود؛ تبدیل شمسی و میلادی دقیق و تاریخ قمری تقریبی است.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی تقویم")
