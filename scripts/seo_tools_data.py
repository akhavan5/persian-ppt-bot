# -*- coding: utf-8 -*-
"""داده‌ی ابزارهای وب‌مستر و سئو. خروجی را scripts/gen-seo-tools.py به HTML تبدیل می‌کند."""
from persian_tools_data import SITE, B

MODIFIED = "2026-12-31"
TOOLS = []


def tool(**k):
    k["js"] = k["slug"]
    TOOLS.append(k)
    return k


def inp(id, label, ph="", value="", type="text", cls="", extra=""):
    c = f' class="{cls}"' if cls else ""
    return f'<div><label for="{id}">{label}</label><input id="{id}" type="{type}" dir="auto" autocomplete="off" placeholder="{ph}" value="{value}"{c}{extra}></div>'


def sel(id, label, opts):
    return f'<div><label for="{id}">{label}</label><select id="{id}">' + "".join(f'<option value="{v}">{t}</option>' for v, t in opts) + '</select></div>'


def chk(id, label, on=False):
    return f'<label class="chk"><input type="checkbox" id="{id}"{" checked" if on else ""}> {label}</label>'


def area(id, label, ph="", cls="", ro=False):
    c = f' class="{cls}"' if cls else ""
    return f'<label for="{id}">{label}</label><textarea id="{id}" dir="auto" autocomplete="off" spellcheck="false" placeholder="{ph}"{c}{" readonly" if ro else ""}></textarea>'


def row(*a):
    return '<div class="row">' + "".join(a) + '</div>'


def btns(*a):
    return '<div class="btns">' + "".join(a) + '</div>'


def out(id):
    return f'<div id="{id}" aria-live="polite"></div>'


def notes(id="notes"):
    return f'<ul id="{id}" class="notes" aria-live="polite"></ul>'


MSG = '<div id="msg" class="msg" role="status" aria-live="polite"></div>'

tool(
    slug="serp-preview", icon="🔍", short="پیش‌نمایش نتیجه‌ی گوگل",
    title="پیش‌نمایش نتیجه‌ی گوگل فارسی | شمارنده‌ی title و meta description",
    og="پیش‌نمایش نتیجه‌ی گوگل",
    desc="عنوان و توضیحات صفحه را پیش از انتشار در قالب نتیجه‌ی گوگل ببین؛ اندازه به نویسه و پیکسل، دسکتاپ و موبایل و بررسی گروهی صفحه‌ها.",
    h1="پیش‌نمایش نتیجه‌ی گوگل و شمارنده‌ی title",
    lead="ببین عنوان و توضیحاتت کجا بریده می‌شوند، تگ‌ها را کپی کن و فهرست صفحه‌ها را یک‌جا بررسی کن.",
    quick="گوگل بر اساس پهنای پیکسلی می‌برد، نه تعداد حرف: عنوان حدود ۶۰۰ پیکسل و توضیحات دسکتاپ حدود ۹۲۰ پیکسل. این‌ها تقریبی‌اند و گوگل ممکن است متن دیگری نشان دهد.",
    short_desc="پیش‌نمایش، شمارنده‌ی پیکسلی و بررسی گروهی.",
    audience="مناسب: مدیر محتوا، فروشگاه اینترنتی، سئوکار",
    maker=inp("ttl", "عنوان صفحه (title)", "خرید زعفران قائنات | فروشگاه نمونه") + area("desc", "توضیحات (meta description)", "یک یا دو جمله درباره‌ی همین صفحه")
    + row(inp("url", "نشانی صفحه", "https://example.ir/saffron", cls="code"), inp("kw", "کلیدواژه (اختیاری)", "زعفران قائنات"), sel("dev", "دستگاه", [("d", "دسکتاپ"), ("m", "موبایل")]))
    + '<div id="serp" class="serp" aria-label="پیش‌نمایش"><div class="site" id="s-site"></div><div class="u" id="s-url"></div><div class="t" id="s-title"></div><div class="d" id="s-desc"></div></div>'
    + '<div id="st" class="stat"></div>' + notes() + area("code", "تگ‌های آماده", cls="code", ro=True) + btns(B("cp", "📋 کپی تگ‌ها", False))
    + '<h3>بررسی گروهی</h3>' + area("list", "هر خط: عنوان، سپس Tab یا | و توضیحات (دو ستون اکسل)", "عنوان صفحه | توضیحات صفحه") + out("bout") + btns(B("bcsv", "⬇️ دانلود گزارش (اکسل)")) + MSG,
    steps=["عنوان، توضیحات و نشانی را بنویس.", "پیش‌نمایش و هشدارها را ببین و متن را اصلاح کن.", "تگ‌ها را کپی کن یا فهرست صفحه‌ها را گروهی بررسی کن."],
    sections=[("برای عنوان بهتر", "<ul><li>هر صفحه عنوان یکتا داشته باشد.</li><li>موضوع اصلی را اول بیاور و نام سایت را آخر.</li><li>توضیحات را برای انسان بنویس: چه چیزی در صفحه هست و چرا باید باز شود.</li></ul>")],
    faq=[("چرا گوگل عنوان من را عوض کرده؟", "گوگل گاهی عنوان و توضیحات را از متن صفحه می‌سازد؛ هیچ ابزاری نمی‌تواند نمایش آن را تضمین کند."), ("توضیحات روی رتبه اثر دارد؟", "عامل مستقیم رتبه نیست، ولی روی تصمیم کاربر برای کلیک اثر دارد.")],
    related=["meta-og-generator", "keyword-density", "slug-converter"], howto="پیش‌نمایش نتیجه‌ی گوگل", feats=["شمارش پیکسلی", "دسکتاپ و موبایل", "بررسی گروهی"],
)

