# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای فایل آفیس سایت: public/tools/office/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-office-tools.py
محتوا و فرم هر ابزار در scripts/office_tools_data.py است؛ منطق هر ابزار در public/tools/office/js/<slug>.js و هسته‌ی مشترک در public/tools/office/office-core.js.
ابزارهای آفیس روی pdf-core.js (PT) و image-core.js (IT) سوار می‌شوند و فایل‌های OOXML را با JSZip سایت (/jszip.min.js) باز می‌کنند؛ پس هر صفحه چهار اسکریپت می‌خواند.
اجزای مشترک صفحه (head، هدر، فوتر، FAQ) از gen-pdf-tools.py می‌آید تا ظاهر و سئوی دسته‌ها یکدست بماند.
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from office_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "office")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/office"
FOOTER = G.FOOTER  # فوتر مشترک شامل لینک ابزارهای PDF، عکس و آفیس است
CTA = '''<div class="cta"><strong style="font-size:1.1rem">پاورپوینت فارسی را خودکار بساز</strong><p>موضوعت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/tools/image/compress-image", "🗜️ کم‌حجم کردن عکس"), ("/tools/pdf/merge-pdf", "📎 ادغام PDF"), ("/tools/persian-text-fixer", "🛠️ اصلاح متن فارسی"), ("/tools/image", "🖼️ ابزارهای عکس"), ("/tools/pdf", "📄 ابزارهای PDF")]
GUIDES = [("/", "ساخت پاورپوینت فارسی با هوش مصنوعی"), ("/tools/speech-time-calculator", "محاسبه‌ی زمان سخنرانی"), ("/tools", "همه‌ی ابزارهای رایگان")]
SAFE = "این ابزار کاملاً در مرورگر خودت اجرا می‌شود: فایل تو از دستگاهت بیرون نمی‌رود، در سرور ذخیره نمی‌شود و کسی آن را نمی‌بیند؛ به همین دلیل می‌توانیم آن را رایگان بدهیم و برای فایل‌های شخصی و کاری هم مناسب است. فقط خود ابزار و کتابخانه‌ی فشرده‌سازی JSZip از همین سایت بارگذاری می‌شود."


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/office/office.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای آفیس", HUB), (t["og"], url))
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "inLanguage": "fa-IR", "dateModified": MODIFIED, "isPartOf": WEB},
        {"@type": "WebApplication", "@id": url + "#app", "name": t["og"], "url": url, "description": t["desc"] + " رایگان و بدون نیاز به ورود",
         "applicationCategory": "BusinessApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "inLanguage": "fa-IR",
         "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "IRR", "availability": "https://schema.org/InStock"},
         "provider": ORG, "featureList": t["feats"], "image": f"{SITE}/og-image.png"},
        crumb, G.faq_ld(t["faq"]),
        {"@type": "HowTo", "name": t["howto"], "inLanguage": "fa-IR", "step": [{"@type": "HowToStep", "position": i + 1, "text": s} for i, s in enumerate(t["steps"])]},
    ]}
    o = head(t["title"], t["desc"], url, t["og"], ld)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/office">ابزارهای آفیس</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="office/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += f'<section class="card"><h2>چرا فایل من در امان است؟</h2><p>{SAFE}</p></section>\n'
    chips = "".join(f'<a class="chip" href="/tools/office/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/office">همه‌ی ابزارهای آفیس ←</a>'
    o += f'<section class="card"><h2>ابزارهای آفیس مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in OTHER)
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    o += f'<script src="/tools/pdf/pdf-core.js" defer></script>\n<script src="/tools/image/image-core.js" defer></script>\n<script src="/tools/office/office-core.js" defer></script>\n<script src="/tools/office/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای فایل آفیس این سایت چه کارهایی می‌کنند؟", "شش کار: استخراج متن و یادداشت‌های PPTX، استخراج عکس از PPTX و DOCX، شمار کلمه‌ی هر اسلاید، پاک‌کردن نام نویسنده و متادیتای PPTX، کم‌حجم کردن PPTX با فشرده‌سازی عکس‌ها و تبدیل XLSX و CSV به جدول متنی."),
    ("آیا فایل‌های من آپلود می‌شوند؟", "نه؛ فایل‌های آفیس در واقع بسته‌ی ZIP حاوی XML هستند و همه‌ی ابزارها آن‌ها را در مرورگر خودت باز و پردازش می‌کنند. فایل به سرور فرستاده نمی‌شود."),
    ("کدام فرمت‌ها پشتیبانی می‌شوند؟", "فرمت‌های جدید آفیس: PPTX، DOCX (فقط استخراج عکس) و XLSX. فرمت‌های قدیمی PPT، DOC و XLS و فایل‌های رمزدار باز نمی‌شوند؛ آن‌ها را در آفیس بدون رمز و با Save As به فرمت جدید ذخیره کن."),
    ("چرا ابزارها رایگان‌اند و ورود نمی‌خواهند؟", "چون پردازش در مرورگر خودت انجام می‌شود و هزینه‌ی سرور ندارد."),
    ("فایل خیلی بزرگ را می‌شود پردازش کرد؟", "هر فایل تا ۱۵۰ مگابایت پذیرفته می‌شود، ولی چون کار روی دستگاه خودت انجام می‌شود، فایل‌های بزرگ روی موبایل کند است یا ممکن است حافظه کم بیاورد."),
    ("اگر فایلم چند عکس بزرگ دارد چه کنم؟", "با «کم‌حجم کردن PPTX» عکس‌های داخل فایل را سبک کن. برای پاک‌کردن اطلاعات شخصی هم «حذف متادیتای PPTX» را بزن."),
]


def hub_page():
    url = HUB
    title = "ابزارهای فایل آفیس آنلاین رایگان | PPTX، DOCX و XLSX"
    desc = "شش ابزار رایگان برای فایل‌های آفیس: استخراج متن و عکس از PPTX و DOCX، شمار کلمه‌ی اسلایدها، حذف نام نویسنده، کم‌حجم کردن PPTX و تبدیل اکسل و CSV به جدول؛ بدون آپلود فایل."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای فایل آفیس آنلاین رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای آفیس", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای فایل آفیس آنلاین رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/office/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/office/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/office/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای آفیس</nav>
<section class="hero"><h1><em>ابزارهای فایل آفیس؛ PPTX، DOCX و XLSX</em></h1><p class="lead">متن و عکس فایل‌های آفیس را بیرون بکش، اسلایدها را بشمار، نام نویسنده را پاک کن، پاورپوینت را کم‌حجم کن و اکسل را به جدول متنی تبدیل کن؛ همه در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>🆓 رایگان</li><li>🔒 فایل آپلود نمی‌شود</li><li>⚡ بدون نصب آفیس</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای فایل آفیس پاورپوینت‌ساز شش ابزار آنلاین‌اند که فایل‌های PPTX، DOCX و XLSX را در مرورگر خودت باز و پردازش می‌کنند. فایل تو به سرور فرستاده نمی‌شود؛ ورود هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چرا ابزارهای آفیس ما بار سرور ندارند؟</h2><p>فایل‌های جدید آفیس (PPTX، DOCX و XLSX) در اصل بسته‌ی ZIP حاوی فایل‌های XML و عکس‌اند. کتابخانه‌ی JSZip آن را در مرورگر باز می‌کند و ابزارها مستقیماً روی همین ساختار کار می‌کنند؛ پس فایل از دستگاهت بیرون نمی‌رود، حریم خصوصی حفظ می‌شود و ابزارها رایگان می‌مانند. سرعت کار به دستگاه خودت بستگی دارد.</p>
<p>برای ساخت ارائه‌ی تازه، <a href="/">پاورپوینت‌ساز فارسی</a> فایل PPTX قابل‌ویرایش می‌سازد. ابزارهای دیگر: <a href="/tools/pdf">ابزارهای PDF</a>، <a href="/tools/image">ابزارهای عکس</a> و <a href="/tools">همه‌ی ابزارهای رایگان</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>فایل PPTX، DOCX یا XLSX خودت را بده.</li><li>نتیجه را کپی یا دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(HUB_FAQ)}</section>
{CTA}
</main>
{FOOTER}
<script src="/tools/tools.js" defer></script>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی آفیس")
