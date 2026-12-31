# -*- coding: utf-8 -*-
"""داده‌ی ابزارهای توسعه‌دهنده و امنیت. خروجی را scripts/gen-dev-tools.py به HTML تبدیل می‌کند."""
from persian_tools_data import SITE, B

MODIFIED = "2026-12-31"
TOOLS = []


def tool(**k):
    k["js"] = k["slug"]
    TOOLS.append(k)
    return k


def inp(id, label, ph="", value="", type="text", cls="", extra=""):
    c = f' class="{cls}"' if cls else ""
    return f'<div><label for="{id}">{label}</label><input id="{id}" type="{type}" dir="auto" autocomplete="off" spellcheck="false" placeholder="{ph}" value="{value}"{c}{extra}></div>'


def sel(id, label, opts):
    return f'<div><label for="{id}">{label}</label><select id="{id}">' + "".join(f'<option value="{v}">{t}</option>' for v, t in opts) + '</select></div>'


def chk(id, label, on=False):
    return f'<label class="chk"><input type="checkbox" id="{id}"{" checked" if on else ""}> {label}</label>'


def area(id, label, ph="", cls="", ro=False):
    c = f' class="{cls}"' if cls else ""
    return f'<label for="{id}">{label}</label><textarea id="{id}" dir="auto" autocomplete="off" spellcheck="false" placeholder="{ph}"{c}{" readonly" if ro else ""}></textarea>'


def file(id, label, accept=""):
    a = f' accept="{accept}"' if accept else ""
    return f'<label for="{id}">{label}</label><input id="{id}" type="file"{a}>'


def row(*a):
    return '<div class="row">' + "".join(a) + '</div>'


def checks(*a):
    return '<div class="checks">' + "".join(a) + '</div>'


def btns(*a):
    return '<div class="btns">' + "".join(a) + '</div>'


def note(id="state"):
    return f'<p id="{id}" class="note" role="status" aria-live="polite"></p>'


MSG = '<div id="msg" class="msg" role="status" aria-live="polite"></div>'

tool(
    slug="json-formatter", icon="🧩", short="JSON Formatter",
    title="JSON Formatter آنلاین فارسی | مرتب‌سازی، اعتبارسنجی و فشرده‌سازی JSON",
    og="JSON Formatter",
    desc="JSON را مرتب یا فشرده کن، محل دقیق خطا را ببین، ویرگول اضافه و توضیح‌ها را حذف کن؛ عددهای بزرگ دست‌نخورده می‌مانند.",
    h1="JSON Formatter و اعتبارسنج",
    lead="خروجی API یا فایل تنظیمات را خوانا کن و خطای آن را با شماره‌ی خط و ستون پیدا کن.",
    quick="متن JSON را بچسبان؛ اگر معتبر باشد مرتب می‌شود و اگر نه، محل خطا نشان داده می‌شود. حروف فارسیِ کدشده (\\u06XX) هم خوانا می‌شوند.",
    short_desc="مرتب‌سازی، فشرده‌سازی و پیدا کردن خطا.",
    audience="مناسب: برنامه‌نویس، تست API، ویرایش فایل تنظیمات",
    maker=area("src", "JSON ورودی", '{"name":"علی"}', "code tall") + file("file", "یا فایل", ".json,.txt")
    + row(sel("indent", "تورفتگی", [("2", "۲ فاصله"), ("4", "۴ فاصله"), ("t", "Tab"), ("0", "فشرده (یک خط)")])) + chk("sort", "کلیدها الفبایی مرتب شوند")
    + note() + btns(B("jump", "رفتن به محل خطا"), B("fix", "حذف ویرگول اضافه و توضیح‌ها"), B("smp", "نمونه"), B("clr", "پاک کردن"))
    + area("dst", "خروجی", cls="code tall", ro=True) + btns(B("cp", "📋 کپی", False), B("dl", "⬇️ دانلود")) + MSG,
    steps=["JSON را بچسبان یا فایل را انتخاب کن.", "اگر خطا داشت، با دکمه‌ی «رفتن به محل خطا» اصلاحش کن.", "خروجی را کپی یا دانلود کن."],
    sections=[("عددهای بزرگ", "<p>شناسه‌های ۱۷ رقمی و بزرگ‌تر در بسیاری از ابزارها گرد می‌شوند. این ابزار متن عددها را همان‌طور که هست نگه می‌دارد.</p>")],
    faq=[("داده‌ام فرستاده می‌شود؟", "پردازش در مرورگر است و متن برای مرتب‌سازی به سرور فرستاده نمی‌شود.")],
    related=["csv-json-xml-converter", "base64-url-encoder", "text-diff"], howto="مرتب کردن JSON", feats=["اعتبارسنجی", "محل خطا", "حفظ عددهای بزرگ"],
)