tool(
    slug="robots-sitemap-generator", icon="🤖", short="robots.txt و sitemap",
    title="مولد robots.txt و sitemap.xml | با تست مسیر و کنترل ربات‌های هوش مصنوعی",
    og="مولد robots.txt و sitemap",
    desc="فایل robots.txt با قالب وردپرس و فروشگاه بساز، مسیرها را تست کن، ربات‌های هوش مصنوعی را مدیریت کن و از فهرست نشانی‌ها sitemap.xml بگیر.",
    h1="مولد robots.txt و sitemap",
    lead="دو فایل لازم هر سایت را بساز و پیش از آپلود مطمئن شو صفحه‌ی مهمی بسته نشده است.",
    quick="هر دو فایل را در ریشه‌ی سایت بگذار (example.ir/robots.txt و example.ir/sitemap.xml) و نشانی sitemap را در Search Console ثبت کن.",
    short_desc="robots.txt با تست مسیر و sitemap از فهرست نشانی‌ها.",
    audience="مناسب: مدیر سایت، توسعه‌دهنده، راه‌اندازی سایت تازه",
    maker='<h3>robots.txt</h3>' + row(sel("preset", "قالب آماده", [("basic", "همه‌چیز باز"), ("wp", "وردپرس"), ("shop", "فروشگاه اینترنتی"), ("block", "سایت آزمایشی (همه بسته)")]), inp("smurl", "نشانی sitemap", "https://example.ir/sitemap.xml", cls="code"))
    + row('<div>' + area("dis", "مسیرهای بسته (هر خط یکی)", "/admin/", "code") + '</div>', '<div>' + area("alw", "استثناهای باز", "/admin/public/", "code") + '</div>')
    + chk("train", "بستن ربات‌های جمع‌آوری برای آموزش هوش مصنوعی") + chk("aisearch", "بستن ربات‌های جست‌وجوی هوش مصنوعی (سایتت در پاسخ آن‌ها کمتر دیده می‌شود)")
    + area("robots", "فایل robots.txt (قابل ویرایش)", cls="code") + notes("rnotes") + btns(B("rdl", "⬇️ دانلود robots.txt", False), B("rcp", "📋 کپی"))
    + row(inp("tpath", "تست: یک مسیر یا نشانی", "/cart/", cls="code"), sel("bot", "خزنده", [(x, x) for x in ["Googlebot", "Bingbot", "GPTBot", "ClaudeBot", "OAI-SearchBot", "PerplexityBot"]])) + out("tres")
    + '<h3>sitemap.xml</h3>' + area("urls", "نشانی صفحه‌ها، هر خط یکی (اختیاری بعد از آن: تاریخ تغییر 2026-12-31)", "https://example.ir/\nhttps://example.ir/about", "code")
    + row(inp("lastmod", "تاریخ تغییر برای همه (اختیاری)", "", type="date"), '<div><label for="file">یا فایل (txt، csv یا sitemap قبلی)</label><input id="file" type="file" accept=".txt,.csv,.xml"></div>')
    + notes("snotes") + area("xml", "خروجی", cls="code", ro=True) + btns(B("sdl", "⬇️ دانلود sitemap", False), B("scp", "📋 کپی")) + MSG,
    steps=["قالب robots.txt را انتخاب و مسیرها را تنظیم کن.", "مسیرهای مهم سایت را در بخش تست امتحان کن.", "نشانی صفحه‌ها را بچسبان و sitemap.xml را دانلود کن."],
    sections=[("درباره‌ی ربات‌های هوش مصنوعی", "<p>فهرست خزنده‌ها تغییر می‌کند. رعایت robots.txt داوطلبانه است و بعضی دریافت‌هایی که به درخواست مستقیم کاربر انجام می‌شوند ممکن است آن را نادیده بگیرند. Google-Extended و Applebot-Extended فقط اجازه‌ی استفاده در هوش مصنوعی را کنترل می‌کنند و رتبه‌ی جست‌وجو را تغییر نمی‌دهند.</p>"),
              ("نشانی‌ها را از کجا بیاورم؟", "<p>این ابزار سایت تو را نمی‌خزد. فهرست صفحه‌ها را از پایگاه داده، خروجی اکسل، پنل سایت یا sitemap قبلی بیاور.</p>")],
    faq=[("با robots.txt صفحه از گوگل حذف می‌شود؟", "نه؛ فقط خزیدن را محدود می‌کند. برای حذف از noindex استفاده کن و آن صفحه را در robots.txt نبند."), ("نشانی فارسی در sitemap مشکلی ندارد؟", "نه؛ ابزار آن را به شکل کدشده‌ی استاندارد می‌نویسد.")],
    related=["meta-og-generator", "slug-converter", "serp-preview"], howto="ساخت robots.txt و sitemap", feats=["تست مسیر", "ربات‌های هوش مصنوعی", "sitemap از فهرست"],
)

