# -*- coding: utf-8 -*-
"""ساخت صفحه‌های HTML ابزارهای صدای سایت: public/tools/audio/index.html و یک صفحه برای هر ابزار.
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-audio-tools.py
محتوا و فرم هر ابزار در scripts/audio_tools_data.py است؛ منطق هر ابزار در public/tools/audio/js/<slug>.js، هسته‌ی صدا (خواندن، WAV، MP3 با /lame.min.js، برش، WSOLA) در audio-core.js و کمک‌تابع‌های مشترک در public/tools/persian/persian-core.js.
این ابزارها همه‌چیز را در مرورگر پردازش می‌کنند (بدون کتابخانه‌ی خارجی)؛ پس هر صفحه چهار اسکریپت می‌خواند: persian-core.js، audio-core.js، js/<slug>.js و tools.js.
اجزای مشترک صفحه (head، هدر، FAQ) از gen-pdf-tools.py می‌آید تا ظاهر و سئوی دسته‌ها یکدست بماند.
ابزار تازه را به TOOL_SLUGS در src/index.ts (sitemap)، public/llms.txt و public/tools/index.html هم اضافه کن."""
import importlib.util, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("genpdf", os.path.join(HERE, "gen-pdf-tools.py"))
G = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(G)  # فقط تعریف‌ها؛ بخش __main__ اجرا نمی‌شود
from audio_tools_data import TOOLS, SITE, MODIFIED

ROOT = os.path.join(HERE, "..", "public", "tools", "audio")
BY = {t["slug"]: t for t in TOOLS}
E, ORG, WEB = G.E, G.ORG, G.WEB
HUB = f"{SITE}/tools/audio"
FOOTER = G.FOOTER  # فوتر مشترک (شامل لینک ابزارهای صدا) در gen-pdf-tools.py
CTA = '''<div class="cta"><strong style="font-size:1.1rem">متن آماده است؟ پاورپوینتش را بساز</strong><p>موضوع یا متنت را بده و PPTX فارسی، راست‌به‌چپ و قابل‌ویرایش بگیر؛ ۱ ارائه‌ی رایگان با ثبت‌نام.</p><a class="btn" href="/">✨ ساخت پاورپوینت</a></div>'''
OTHER = [("/audio-slide-podcast", "🔊 اسلاید صوتی و پادکست"), ("/tools/presenter", "🎤 ابزارهای ارائه‌دهنده"), ("/tools/persian", "🔤 ابزارهای متن فارسی"), ("/tools/office", "📂 ابزارهای آفیس"), ("/tools/pdf", "📄 ابزارهای PDF"), ("/tools/image", "🖼️ ابزارهای عکس")]
GUIDES = [("/audio-slide-podcast", "اسلاید صوتی و پادکست از روی ارائه"), ("/", "ساخت پاورپوینت فارسی با هوش مصنوعی"), ("/speaker-notes", "ساخت یادداشت‌های سخنران"), ("/tools", "همه‌ی ابزارهای رایگان")]
SAFE_T = 'ضبط و ویرایش صدا؛ ساده و سریع'
SAFE = '<ul><li>فرمت\u200cهای رایج (WAV، MP3، M4A، OGG، FLAC) را می\u200cخواند و خروجی WAV یا MP3 می\u200cدهد.</li><li>MP3 با موتور LAME و کیفیت قابل\u200cانتخاب از ۶۴ تا ۳۲۰ kbps ساخته می\u200cشود.</li><li>پیش از ذخیره می\u200cتوانی نتیجه را گوش بدهی.</li><li>ضبط، برش، تغییر سرعت و چسباندن در یک مجموعه\u200cاند؛ خروجی هر ابزار را می\u200cشود در ابزار بعدی بارگذاری کرد.</li></ul>'


def head(title, desc, url, og, ld):
    h = G.head(title, desc, url, og, ld)
    return h.replace('<link rel="stylesheet" href="/tools/tools.css">', '<link rel="stylesheet" href="/tools/tools.css">\n<link rel="stylesheet" href="/tools/persian/persian.css">\n<link rel="stylesheet" href="/tools/audio/audio.css">')