tool(
    slug="base64-url-encoder", icon="🔐", short="Base64 و URL encode",
    title="Base64 و URL encode/decode آنلاین | فارسی، فایل و JWT",
    og="Base64 و URL encode",
    desc="متن فارسی را Base64 و URL encode/decode کن، فایل را به data URI تبدیل کن و محتوای توکن JWT را با تاریخ انقضا ببین.",
    h1="Base64 و URL Encode / Decode",
    lead="کدگذاری و کدگشایی متن فارسی و فایل، بدون به‌هم‌ریختن حروف.",
    quick="Base64 رمزنگاری نیست؛ هر کسی می‌تواند آن را برگرداند. برای محرمانگی از آن استفاده نکن.",
    short_desc="Base64، URL و مشاهده‌ی JWT.",
    audience="مناسب: توسعه‌دهنده، لینک فارسی، تصویر داخل CSS",
    maker=row(sel("mode", "عملیات", [("b64e", "Base64 encode"), ("b64d", "Base64 decode"), ("urle", "URL encode (مقدار پارامتر)"), ("urlf", "URL encode (نشانی کامل)"), ("urld", "URL decode"), ("jwt", "مشاهده‌ی JWT")]))
    + area("src", "ورودی", cls="code") + checks(chk("safe", "Base64 مخصوص URL"), chk("plus", "در decode، + یعنی فاصله")) + note()
    + area("dst", "نتیجه", cls="code", ro=True) + btns(B("cp", "📋 کپی", False), B("dl", "⬇️ دانلود"), B("swap", "⇅ برعکس کن"), B("clr", "پاک کردن"))
    + '<h3>فایل به Base64</h3>' + file("file", "فایل (تا ۵ مگابایت)") + chk("datauri", "به شکل data URI", True) + MSG,
    steps=["عملیات را انتخاب کن.", "متن را بچسبان یا فایل بده.", "نتیجه را کپی یا دانلود کن."],
    sections=[("درباره‌ی JWT", "<p>محتوای توکن فقط کدگذاری شده و خوانده می‌شود. این ابزار امضا را بررسی نمی‌کند، پس درستی یا اصالت توکن را تأیید نمی‌کند. توکن واقعی و فعال را در هیچ سایتی نچسبان مگر لازم باشد.</p>")],
    faq=[("چرا حروف فارسی من به‌هم می‌ریزد؟", "بعضی ابزارها UTF-8 را رعایت نمی‌کنند؛ این‌جا رعایت می‌شود."), ("خروجی Base64 بزرگ‌تر است؟", "بله؛ حدود یک‌سوم.")],
    related=["json-formatter", "uuid-hash-generator"], howto="کدگذاری Base64 و URL", feats=["فارسی UTF-8", "فایل", "JWT"],
)