tool(
    slug="meta-og-generator", icon="🏷️", short="مولد meta و Open Graph",
    title="مولد meta tag و Open Graph فارسی | با پیش‌نمایش و ساخت og:image",
    og="مولد meta و Open Graph",
    desc="تگ‌های title، description، canonical، Open Graph و Twitter را بساز، پیش‌نمایش لینک را ببین و تصویر ۱۲۰۰×۶۳۰ فارسی تولید کن.",
    h1="مولد meta و Open Graph",
    lead="کاری کن لینک سایتت در تلگرام و شبکه‌های اجتماعی با عنوان و تصویر درست دیده شود.",
    quick="فرم را پر کن، کد را داخل head صفحه بگذار. اگر تصویر نداری همین‌جا بساز، روی سایت آپلود کن و نشانی‌اش را وارد کن.",
    short_desc="تگ‌های آماده‌ی head، پیش‌نمایش لینک و تصویر اشتراک.",
    audience="مناسب: صاحب سایت، وبلاگ‌نویس، توسعه‌دهنده",
    maker=inp("ttl", "عنوان") + area("desc", "توضیحات") + row(inp("url", "نشانی صفحه", "https://example.ir/page", cls="code"), inp("img", "نشانی تصویر اشتراک", "https://example.ir/og.png", cls="code"))
    + row(inp("site", "نام سایت", "فروشگاه نمونه"), sel("type", "نوع صفحه", [("website", "صفحه‌ی سایت"), ("article", "مقاله"), ("product", "محصول")])) + chk("noindex", "این صفحه در نتایج جست‌وجو نیاید (noindex)")
    + notes() + area("code", "کد داخل head", cls="code", ro=True) + btns(B("cp", "📋 کپی کد", False))
    + '<h3>پیش‌نمایش لینک</h3><div class="card-pv"><img id="pv-img" alt="" hidden><div><small id="pv-site"></small><b id="pv-title"></b><span id="pv-desc"></span></div></div>'
    + '<h3>ساخت تصویر اشتراک ۱۲۰۰×۶۳۰</h3>' + row(inp("ogt", "متن روی تصویر (خالی = عنوان)"), inp("ogs", "خط پایین (خالی = نام سایت)")) + row(inp("bg", "رنگ زمینه", "", "#14213d", "color"), inp("fg", "رنگ متن", "", "#ffffff", "color"))
    + '<canvas id="og" class="og" width="1200" height="630" aria-label="تصویر اشتراک"></canvas>' + btns(B("png", "⬇️ دانلود PNG", False), B("use", "نمایش در پیش‌نمایش"))
    + '<label for="imgfile">یا تصویر آماده‌ات را بررسی کن</label><input id="imgfile" type="file" accept="image/*">' + out("imgres") + MSG,
    steps=["عنوان، توضیحات و نشانی‌ها را وارد کن.", "تصویر اشتراک بساز یا تصویر خودت را بررسی کن.", "کد را داخل head صفحه بگذار."],
    sections=[("بعد از انتشار", "<p>تلگرام و شبکه‌های اجتماعی پیش‌نمایش قبلی را نگه می‌دارند. اگر تغییرات دیده نشد، نشانی تصویر را عوض کن یا از ابزار تازه‌سازی همان سرویس استفاده کن (در تلگرام ربات @WebpageBot).</p>")],
    faq=[("برای وردپرس لازم است؟", "اگر افزونه‌ی سئو داری همین تگ‌ها را می‌سازد؛ تگ تکراری اضافه نکن و فقط از ساخت تصویر استفاده کن."), ("تصویر من آپلود می‌شود؟", "نه؛ ساخت و بررسی تصویر در مرورگر است.")],
    related=["serp-preview", "faq-schema-generator", "robots-sitemap-generator"], howto="ساخت meta و Open Graph", feats=["Open Graph", "پیش‌نمایش لینک", "ساخت og:image"],
)

