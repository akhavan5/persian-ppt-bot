# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای PDF سایت: public/tools/pdf/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-pdf-tools.py
محتوا و فرم هر ابزار در scripts/pdf_tools_data*.py است؛ منطق هر ابزار در public/tools/pdf/js/<slug>.js.
خروجی HTML تولیدشده در گیت می‌ماند (مثل بقیه‌ی public/tools)؛ پس از ویرایش داده‌ها دوباره اجرا کن.
یادآوری: ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap) و public/llms.txt هم اضافه کن."""
import json, os, sys, html
sys.path.insert(0, os.path.dirname(__file__))
from pdf_tools_data import TOOLS, SITE, MODIFIED
import pdf_tools_data2  # noqa: F401  (ثبت ابزار ۶ تا ۱۰)

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "tools", "pdf")
BY = {t["slug"]: t for t in TOOLS}
E = html.escape
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
ORG = {"@id": f"{SITE}/#org"}
WEB = {"@id": f"{SITE}/#website"}
HUB = f"{SITE}/tools/pdf"

HEAD_GA = '''<script async src="https://www.googletagmanager.com/gtag/js?id=G-7W4KTFJGE9"></script>
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config','G-7W4KTFJGE9');
</script>'''

HEADER = '''<header class="top"><div class="wrap in"><a class="brand" href="/" aria-label="پاورپوینت‌ساز فارسی"><i>📊</i><span>پاورپوینت‌ساز فارسی</span></a><nav class="links" aria-label="منوی اصلی"><a href="/#features">ویژگی‌ها</a><a href="/tools" aria-current="page">ابزارهای رایگان</a><a href="/#pricing">تعرفه</a><a href="/blog">وبلاگ</a><a href="/#contact">تماس با ما</a></nav><a class="btn sm" href="/">✨ ساخت پاورپوینت</a></div></header>'''
FOOTER = '''<footer><div class="wrap"><a class="brand" href="/"><i>📊</i><span>پاورپوینت‌ساز فارسی</span></a><p>از یک موضوع ساده تا ارائه‌ای کامل و آماده‌ی نمایش؛ فارسی، راست‌به‌چپ و قابل‌ویرایش. محاسبه‌ی ابزارها در مرورگر شما انجام می‌شود و فایل و متن شما ذخیره یا ارسال نمی‌شود.</p><nav class="fnav" aria-label="پیوندها"><a href="/#features">ویژگی‌ها</a><a href="/#pricing">تعرفه</a><a href="/tools">ابزارهای رایگان</a><a href="/tools/pdf">ابزارهای PDF</a><a href="/tools/image">ابزارهای عکس</a><a href="/tools/office">ابزارهای آفیس</a><a href="/tools/persian">ابزارهای متن فارسی</a><a href="/tools/presenter">ابزارهای ارائه‌دهنده</a><a href="/tools/audio">ابزارهای صدا</a><a href="/tools/thesis">ابزارهای پایان‌نامه</a><a href="/tools/proposal">ابزارهای پروپوزال</a><a href="/tools/research">مقاله و منابع</a><a href="/tools/stats">آمار پژوهش</a><a href="/tools/charts">نمودار و جدول</a><a href="/tools/files">فایل‌های پژوهشی</a><a href="/tools/teacher">معلم و مدرسه</a><a href="/tools/business">اداری و دفتری</a><a href="/blog">وبلاگ</a><a href="/free">پاورپوینت ساز رایگان</a><a href="/telegram-bot">ربات تلگرام</a><a href="/ai-powerpoint-maker">پاورپوینت ساز هوش مصنوعی</a><a href="/#contact">تماس با ما</a></nav></div></footer>'''
CTA = '''<div class="cta"><strong style="font-size:1.1rem">PDF را به پاورپوینت قابل‌ویرایش تبدیل کن</strong><p>فایل PDF یا موضوعت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/pdf-to-pptx">✨ تبدیل PDF به پاورپوینت</a></div>'''

OTHER = [("/tools/persian-text-fixer", "🛠️ اصلاح متن فارسی"), ("/tools/persian-digits-converter", "🔢 تبدیل اعداد به فارسی"), ("/tools/slide-count-calculator", "🧮 ماشین‌حساب تعداد اسلاید"), ("/tools/image", "🖼️ ابزارهای عکس"), ("/tools/image/compress-image", "🗜️ کم‌حجم کردن عکس"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/office/extract-pptx-text", "📝 استخراج متن PPTX")]
GUIDES = [("/pdf-to-pptx", "تبدیل PDF به پاورپوینت (با OCR برای اسکن)"), ("/image-to-pptx", "تبدیل عکس به پاورپوینت"), ("/tools", "همه‌ی ابزارهای رایگان")]
EXTRA_GUIDES = {
    "extract-pdf-text": [("/tools/persian-text-fixer", "اصلاح متن فارسی برای پاورپوینت")],
    "add-pdf-page-numbers": [("/tools/persian-digits-converter", "تبدیل اعداد انگلیسی به فارسی")],
}


def head(title, desc, url, og_title, extra_ld, kw_img_alt=None):
    return f'''<!doctype html>
<html lang="fa" dir="rtl">
<head>
{HEAD_GA}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#2563eb">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="fa-IR" href="{url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<meta property="og:type" content="website"><meta property="og:locale" content="fa_IR"><meta property="og:site_name" content="پاورپوینت‌ساز فارسی">
<meta property="og:title" content="{E(og_title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{E(og_title)} | پاورپوینت‌ساز فارسی">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(og_title)}"><meta name="twitter:description" content="{E(desc)}">
<link rel="alternate" hreflang="x-default" href="{url}">
<link rel="preload" href="/fonts/Vazirmatn-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/tools/tools.css">
<script type="application/ld+json">{J(extra_ld)}</script>
</head>
<body>
{HEADER}
<main class="wrap">
'''


def crumb_ld(*items):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


def faq_ld(faq):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}


def faq_html(faq):
    return "".join(f"<details><summary>{E(q)}</summary><p>{E(a)}</p></details>" for q, a in faq)


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای PDF", HUB), (t["og"], url))
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": t["title"], "inLanguage": "fa-IR", "dateModified": MODIFIED, "isPartOf": WEB},
        {"@type": "WebApplication", "@id": url + "#app", "name": t["og"], "url": url, "description": t["desc"] + " رایگان و بدون نیاز به ورود",
         "applicationCategory": "UtilitiesApplication", "operatingSystem": "Web", "browserRequirements": "Requires JavaScript", "inLanguage": "fa-IR",
         "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "IRR", "availability": "https://schema.org/InStock"},
         "provider": ORG, "featureList": t["feats"], "image": f"{SITE}/og-image.png"},
        crumb, faq_ld(t["faq"]),
        {"@type": "HowTo", "name": t["howto"], "inLanguage": "fa-IR", "step": [{"@type": "HowToStep", "position": i + 1, "text": s} for i, s in enumerate(t["steps"])]},
    ]}
    o = head(t["title"], t["desc"], url, t["og"], ld)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/pdf">ابزارهای PDF</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="pdf/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += '<section class="card"><h2>از ایده تا ارائه‌ی کامل</h2><p>موضوعت را بنویس و یک پاورپوینت فارسی با طراحی آماده و قابل‌ویرایش بگیر.</p><p><a class="btn" href="/">ساخت پاورپوینت</a></p></section>\n'
    chips = "".join(f'<a class="chip" href="/tools/pdf/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"])
    chips += '<a class="chip" href="/tools/pdf">همه‌ی ابزارهای PDF ←</a>'
    o += f'<section class="card"><h2>ابزارهای PDF مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in OTHER)
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    gl = EXTRA_GUIDES.get(t["slug"], []) + GUIDES
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in gl) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    extra = '<script src="/tools/persian/persian-docx.js" defer></script>\n' if t["slug"] == "extract-pdf-text" else ""
    o += f'<script src="/tools/pdf/pdf-core.js" defer></script>\n{extra}<script src="/tools/pdf/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای PDF این سایت چه کارهایی می‌کنند؟", "ده کار رایج: ادغام PDF، جدا کردن صفحه‌ها، استخراج یا حذف صفحه، چرخاندن و مرتب‌سازی صفحه، تبدیل عکس به PDF، تبدیل PDF به عکس، استخراج متن PDF، افزودن شماره‌ی صفحه، واترمارک و کم‌حجم کردن PDF تصویری."),
    ("آیا فایل‌های من آپلود می‌شوند؟", "نه؛ همه‌ی ابزارها در مرورگر خودت اجرا می‌شوند و فایل به سرور فرستاده نمی‌شود. فقط کتابخانه‌ی پردازش از همین سایت دانلود می‌شود."),
    ("چرا ابزارها رایگان‌اند و ورود نمی‌خواهند؟", "چون پردازش در مرورگر خودت انجام می‌شود و هزینه‌ی سرور ندارد، پولی نمی‌گیریم. ورود هم لازم نیست؛ اگر بخواهی ارائه‌ات را با هوش مصنوعی بسازی، با ثبت‌نام ۱ ارائه‌ی رایگان هدیه می‌گیری."),
    ("حداکثر حجم فایل چقدر است؟", "هر فایل تا ۱۵۰ مگابایت پذیرفته می‌شود، ولی چون پردازش روی دستگاه خودت است، فایل‌های بزرگ در گوشی‌های کم‌حافظه کندتر می‌شوند. برای فایل‌های سنگین از رایانه استفاده کن."),
    ("روی گوشی هم کار می‌کنند؟", "بله؛ در مرورگر گوشی (کروم و سافاری جدید) اجرا می‌شوند و دکمه‌ها برای لمس طراحی شده‌اند."),
    ("PDF رمزدار را می‌شود پردازش کرد؟", "نه؛ فایل رمزدار پشتیبانی نمی‌شود. ابتدا رمز را بردار و دوباره امتحان کن."),
    ("برای PDF اسکن‌شده و متن آن چه کنم؟", "ابزار «استخراج متن» فقط PDF دارای لایه‌ی متن را می‌خواند. فایل اسکن‌شده باید OCR شود؛ برای ساخت پاورپوینت از PDF اسکن‌شده می‌توانی از تبدیل PDF به پاورپوینت با OCR استفاده کنی."),
]


def hub_page():
    url = HUB
    title = "ابزارهای PDF آنلاین رایگان | ادغام، جدا کردن، فشرده‌سازی و تبدیل"
    desc = "ده ابزار PDF رایگان و آنلاین: ادغام PDF، جدا کردن و استخراج صفحه، چرخاندن، عکس به PDF، PDF به عکس، استخراج متن، شماره‌ی صفحه، واترمارک و کم‌حجم کردن؛ بدون آپلود فایل."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای PDF آنلاین رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای PDF", url)),
        faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای PDF آنلاین رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/pdf/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/pdf/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/pdf/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای PDF</nav>
<section class="hero"><h1><em>ابزارهای PDF آنلاین و رایگان</em></h1><p class="lead">ادغام، جدا کردن، استخراج صفحه، چرخاندن، تبدیل عکس و PDF، شماره‌ی صفحه، واترمارک و کم‌حجم کردن؛ بدون نصب، بدون آپلود و با پردازش کامل در مرورگر تو.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ رابط کاملاً فارسی</li><li>📊 آماده برای ارائه</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای PDF پاورپوینت‌ساز ده ابزار آنلاین‌اند که همه‌ی کارهای رایج PDF را در مرورگر خودت انجام می‌دهند. فایل تو به سرور فرستاده نمی‌شود؛ ورود هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چرا ابزارهای PDF ما بار سرور ندارند؟</h2><p>همه‌ی پردازش‌ها با کتابخانه‌های متن‌باز (pdf-lib و PDF.js) در مرورگر خودت انجام می‌شود. فایل از دستگاهت بیرون نمی‌رود، پس نیازی به صف و انتظار نیست، حریم خصوصی مدارکت حفظ می‌شود و ابزارها رایگان می‌مانند. سرعت کار به دستگاه خودت بستگی دارد: فایل‌های بزرگ روی رایانه سریع‌تر از گوشی‌اند.</p>
<p>بعد از آماده‌شدن فایل، <a href="/pdf-to-pptx">تبدیل PDF به پاورپوینت</a> و <a href="/">پاورپوینت‌ساز فارسی</a> با هوش مصنوعی از موضوع یا متن، فایل PPTX قابل‌ویرایش می‌سازند. برای کار با عکس‌ها <a href="/tools/image">ابزارهای عکس</a> و برای فایل‌های PPTX، DOCX و XLSX <a href="/tools/office">ابزارهای آفیس</a> را ببین. ابزارهای دیگر: <a href="/tools">همه‌ی ابزارهای رایگان</a> و <a href="/tools/persian-text-fixer">اصلاح متن فارسی</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>متن، عدد یا فایل خودت را بده.</li><li>نتیجه را دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
<section class="card"><h2>پرسش‌های متداول</h2>{faq_html(HUB_FAQ)}</section>
{CTA}
</main>
{FOOTER}
<script src="/tools/tools.js" defer></script>
<script src="/ndk.js" defer></script>
</body>
</html>
'''
    return o


def index_cards():
    """کارت‌های فشرده‌ی ۱۰ ابزار برای صفحه‌ی /tools (public/tools/index.html)."""
    return "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h3><a href="/tools/pdf/{t["slug"]}">{E(t["og"])}</a></h3><p>{E(t["short_desc"])}</p></article>' for t in TOOLS)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "js"), exist_ok=True)
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(hub_page())
    for t in TOOLS:
        with open(os.path.join(ROOT, t["slug"] + ".html"), "w", encoding="utf-8") as f:
            f.write(tool_page(t))
        js = os.path.join(ROOT, "js", t["js"] + ".js")
        if not os.path.exists(js):
            print("هشدار: فایل", js, "نیست")
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی PDF")