def tool_page(t):
    url = f"{HUB}/{t['slug']}"
    crumb = G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای صدا", HUB), (t["og"], url))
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
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › <a href="/tools/audio">ابزارهای صدا</a> › {E(t["og"])}</nav>
<section class="hero"><h1><em>{E(t["h1"])}</em></h1><p class="lead">{E(t["lead"])}</p></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> {E(t["quick"])}</p>
<section class="card maker" aria-label="ابزار" data-tool="audio/{t["slug"]}" data-credit="0">
{t["maker"]}</section>
<section class="card"><h2>چطور استفاده کنم؟</h2><ol>{"".join(f"<li>{E(s)}</li>" for s in t["steps"])}</ol></section>
'''
    for h, body in t["sections"]:
        o += f'<section class="card"><h2>{E(h)}</h2>{body}</section>\n'
    o += f'<section class="card"><h2>{SAFE_T}</h2>{SAFE}</section>\n'
    chips = "".join(f'<a class="chip" href="/tools/audio/{s}">{BY[s]["icon"]} {E(BY[s]["short"])}</a>' for s in t["related"]) + '<a class="chip" href="/tools/audio">همه‌ی ابزارهای صدا ←</a>'
    o += f'<section class="card"><h2>ابزارهای صدا مرتبط</h2><div class="chips">{chips}</div></section>\n'
    other = "".join(f'<a class="chip" href="{u}">{n}</a>' for u, n in t.get("extra", []) + [x for x in OTHER if x[0] not in [e[0] for e in t.get("extra", [])]][:4])
    o += f'<section class="card"><h2>ابزارهای دیگر</h2><div class="chips">{other}<a class="chip" href="/tools">همه‌ی ابزارها ←</a></div></section>\n'
    o += '<section class="card"><h2>راهنماهای مرتبط</h2><ul>' + "".join(f'<li><a href="{u}">{E(n)}</a></li>' for u, n in GUIDES) + '</ul></section>\n'
    o += f'<section class="card"><h2>پرسش‌های متداول</h2>{G.faq_html(t["faq"])}</section>\n{CTA}\n</main>\n{FOOTER}\n'
    o += f'<script src="/tools/persian/persian-core.js" defer></script>\n<script src="/tools/audio/audio-core.js" defer></script>\n<script src="/tools/audio/js/{t["js"]}.js" defer></script>\n<script src="/tools/tools.js" defer></script>\n</body>\n</html>\n'
    return o


HUB_FAQ = [
    ("ابزارهای صدای این سایت چه کارهایی می‌کنند؟", "پنج کار: ضبط ویس در مرورگر، تبدیل WAV به MP3، برش صدا، تند و کند کردن صدا (بدون تغییر زیروبمی) و چسباندن چند فایل صوتی به هم."),
    ("ابزارها را چطور کنار هم استفاده کنم؟", "مسیر معمول: ضبط ویس، برش بخش‌های اضافه، تغییر سرعت در صورت نیاز، چسباندن بخش‌ها و در پایان تبدیل به MP3 برای ارسال. خروجی WAV در مراحل میانی کیفیت را کامل نگه می‌دارد."),
    ("برای استفاده ثبت‌نام لازم است؟", "نه؛ همه‌ی ابزارها رایگان‌اند و بدون ثبت‌نام و ورود کار می‌کنند. صفحه را باز کن و شروع کن."),
    ("کدام فرمت‌های صوتی پشتیبانی می‌شود؟", "WAV (PCM و float) مستقیم و بدون وابستگی به مرورگر؛ MP3، M4A، OGG، FLAC و WebM بسته به پشتیبانی مرورگر. خروجی WAV یا MP3 است."),
    ("حداکثر حجم فایل چقدر است؟", "هر فایل تا ۲۰۰ مگابایت. برای فایل‌های چندساعته، آن را به بخش‌های کوتاه‌تر تقسیم کن تا پردازش سریع بماند."),
    ("ضبط ویس روی گوشی هم کار می‌کند؟", "بله؛ در مرورگر گوشی اجرا می‌شود و فقط اجازه‌ی میکروفون می‌خواهد. هنگام ضبط، صفحه را باز و روشن نگه دار."),
]


def hub_page():
    url = HUB
    title = "ابزارهای صدای آنلاین رایگان | ضبط ویس، تبدیل WAV به MP3، برش و ادغام"
    desc = "پنج ابزار رایگان برای صدا: ضبط ویس در مرورگر، تبدیل WAV به MP3 با LAME، برش صدا، تند و کند کردن بدون تغییر زیروبمی و چسباندن چند فایل صوتی؛ رایگان و بدون نیاز به نصب."
    ldg = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": url, "url": url, "name": "ابزارهای صدای آنلاین رایگان", "description": desc, "inLanguage": "fa-IR", "dateModified": MODIFIED,
         "isPartOf": WEB, "publisher": ORG, "primaryImageOfPage": {"@type": "ImageObject", "url": f"{SITE}/og-image.png"},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(TOOLS), "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f"{HUB}/{t['slug']}", "name": t["og"], "description": t["short_desc"]} for i, t in enumerate(TOOLS)]}},
        G.crumb_ld(("پاورپوینت‌ساز فارسی", f"{SITE}/"), ("ابزارهای رایگان", f"{SITE}/tools"), ("ابزارهای صدا", url)),
        G.faq_ld(HUB_FAQ),
    ]}
    o = head(title, desc, url, "ابزارهای صدای آنلاین رایگان", ldg)
    cards = "".join(f'<article class="card"><span class="ic" aria-hidden="true">{t["icon"]}</span><h2><a href="/tools/audio/{t["slug"]}">{E(t["og"])}</a></h2><p>{E(t["short_desc"])}</p><p class="for">{E(t["audience"])}</p><p style="margin-top:12px"><a class="btn sm ghost" href="/tools/audio/{t["slug"]}">باز کردن ابزار ←</a></p></article>' for t in TOOLS)
    rows = "".join(f'<tr><td><a href="/tools/audio/{t["slug"]}">{E(t["og"])}</a></td><td>{E(t["audience"].replace("مناسب: ", ""))}</td></tr>' for t in TOOLS)
    o += f'''<nav class="crumb" aria-label="مسیر"><a href="/">پاورپوینت‌ساز</a> › <a href="/tools">ابزارهای رایگان</a> › ابزارهای صدا</nav>