tool(
    slug="faq-schema-generator", icon="❓", short="مولد FAQ schema",
    title="مولد FAQ Schema فارسی (JSON-LD) و آکاردئون HTML پرسش‌های متداول",
    og="مولد FAQ schema",
    desc="پرسش و پاسخ‌ها را بچسبان و کد JSON-LD نوع FAQPage و بخش HTML بازشو بگیر؛ همراه وضعیت فعلی پشتیبانی گوگل.",
    h1="مولد FAQ schema و پرسش‌های متداول",
    lead="متن پرسش و پاسخ را بچسبان؛ هم کد ساختاریافته و هم بخش آماده‌ی صفحه را بگیر.",
    quick="توجه: گوگل از ۷ مه ۲۰۲۶ نتایج غنی FAQ را نشان نمی‌دهد. این کد بازشوی زیر نتیجه‌ی گوگل نمی‌سازد؛ ارزش اصلی، خود بخش پرسش‌های متداول در صفحه است.",
    short_desc="JSON-LD و آکاردئون HTML از متن پرسش و پاسخ.",
    audience="مناسب: صفحه‌ی محصول و خدمات، پشتیبانی سایت",
    maker=area("src", "هر پرسش در یک خط (با «؟» یا «س:»)، پاسخ در خط‌های بعد", "هزینه‌ی ارسال چقدر است؟\nبرای سفارش‌های بالای…") + btns(B("smp", "نمونه")) + notes()
    + area("html", "بخش HTML صفحه", cls="code", ro=True) + btns(B("hcp", "📋 کپی HTML", False)) + area("json", "کد JSON-LD", cls="code", ro=True) + btns(B("jcp", "📋 کپی JSON-LD"))
    + '<h3>پیش‌نمایش</h3>' + out("pv") + MSG,
    steps=["پرسش‌ها و پاسخ‌ها را بچسبان.", "پیش‌نمایش و هشدارها را بررسی کن.", "HTML را در صفحه و در صورت نیاز JSON-LD را در head بگذار."],
    sections=[("آیا هنوز FAQ schema لازم است؟", '<p>برای نمایش ویژه در گوگل خیر. <a href="https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957" rel="nofollow noopener" target="_blank">گزارش توقف پشتیبانی</a> می‌گوید می‌توان داده را نگه داشت و موتورهای دیگر ممکن است آن را بخوانند. متن داده‌ی ساختاریافته باید همان متنی باشد که کاربر در صفحه می‌بیند.</p>')],
    faq=[("اگر کد قبلی را دارم حذف کنم؟", "لازم نیست؛ داشتنش خطا نیست، فقط نتیجه‌ی غنی در گوگل نمی‌سازد.")],
    related=["meta-og-generator", "serp-preview"], howto="ساخت FAQ schema", feats=["JSON-LD", "آکاردئون HTML", "پیش‌نمایش"],
)