tool(
    slug="regex-tester", icon="🎯", short="آزمون regex",
    title="تست Regex آنلاین فارسی | هایلایت، گروه‌ها، جایگزینی و الگوهای ایرانی",
    og="آزمون regex",
    desc="عبارت منظم JavaScript را روی متن فارسی آزمایش کن؛ هایلایت تطبیق‌ها، گروه‌ها، جایگزینی و الگوهای آماده‌ی موبایل، کد پستی و تاریخ شمسی.",
    h1="آزمون Regex",
    lead="الگو را بنویس و همان لحظه ببین چه چیزی تطبیق می‌خورد.",
    quick="موتور، همان RegExp مرورگر (JavaScript) است. الگوی پرهزینه بعد از ۳ ثانیه متوقف می‌شود و صفحه قفل نمی‌کند.",
    short_desc="هایلایت، گروه‌ها، جایگزینی و الگوی ایرانی.",
    audience="مناسب: برنامه‌نویس، پاک‌سازی داده، اعتبارسنجی فرم",
    maker=row(sel("preset", "الگوی آماده", [("", "انتخاب کن…"), ("mobile", "موبایل ایران"), ("fa", "فقط حروف فارسی"), ("digits", "رقم فارسی و عربی"), ("email", "ایمیل"), ("date", "تاریخ شمسی"), ("postal", "کد پستی ۱۰ رقمی")]))
    + inp("pattern", "الگو (بدون / )", "\\d+", cls="code")
    + checks(chk("fg", "g همه", True), chk("fi", "i بی‌توجه به بزرگی حرف"), chk("fm", "m چندخطی"), chk("fs", "s نقطه شامل خط تازه"), chk("fu", "u یونیکد"))
    + area("src", "متن آزمایشی") + note() + '<div id="hl" class="hl" dir="auto"></div><div id="out"></div>' + btns(B("cpm", "📋 کپی تطبیق‌ها"), B("cpp", "کپی /الگو/"))
    + '<h3>جایگزینی</h3>' + chk("useRep", "جایگزینی انجام شود") + inp("rep", "عبارت جایگزین ($1 یا $<name>)", "", cls="code") + area("dst", "متن پس از جایگزینی", ro=True) + btns(B("cp", "📋 کپی", False)) + MSG,
    steps=["الگو را بنویس یا از آماده‌ها انتخاب کن.", "متن آزمایشی را وارد کن.", "تطبیق‌ها و گروه‌ها را بررسی و در صورت نیاز جایگزین کن."],
    sections=[("نکته‌های متن فارسی", "<ul><li>\\d فقط رقم لاتین است؛ برای رقم فارسی [۰-۹] را اضافه کن.</li><li>\\w و \\b حرف فارسی را نمی‌شناسند؛ با پرچم u از \\p{L} استفاده کن.</li><li>نیم‌فاصله (\\u200C) را در محدوده‌ی حروف بیاور.</li></ul>")],
    faq=[("الگوها برای PHP یا Python هم درست‌اند؟", "بیشتر نحو مشترک است، ولی تفاوت‌هایی دارند؛ در همان زبان هم آزمایش کن.")],
    related=["text-diff", "json-formatter"], howto="تست regex", feats=["هایلایت", "گروه‌ها", "جایگزینی"],
)

tool(
    slug="text-diff", icon="🆚", short="مقایسه‌ی دو متن",
    title="مقایسه‌ی دو متن فارسی (diff) آنلاین | تفاوت خط و کلمه",
    og="مقایسه‌ی دو متن",
    desc="دو نسخه‌ی متن، قرارداد یا کد را مقایسه کن؛ تفاوت خط و کلمه، نادیده گرفتن ی و ک عربی و نیم‌فاصله، خروجی diff و چاپ.",
    h1="مقایسه‌ی دو متن",
    lead="ببین بین دو نسخه چه چیزی اضافه، حذف یا عوض شده است.",
    quick="متن قدیم و جدید را بچسبان. خط حذف‌شده قرمز و خط تازه سبز است و کلمه‌های تغییرکرده جدا مشخص می‌شوند.",
    short_desc="تفاوت خط و کلمه با تنظیم مخصوص فارسی.",
    audience="مناسب: قرارداد، ویرایش مقاله و پایان‌نامه، کد و تنظیمات",
    maker=row('<div>' + area("a", "متن اول (قدیم)", cls="tall") + file("filea", "یا فایل متنی") + '</div>', '<div>' + area("b", "متن دوم (جدید)", cls="tall") + file("fileb", "یا فایل متنی") + '</div>')
    + checks(chk("fa", "ی/ک عربی و نوع ارقام یکی حساب شود", True), chk("zw", "نیم‌فاصله و فاصله یکی باشند"), chk("sp", "فاصله‌های اضافه نادیده"), chk("cs", "بزرگی حروف نادیده"), chk("only", "فقط بخش‌های تغییرکرده"))
    + note() + '<div id="out" class="diff" aria-live="polite"></div>' + btns(B("dl", "⬇️ فایل diff", False), B("print", "🖨️ چاپ / PDF"), B("swap", "⇄ جابه‌جایی"), B("clr", "پاک کردن")) + MSG,
    steps=["متن قدیم و جدید را وارد کن.", "تنظیم‌های مقایسه را انتخاب کن.", "تفاوت‌ها را ببین، چاپ یا دانلود کن."],
    sections=[("فایل Word یا PDF", "<p>این ابزار متن ساده می‌گیرد. متن Word یا PDF را کپی کن و بچسبان؛ قالب‌بندی مقایسه نمی‌شود.</p>")],
    faq=[("متن محرمانه امن است؟", "مقایسه در مرورگر انجام می‌شود و متن برای مقایسه به سرور فرستاده نمی‌شود.")],
    related=["json-formatter", "regex-tester"], howto="مقایسه‌ی دو متن", feats=["تفاوت کلمه‌ای", "تنظیم فارسی", "خروجی diff"],
)

