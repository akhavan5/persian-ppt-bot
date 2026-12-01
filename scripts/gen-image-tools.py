# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای عکس سایت: public/tools/image/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-image-tools.py
محتوا و فرم هر ابزار در scripts/image_tools_data.py است؛ منطق هر ابزار در public/tools/image/js/<slug>.js و هسته‌ی مشترک در public/tools/image/image-core.js.
ابزارهای عکس روی pdf-core.js (شیء PT) سوار می‌شوند؛ پس هر صفحه سه اسکریپت می‌خواند: pdf-core.js، image-core.js و فایل خود ابزار.
اجزای مشترک صفحه (head، هدر، فوتر، FAQ) از gen-pdf-tools.py می‌آید تا ظاهر و سئوی دو دسته یکدست بماند.
خروجی HTML در گیت می‌ماند؛ پس از ویرایش داده‌ها دوباره اجرا کن. ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from image_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "image")
BY = {t["slug"]: t for t in TOOLS}
E, J, ORG, WEB = G.E, G.J, G.ORG, G.WEB
HUB = f"{SITE}/tools/image"
FOOTER = G.FOOTER  # فوتر مشترک شامل لینک ابزارهای PDF، عکس و آفیس است
CTA = '''<div class="cta"><strong style="font-size:1.1rem">عکس‌هایت را به پاورپوینت تبدیل کن</strong><p>عکس یا موضوعت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/image-to-pptx">✨ تبدیل عکس به پاورپوینت</a></div>'''
OTHER = [("/tools/pdf/image-to-pdf", "🖼️ تبدیل عکس به PDF"), ("/tools/pdf/pdf-to-image", "📷 تبدیل PDF به عکس"), ("/tools/pdf/compress-scanned-pdf", "🗜️ کم‌حجم کردن PDF"), ("/tools/office/extract-office-images", "📦 استخراج عکس از PPTX و DOCX"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/persian-text-fixer", "🛠️ اصلاح متن فارسی")]
GUIDES = [("/image-to-pptx", "تبدیل عکس به پاورپوینت"), ("/ppt-with-images", "پاورپوینت با تصویر خودکار"), ("/tools", "همه‌ی ابزارهای رایگان")]


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/image/image.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای عکس", HUB), (t["og"], url))
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "inLanguage": "fa-IR", "dateModified": MODIFIED, "isPartOf": WEB},
        {"@type": "WebApplication", "@id": url + "#app", "name": t["og"], "url": url, "description": t["desc"] + " رایگان و بدون نیاز به ورود",
         "applicationCategory": "MultimediaApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "inLanguage": "fa-IR",
         "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "IRR", "availability": "https://schema.org/InStock"},
         "provider": ORG, "featureList": t["feats"], "image": f"{SITE}/og-image.png"},
        crumb, G.faq_ld(t["faq"]),
        {"@type": "HowTo", "name": t["howto"], "inLanguage": "fa-IR", "step": [{"@type": "HowToStep", "position": i + 1, "text": s} for i, s in enumerate(t["steps"])]},
    ]}
    o = head(t["title"], t["desc"], url, t["og"], ld)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/image">ابزارهای عکس</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="image/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += '<section class="card"><h2>چرا عکس من در امان است؟</h2><p>این ابزار کاملاً در مرورگر خودت اجرا می‌شود: عکس تو از دستگاهت بیرون نمی‌رود، در سرور ذخیره نمی‌شود و کسی آن را نمی‌بیند؛ به همین دلیل می‌توانیم آن را رایگان بدهیم و برای عکس‌های شخصی و مدارک هم مناسب است. فقط خود ابزار و (در صورت لزوم) یک کتابخانه‌ی کوچک از همین سایت بارگذاری می‌شود.</p></section>\n'
    chips = "".join(f'<a class="chip" href="/tools/image/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/image">همه‌ی ابزارهای عکس ←</a>'
    o += f'<section class="card"><h2>ابزارهای عکس مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in OTHER)
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    o += f'<script src="/tools/pdf/pdf-core.js" defer></script>\n<script src="/tools/image/image-core.js" defer></script>\n<script src="/tools/image/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای عکس این سایت چه کارهایی می‌کنند؟", "ده کار رایج: کم‌حجم کردن عکس، تغییر اندازه، تبدیل فرمت PNG و JPG و WebP، برش، گوشه‌گرد کردن، حذف متادیتا و موقعیت مکانی، ساخت QR کد، استخراج پالت رنگ از عکس، ساخت فاوآیکون و ساخت کلاژ."),
    ("آیا عکس‌های من آپلود می‌شوند؟", "نه؛ همه‌ی ابزارها در مرورگر خودت اجرا می‌شوند و عکس به سرور فرستاده نمی‌شود. حتی رمز وای‌فای یا لینکی که برای QR می‌نویسی ذخیره نمی‌شود."),
    ("چرا ابزارها رایگان‌اند و ورود نمی‌خواهند؟", "چون پردازش در مرورگر خودت انجام می‌شود و هزینه‌ی سرور ندارد، پولی نمی‌گیریم. ورود هم لازم نیست."),
    ("چطور حجم عکس را به ۱۰۰ کیلوبایت برسانم؟", "در ابزار کم‌حجم کردن عکس، عدد ۱۰۰ را در «حجم هدف» بنویس؛ کیفیت و در صورت لزوم ابعاد خودکار تنظیم می‌شود."),
    ("حداکثر حجم عکس چقدر است؟", "هر عکس تا ۱۵۰ مگابایت پذیرفته می‌شود؛ ولی چون پردازش روی دستگاه خودت است و مرورگرها سقف حدود ۱۶ میلیون پیکسل برای هر بوم دارند، عکس‌های بسیار بزرگ ممکن است کوچک‌تر شوند یا روی گوشی خطا بدهند."),
    ("روی گوشی هم کار می‌کنند؟", "بله؛ در مرورگر گوشی (کروم و سافاری جدید) اجرا می‌شوند و دکمه‌ها برای لمس طراحی شده‌اند."),
    ("برای عکس‌های درون PDF یا اسلاید چه کنم؟", "برای ساخت PDF از عکس، «تبدیل عکس به PDF» و برای برداشتن عکس صفحه‌های PDF «تبدیل PDF به عکس» را در ابزارهای PDF ببین. برای ساخت ارائه از عکس‌ها هم می‌توانی از تبدیل عکس به پاورپوینت استفاده کنی."),
]