tool(
    slug="slug-converter", icon="🔗", short="تبدیل متن به slug",
    title="تبدیل متن فارسی به slug انگلیسی | تکی و گروهی برای URL",
    og="تبدیل متن به slug انگلیسی",
    desc="از عنوان فارسی نشانی تمیز بساز: ترجمه‌ی کلمه‌های رایج، آوانویسی (فینگلیش) یا slug فارسی؛ حذف کلمه‌های ربط و خروجی گروهی.",
    h1="تبدیل متن فارسی به slug",
    lead="عنوان را بنویس تا نشانی کوتاه و خوانا برای صفحه بگیری؛ برای صدها محصول هم گروهی.",
    quick="فارسی مصوت کوتاه نمی‌نویسد، پس آوانویسی خودکار کامل نیست. کلمه‌های رایج ترجمه می‌شوند و بقیه علامت می‌خورند تا خودت اصلاح کنی.",
    short_desc="slug انگلیسی، فینگلیش یا فارسی؛ تکی و گروهی.",
    audience="مناسب: محصولات فروشگاه، مقاله‌های وبلاگ، مهاجرت سایت",
    maker=inp("ttl", "عنوان فارسی", "راهنمای خرید لپ‌تاپ دانشجویی") + row(sel("mode", "روش", [("en", "انگلیسی (ترجمه‌ی کلمه‌های رایج)"), ("tr", "فینگلیش (آوانویسی)"), ("fa", "فارسی")]), inp("max", "حداکثر طول", "", "60"), inp("base", "نشانی پایه (اختیاری)", "https://example.ir/blog", cls="code"))
    + chk("stop", "حذف کلمه‌های ربط (و، در، به، از…)", True) + inp("res", "نتیجه (قابل ویرایش)", cls="code") + btns(B("cp", "📋 کپی", False)) + notes()
    + '<h3>تبدیل گروهی</h3>' + area("list", "هر خط یک عنوان", "") + out("bout") + btns(B("bcsv", "⬇️ دانلود (اکسل)")) + MSG,
    steps=["عنوان را بنویس و روش را انتخاب کن.", "کلمه‌های علامت‌خورده را در نتیجه اصلاح کن.", "slug را کپی کن یا فهرست را گروهی تبدیل کن."],
    sections=[("پیش از تغییر نشانی", "<p>اگر صفحه منتشر شده، نشانی آن را بی‌دلیل عوض نکن. اگر عوض کردی، از نشانی قدیم به جدید تغییر مسیر ۳۰۱ بگذار.</p>"), ("توجه درباره‌ی ترجمه", "<p>ترجمه کلمه‌به‌کلمه است و ترتیب انگلیسی را رعایت نمی‌کند؛ برای صفحه‌های مهم نتیجه را خودت مرتب کن.</p>")],
    faq=[("slug فارسی بد است؟", "نه؛ گوگل آن را می‌خواند، ولی هنگام کپی به شکل کدشده و بلند دیده می‌شود.")],
    related=["serp-preview", "robots-sitemap-generator"], howto="ساخت slug", feats=["ترجمه و فینگلیش", "گروهی", "slug فارسی"],
)