tool(
    slug="uuid-hash-generator", icon="🆔", short="UUID و هش",
    title="مولد UUID و هش آنلاین | UUID v4 و v7، MD5، SHA-256 و HMAC فایل و متن",
    og="مولد UUID و هش",
    desc="تا ۱۰۰۰ UUID نسخه‌ی ۴ یا ۷ بساز و MD5 و SHA متن یا فایل را حساب و با مقدار اعلام‌شده مقایسه کن.",
    h1="مولد UUID و هش",
    lead="شناسه‌ی یکتا بساز و سالم بودن فایل دانلودشده را بررسی کن.",
    quick="برای بررسی فایل، آن را انتخاب کن و هش اعلام‌شده‌ی سازنده را در کادر مقایسه بچسبان. فایل آپلود نمی‌شود.",
    short_desc="UUID گروهی، هش متن و فایل، HMAC.",
    audience="مناسب: توسعه‌دهنده، مدیر سیستم، بررسی فایل دانلودی",
    maker='<h3>UUID</h3>' + row(sel("ver", "نسخه", [("4", "v4 (تصادفی)"), ("7", "v7 (مرتب بر اساس زمان)")]), inp("count", "تعداد", "", "5", "number", extra=' min="1" max="1000"'))
    + checks(chk("upper", "حروف بزرگ"), chk("nodash", "بدون خط تیره")) + area("uuids", "شناسه‌ها", cls="code", ro=True) + btns(B("gen", "🔄 ساخت دوباره", False), B("ucp", "📋 کپی"), B("udl", "⬇️ دانلود"))
    + '<h3>هش</h3>' + area("text", "متن", cls="code") + file("file", "یا فایل (تا ۳۰۰ مگابایت)") + note("finfo") + inp("secret", "کلید HMAC (اختیاری)", cls="code", type="password")
    + '<div id="hashes"></div>' + inp("expect", "هش مورد انتظار برای مقایسه", cls="code") + note("cmp") + MSG,
    steps=["برای UUID نسخه و تعداد را انتخاب کن.", "برای هش متن را بنویس یا فایل بده.", "هش را کپی یا با مقدار اعلام‌شده مقایسه کن."],
    sections=[("کدام الگوریتم؟", "<p>MD5 و SHA-1 برای امنیت مناسب نیستند و فقط برای سازگاری آمده‌اند. برای بررسی فایل SHA-256 را ترجیح بده. برای ذخیره‌ی رمز کاربران هیچ‌کدام از این هش‌های سریع مناسب نیست؛ از bcrypt یا Argon2 استفاده کن.</p>")],
    faq=[("هش را می‌شود برگرداند؟", "نه؛ ولی متن‌های کوتاه و رایج با حدس زدن پیدا می‌شوند.")],
    related=["password-generator", "base64-url-encoder"], howto="ساخت UUID و هش", feats=["UUID v4 و v7", "هش فایل", "HMAC"],
)