def hub_page():
    url = HUB
    title = "ابزارهای عکس آنلاین رایگان | کم‌حجم کردن، تغییر سایز، تبدیل فرمت و QR کد"
    desc = "ده ابزار عکس رایگان و آنلاین: کم‌حجم کردن، تغییر اندازه، تبدیل PNG و JPG و WebP، برش، گوشه‌گرد، حذف متادیتا، ساخت QR کد، پالت رنگ، فاوآیکون و کلاژ؛ بدون آپلود عکس."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای عکس آنلاین رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای عکس", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای عکس آنلاین رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/image/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/image/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/image/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای عکس</nav>
<section class="hero"><h1><em>ابزارهای عکس آنلاین و رایگان</em></h1><p class="lead">کم‌حجم کردن، تغییر سایز، تبدیل فرمت، برش، گوشه‌گرد، حذف متادیتا، QR کد، پالت رنگ، فاوآیکون و کلاژ؛ بدون نصب، بدون آپلود و با پردازش کامل در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>🆓 رایگان</li><li>🔒 عکس آپلود نمی‌شود</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای عکس پاورپوینت‌ساز ده ابزار آنلاین‌اند که کارهای رایج عکس را در مرورگر خودت انجام می‌دهند. عکس تو به سرور فرستاده نمی‌شود؛ ورود هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چرا ابزارهای عکس ما بار سرور ندارند؟</h2><p>همه‌ی پردازش‌ها با قابلیت‌های خود مرورگر (بوم HTML، فشرده‌سازی JPG و WebP) و چند کتابخانه‌ی کوچک متن‌باز در مرورگر خودت انجام می‌شود. عکس از دستگاهت بیرون نمی‌رود، پس نیازی به صف و انتظار نیست، حریم خصوصی عکس‌هایت حفظ می‌شود و ابزارها رایگان می‌مانند. سرعت کار به دستگاه خودت بستگی دارد.</p>
<p>برای کار با فایل‌های PDF، <a href="/tools/pdf">ابزارهای PDF</a> و برای فایل‌های PPTX، DOCX و XLSX <a href="/tools/office">ابزارهای آفیس</a> را ببین؛ برای ساخت ارائه از عکس‌ها، <a href="/image-to-pptx">تبدیل عکس به پاورپوینت</a> و <a href="/">پاورپوینت‌ساز فارسی</a> فایل PPTX قابل‌ویرایش می‌سازند. ابزارهای دیگر: <a href="/tools">همه‌ی ابزارهای رایگان</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>عکس یا متن خودت را بده.</li><li>نتیجه را دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی عکس")