tool(
    slug="keyword-density", icon="📊", short="چگالی کلمه‌ی کلیدی",
    title="چگالی کلمه‌ی کلیدی فارسی | بررسی متن یا HTML صفحه",
    og="چگالی کلمه‌ی کلیدی",
    desc="عبارت‌های پرتکرار یک تا سه‌کلمه‌ای متن فارسی را ببین و حضور کلیدواژه در title، H1، تیترها و پاراگراف اول را بررسی کن.",
    h1="چگالی کلمه‌ی کلیدی",
    lead="متن یا HTML صفحه را بچسبان تا تکرار عبارت‌ها و جای خالی کلیدواژه را ببینی.",
    quick="عدد ایده‌آل ثابتی برای چگالی وجود ندارد. از این ابزار برای پیدا کردن تکرار زیاد و جا افتادن موضوع استفاده کن.",
    short_desc="عبارت‌های پرتکرار و بررسی جای کلیدواژه.",
    audience="مناسب: نویسنده‌ی محتوا، ویراستار، سئوکار",
    maker=area("src", "متن، یا کد HTML صفحه (Ctrl+U در مرورگر)") + row(inp("kw", "کلیدواژه‌ی هدف (اختیاری)", "پایان‌نامه"), sel("gram", "طول عبارت", [("1", "یک‌کلمه‌ای"), ("2", "دوکلمه‌ای"), ("3", "سه‌کلمه‌ای")]))
    + chk("stop", "حذف کلمه‌های ربط", True) + '<div id="st" class="stat"></div>' + notes() + out("out") + btns(B("csv", "⬇️ دانلود جدول (اکسل)", False), B("clr", "پاک کردن")) + MSG,
    steps=["متن یا HTML صفحه را بچسبان.", "کلیدواژه‌ی هدف را بنویس.", "تکرارها و هشدارها را ببین و متن را اصلاح کن."],
    sections=[("چگالی چطور حساب می‌شود؟", "<p>تعداد تکرار × تعداد کلمه‌ی عبارت ÷ کل کلمه‌ها × ۱۰۰. ی و ک عربی یکسان می‌شوند؛ «می‌شود» با نیم‌فاصله و «می شود» با فاصله در جدول دو شکل متفاوت‌اند؛ در بررسی کلیدواژه‌ی هدف یکی حساب می‌شوند.</p>")],
    faq=[("می‌شود نشانی صفحه داد؟", "نه؛ مرورگر اجازه‌ی خواندن سایت دیگر را نمی‌دهد. کد صفحه را بچسبان.")],
    related=["serp-preview", "meta-og-generator"], howto="بررسی چگالی کلمه‌ی کلیدی", feats=["۱ تا ۳ کلمه‌ای", "متن و HTML", "خروجی اکسل"],
)