tool(
    slug="password-generator", icon="🔑", short="گذرواژه‌ساز و سنجش رمز",
    title="مولد گذرواژه‌ی قوی و سنجش قدرت رمز آنلاین | فارسی",
    og="مولد گذرواژه و سنجش قدرت رمز",
    desc="گذرواژه‌ی تصادفی، عبارت عبور یا PIN بساز و قدرت رمز خودت را با زمان تقریبی شکستن و دلیل ضعف بسنج.",
    h1="مولد گذرواژه و سنجش قدرت رمز",
    lead="رمز قوی بساز و بفهم رمز فعلی‌ات چرا ضعیف است.",
    quick="برای هر حساب رمز جدا بساز، آن را در مدیر گذرواژه نگه دار و ورود دومرحله‌ای را روشن کن. چیزی که می‌نویسی ذخیره یا ارسال نمی‌شود و این صفحه ابزار آمارگیری ندارد.",
    short_desc="رمز تصادفی، عبارت عبور و سنجش قدرت.",
    audience="مناسب: همه‌ی کاربران، مدیر سیستم",
    maker=inp("pw", "گذرواژه‌ی ساخته‌شده", cls="code pw", extra=" readonly") + note("gstate") + btns(B("gen", "🔄 بساز", False), B("cp", "📋 کپی"), B("tst", "سنجش همین"))
    + row(sel("mode", "نوع", [("random", "تصادفی"), ("words", "عبارت عبور (کلمه‌های انگلیسی)"), ("pin", "PIN عددی")]))
    + '<div id="o-len"><label for="len">طول: <b id="lenv">۱۶</b></label><input id="len" type="range" min="4" max="64" value="16"></div>'
    + '<div id="o-chars">' + checks(chk("lower", "a-z", True), chk("upper", "A-Z", True), chk("num", "0-9", True), chk("sym", "نمادها", True), chk("amb", "بدون نویسه‌های شبیه هم (0 O 1 l I)")) + '</div>'
    + '<div id="o-words">' + row(inp("words", "تعداد کلمه", "", "6", "number", extra=' min="3" max="12"'), sel("sep", "جداکننده", [("-", "خط تیره"), (".", "نقطه"), ("_", "زیرخط"), (" ", "فاصله")])) + '</div>'
    + '<h3>سنجش قدرت رمز</h3>' + inp("test", "رمز", cls="code", type="password") + chk("show", "نمایش رمز") + '<div id="res" aria-live="polite"></div>' + MSG,
    steps=["نوع و طول رمز را انتخاب کن.", "رمز را کپی و در مدیر گذرواژه ذخیره کن.", "رمز فعلی را هم بسنج و اگر ضعیف است عوضش کن."],
    sections=[("سنجش چطور انجام می‌شود؟", "<p>با کتابخانه‌ی متن‌باز zxcvbn (مجوز MIT) که رمزهای رایج، کلمه‌ها، تاریخ‌ها و الگوهای صفحه‌کلید را می‌شناسد؛ همراه چند بررسی فارسی مثل سال شمسی، موبایل و تایپ فارسی روی کلید انگلیسی. زمان‌ها برآورد هستند و فهرست رمزهای نشت‌شده‌ی فارسی را کامل نمی‌شناسد.</p>")],
    faq=[("رمز بلند بهتر است یا پیچیده؟", "طول مهم‌تر است؛ دست‌کم ۱۲ تا ۱۶ نویسه یا ۶ کلمه‌ی تصادفی."), ("رمز من ذخیره می‌شود؟", "نه؛ با بستن صفحه پاک می‌شود.")],
    related=["uuid-hash-generator"], howto="ساخت گذرواژه‌ی قوی", feats=["تصادفی امن", "عبارت عبور", "سنجش قدرت"],
)

tool(
    slug="persian-lorem-ipsum", icon="📝", short="لورم ایپسوم فارسی",
    title="لورم ایپسوم فارسی | متن ساختگی با تعداد دلخواه، HTML و داده‌ی آزمایشی",
    og="لورم ایپسوم فارسی",
    desc="متن ساختگی فارسی به پاراگراف، جمله، کلمه، تیتر یا تعداد دقیق نویسه بساز؛ همراه جدول داده‌ی آزمایشی به CSV، JSON و HTML.",
    h1="لورم ایپسوم فارسی",
    lead="برای طراحی و آزمایش، متن و داده‌ی ساختگی فارسی در اندازه‌ی دلخواه.",
    quick="نوع و تعداد را انتخاب کن. «تعداد دقیق نویسه» برای آزمودن کادرهایی با سقف طول مناسب است.",
    short_desc="متن و جدول ساختگی در اندازه‌ی دقیق.",
    audience="مناسب: طراح رابط، توسعه‌دهنده، صفحه‌آرا",
    maker=row(sel("type", "نوع", [("p", "پاراگراف"), ("s", "جمله"), ("w", "کلمه"), ("title", "تیتر"), ("chars", "تعداد دقیق نویسه"), ("table", "جدول داده‌ی آزمایشی")]), inp("count", "تعداد", "", "3", "number"), sel("fmt", "قالب", [("txt", "متن ساده"), ("html", "HTML"), ("json", "JSON"), ("csv", "CSV (جدول)")]))
    + note() + area("dst", "خروجی", cls="tall", ro=True) + btns(B("gen", "🔄 متن تازه", False), B("cp", "📋 کپی"), B("dl", "⬇️ دانلود")) + MSG,
    steps=["نوع، تعداد و قالب را انتخاب کن.", "متن را ببین و اگر خواستی دوباره بساز.", "کپی یا دانلود کن."],
    sections=[("درباره‌ی داده‌ی آزمایشی", "<p>نام‌ها تصادفی و ساختگی‌اند و ایمیل‌ها روی دامنه‌ی example.com هستند. عمداً کد ملی و شماره‌ی موبایل ساخته نمی‌شود تا شماره‌ی واقعی کسی تولید نشود.</p>")],
    faq=[("متن معنا دارد؟", "جمله‌ها دستوری‌اند ولی محتوای واقعی ندارند؛ منتشرشان نکن.")],
    related=["csv-json-xml-converter", "json-formatter"], howto="ساخت متن ساختگی فارسی", feats=["تعداد دقیق", "HTML و JSON", "داده‌ی جدولی"],
)