<section class="hero"><h1><em>ابزارهای صدا؛ ضبط، تبدیل، برش و ادغام</em></h1><p class="lead">ویس ضبط کن، WAV را به MP3 تبدیل کن، صدا را ببُر، سرعتش را عوض کن و چند فایل را به هم بچسبان؛ همه همین‌جا در مرورگر و بدون نیاز به نصب.</p>
<ul class="badges" aria-label="ویژگی‌ها"><li>✨ رابط کاملاً فارسی</li><li>⚡ نتیجه‌ی آنی</li><li>⚡ بدون نصب</li><li>📱 مناسب گوشی</li></ul></section>
<p class="quick"><strong>پاسخ کوتاه:</strong> ابزارهای صدای پاورپوینت‌ساز پنج ابزار آنلاین‌اند که ضبط، تبدیل و ویرایش ساده‌ی صدا را همان لحظه در مرورگر خودت انجام می‌دهند؛ ورود و ثبت‌نام هم لازم نیست.</p>
<div class="grid">{cards}</div>
<section class="card" style="margin-top:18px"><h2>کدام ابزار برای چه کاری است؟</h2><div class="tablewrap"><table><thead><tr><th>ابزار</th><th>مناسب برای</th></tr></thead><tbody>{rows}</tbody></table></div></section>
<section class="card"><h2>چطور از این ابزارها بهترین نتیجه را بگیرم؟</h2><p>مسیر معمول این است: ضبط ویس، برش بخش‌های اضافه، تغییر سرعت در صورت نیاز، چسباندن بخش‌ها و در پایان تبدیل به MP3 برای ارسال. در مرحله‌های میانی خروجی WAV را نگه دار تا کیفیت کامل بماند و فقط نسخه‌ی نهایی را MP3 کن.</p>
<p>اگر صدای هر اسلاید را می‌خواهی خودکار بسازی، <a href="/audio-slide-podcast">اسلاید صوتی و پادکست</a> را ببین. برای زمان‌بندی سخنرانی، <a href="/tools/presenter/presentation-timer">زمان‌سنج ارائه</a> و <a href="/tools/speech-time-calculator">محاسبه‌ی زمان سخنرانی</a> را امتحان کن. ابزارهای دیگر: <a href="/tools/presenter">ابزارهای ارائه‌دهنده</a>، <a href="/tools/persian">ابزارهای متن فارسی</a>، <a href="/tools/office">ابزارهای آفیس</a>، <a href="/tools/pdf">ابزارهای PDF</a>، <a href="/tools/image">ابزارهای عکس</a> و <a href="/tools">همه‌ی ابزارهای رایگان</a>.</p></section>
<section class="card"><h2>چطور از ابزارها استفاده کنم؟</h2><ol class="steps"><li>ابزار را انتخاب کن؛ ورود لازم نیست.</li><li>فایل صوتی را رها کن (یا ضبط را شروع کن).</li><li>نتیجه را پخش و دانلود کن؛ همه‌چیز در مرورگر تو انجام می‌شود.</li></ol></section>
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
    print("ساخته شد:", len(TOOLS), "ابزار + صفحه‌ی دسته‌ی صدا")