tool(
    slug="csv-json-xml-converter", icon="🔁", short="تبدیل CSV، JSON و XML",
    title="تبدیل CSV به JSON و XML و برعکس | فارسی و سازگار با اکسل",
    og="تبدیل CSV، JSON و XML",
    desc="CSV، JSON و XML را به هم تبدیل کن؛ تشخیص خودکار قالب و جداکننده، ستون‌های تودرتو، حفظ صفر ابتدایی و خروجی سازگار با اکسل فارسی.",
    h1="تبدیل CSV، JSON و XML",
    lead="داده را از اکسل به API یا برعکس ببر، بدون به‌هم‌ریختن فارسی و شماره‌ها.",
    quick="داده را بچسبان و قالب خروجی را انتخاب کن. عددهای با صفر ابتدایی مثل موبایل متن می‌مانند.",
    short_desc="تبدیل سه‌طرفه با حفظ فارسی و صفر ابتدایی.",
    audience="مناسب: توسعه‌دهنده، تحلیل داده، ورود محصول به سایت",
    maker=row(sel("from", "قالب ورودی", [("auto", "تشخیص خودکار"), ("csv", "CSV / اکسل"), ("json", "JSON"), ("xml", "XML")]), sel("to", "قالب خروجی", [("json", "JSON"), ("csv", "CSV"), ("xml", "XML")]), sel("delim", "جداکننده‌ی CSV خروجی", [(",", "ویرگول"), (";", "نقطه‌ویرگول"), ("t", "Tab")]))
    + area("src", "ورودی (می‌توانی سلول‌های اکسل را مستقیم بچسبانی)", "name,score\nعلی,20", "code tall") + file("file", "یا فایل", ".csv,.tsv,.txt,.json,.xml")
    + checks(chk("types", "عدد و true/false نوع‌دار شوند (CSV ورودی)"), chk("guard", "محافظت در برابر فرمول اکسل (CSV خروجی)", True)) + note() + btns(B("smp", "نمونه"), B("clr", "پاک کردن"))
    + area("dst", "خروجی", cls="code tall", ro=True) + btns(B("cp", "📋 کپی", False), B("dl", "⬇️ دانلود")) + MSG,
    steps=["داده یا فایل را وارد کن.", "قالب خروجی را انتخاب کن.", "نتیجه را کپی یا دانلود کن."],
    sections=[("قاعده‌های تبدیل", "<ul><li>سطر اول CSV سرستون است.</li><li>شیء تودرتو در CSV به ستون‌هایی مثل address.city تبدیل می‌شود.</li><li>ویژگی XML با @ و متن کنار فرزندان با #text نشان داده می‌شود.</li><li>فایل CSV دانلودی BOM دارد تا اکسل فارسی را درست نشان دهد.</li></ul>")],
    faq=[("فایل اکسل (xlsx) هم می‌گیرد؟", "نه؛ سلول‌ها را کپی و بچسبان یا از اکسل با قالب CSV UTF-8 ذخیره کن.")],
    related=["json-formatter", "persian-lorem-ipsum"], howto="تبدیل CSV، JSON و XML", feats=["تشخیص خودکار", "حفظ صفر ابتدایی", "BOM برای اکسل"],
    extra=[("/tools/persian/csv-to-markdown-table", "📋 CSV به جدول Markdown")],
)
