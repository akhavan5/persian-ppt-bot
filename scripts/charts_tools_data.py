# -*- coding: utf-8 -*-
"""داده‌ی ابزارهای نمودار و جدول پژوهشی. خروجی را scripts/gen-charts-tools.py به HTML تبدیل می‌کند."""
from persian_tools_data import SITE, CHK, B

MODIFIED = "2026-12-27"
TOOLS = []


def tool(**k):
    TOOLS.append(k)
    return k


MSG = '<div id="msg" class="msg" role="status" aria-live="polite"></div>'
NOTE = '<p class="muted gatenote">داده در مرورگر خودت پردازش می‌شود و جایی فرستاده نمی‌شود.</p>'
SMP = f'<div class="btns">{B("smp", "✍️ نمونه")}{B("clr", "🗑️ پاک کردن")}</div>'


def sel(i, label, opts, chosen=None):
    o = "".join(f'<option value="{v}"{" selected" if v == chosen else ""}>{t}</option>' for v, t in opts)
    return f'<div><label for="{i}">{label}</label><select id="{i}">{o}</select></div>'


def inp(i, label, ph=""):
    return f'<div><label for="{i}">{label}</label><input id="{i}" autocomplete="off" dir="auto" placeholder="{ph}"></div>'


def area(i, label, ph="", h=160):
    return f'<label for="{i}">{label}</label><textarea id="{i}" dir="auto" spellcheck="false" style="min-height:{h}px" placeholder="{ph}"></textarea>'


PASTE = "از Excel کپی کن یا CSV بچسبان"

# ------------------------------------------------------------ ۱
tool(
    slug="chart-maker", icon="📈", short="نمودارساز", js="chart-maker",
    title="نمودارساز آنلاین فارسی: میله‌ای، خطی، دایره‌ای و پراکنش",
    og="نمودارساز فارسی با خروجی PNG و SVG",
    desc="از داده‌ی Excel یا CSV نمودار میله‌ای، خطی، دایره‌ای و پراکنش با فونت فارسی بساز و PNG باکیفیت یا SVG بگیر؛ رایگان.",
    h1="نمودار از داده با فونت فارسی",
    lead="داده را بچسبان و نمودار آماده‌ی پایان‌نامه یا مقاله بگیر.",
    quick="ستون اول برچسب‌ها و ستون‌های بعدی سری‌های عددی‌اند. نوع نمودار را انتخاب کن و خروجی PNG یا SVG بگیر.",
    short_desc="چهار نوع نمودار، فونت فارسی، PNG و SVG.",
    audience="مناسب: نمودارهای فصل چهارم و مقاله",
    maker=f'''{area("src", "داده", PASTE, 140)}{SMP}
<div class="opts">{sel("type", "نوع نمودار", [("bar", "میله‌ای"), ("line", "خطی"), ("pie", "دایره‌ای"), ("scatter", "پراکنش")])}{sel("colors", "رنگ", [("color", "رنگی"), ("gray", "سیاه‌وسفید با طرح")])}{sel("font", "فونت", [("Vazirmatn", "وزیرمتن"), ("B Nazanin", "B Nazanin")])}</div>
<div class="opts">{inp("title", "عنوان (اختیاری)")}{inp("xlabel", "عنوان محور افقی")}{inp("ylabel", "عنوان محور عمودی")}</div>
<div class="inline">{CHK("values", "نمایش مقدارها", True)}{CHK("fa", "ارقام فارسی", True)}{CHK("rtl", "محور افقی راست‌به‌چپ", True)}</div>
<div class="chartbox" id="chart" aria-live="polite"></div>
<div class="btns">{B("png", "⬇ PNG", False)}{B("svg", "⬇ SVG")}</div>{MSG}{NOTE}''',
    steps=["داده را بچسبان.", "نوع نمودار، رنگ و عنوان‌ها را تنظیم کن.", "PNG یا SVG دانلود کن."],
    sections=[("نکته‌ها", "<ul><li>دایره‌ای فقط اولین سری را رسم می‌کند.</li><li>در پراکنش ستون اول x و ستون دوم y است.</li><li>SVG فونت را درون خود دارد؛ برخی ویرایشگرها فونت درونی را نمی‌خوانند، در این صورت PNG بگیر.</li></ul>")],
    faq=[("کیفیت PNG برای چاپ مناسب است؟", "عرض آن ۲۷۰۰ پیکسل است که برای عرض صفحه‌ی A4 حدود ۴۰۰ نقطه در اینچ می‌شود."), ("داده‌ی من ارسال می‌شود؟", "نه.")],
    feats=["میله‌ای، خطی، دایره‌ای، پراکنش", "فونت فارسی", "حالت سیاه‌وسفید"],
    howto="ساخت نمودار", related=["three-line-table", "bw-print-palette", "csv-to-table"],
)
# ------------------------------------------------------------ ۲
tool(
    slug="three-line-table", icon="☰", short="جدول سه‌خطی", js="three-line-table",
    title="ساخت جدول سه‌خطی آنلاین (APA) برای پایان‌نامه و مقاله",
    og="جدول آماری سه‌خطی",
    desc="داده را بچسبان و جدول سه‌خطی به سبک APA با عنوان و یادداشت بساز؛ کپی در Word، دانلود DOCX و LaTeX، رایگان.",
    h1="ساخت جدول آماری سه‌خطی",
    lead="جدول تمیز بدون خطوط عمودی، مانند مقاله‌های علمی.",
    quick="داده را بچسبان و عنوان جدول را بنویس. خط بالا، خط زیر سرستون و خط پایین خودکار گذاشته می‌شود.",
    short_desc="جدول به سبک APA با خروجی Word و LaTeX.",
    audience="مناسب: جدول‌های توصیفی و استنباطی",
    maker=f'''{area("src", "داده", PASTE, 130)}{SMP}
<div class="opts">{inp("caption", "عنوان جدول", "جدول ۴-۱. …")}{inp("note", "یادداشت زیر جدول", "*p &lt; 0.05")}{sel("decimals", "رقم اعشار", [("", "بدون تغییر"), ("0", "۰"), ("1", "۱"), ("2", "۲"), ("3", "۳")])}</div>
<div class="inline">{CHK("header", "سطر اول سرستون است", True)}{CHK("fa", "ارقام فارسی", True)}</div>
<div class="tbl3" id="view" aria-live="polite"></div>
<div class="btns">{B("cp", "📋 کپی جدول", False)}{B("docx", "⬇ Word")}{B("tex", "⬇ LaTeX")}</div>{MSG}{NOTE}''',
    steps=["داده را بچسبان.", "عنوان، یادداشت و اعشار را تنظیم کن.", "جدول را کپی یا دانلود کن."],
    sections=[("جدول سه‌خطی چیست؟", "<p>جدولی با سه خط افقی: بالای جدول، زیر سرستون و پایان جدول، و بدون خط عمودی. در بسیاری از مجله‌ها و شیوه‌نامه‌ها رایج است؛ قالب دقیق را از شیوه‌نامه‌ی دانشگاه بررسی کن.</p>")],
    faq=[("عنوان جدول بالا باشد یا پایین؟", "معمولاً عنوان جدول بالای آن نوشته می‌شود."), ("در Word ویرایش می‌شود؟", "بله؛ خروجی جدول واقعی Word است.")],
    feats=["سه خط استاندارد", "Word قابل ویرایش", "LaTeX با booktabs"],
    howto="ساخت جدول سه‌خطی", related=["csv-to-table", "chart-maker", "bw-print-palette"],
)
# ------------------------------------------------------------ ۳
tool(
    slug="csv-to-table", icon="🔁", short="CSV به جدول", js="csv-to-table",
    title="تبدیل CSV به جدول LaTeX، Word و Markdown آنلاین",
    og="تبدیل CSV به LaTeX، Word و Markdown",
    desc="فایل CSV یا داده‌ی Excel را به جدول LaTeX، فایل Word، Markdown یا HTML تبدیل کن؛ با پشتیبانی فارسی، رایگان و بدون آپلود.",
    h1="تبدیل CSV به جدول LaTeX، Word و Markdown",
    lead="یک بار داده را بده و جدول را در هر قالبی که لازم داری بگیر.",
    quick="CSV را بچسبان یا فایلش را باز کن؛ جداکننده خودکار تشخیص داده می‌شود. قالب خروجی را انتخاب کن.",
    short_desc="CSV/TSV به LaTeX، DOCX، Markdown و HTML.",
    audience="مناسب: LaTeX، گزارش و مستندات",
    maker=f'''{area("src", "داده‌ی CSV یا TSV", PASTE)}
<div class="btns"><label class="ck" for="file">فایل CSV</label><input type="file" id="file" accept=".csv,.tsv,.txt"></div>{SMP}
<div class="opts">{sel("out", "خروجی", [("latex", "LaTeX"), ("md", "Markdown"), ("html", "HTML")])}{sel("delim", "جداکننده", [("auto", "خودکار"), ("comma", "ویرگول ,"), ("tab", "تب"), ("semi", "نقطه‌ویرگول ;")])}{inp("caption", "عنوان (اختیاری)")}</div>
<div class="inline">{CHK("header", "سطر اول سرستون است", True)}{CHK("grid", "همه‌ی خطوط (LaTeX و Word)")}</div>
<div class="stat" id="stat"></div><div class="tbl3" id="view"></div>
<label for="dst">نتیجه</label><textarea id="dst" dir="auto" readonly spellcheck="false" style="min-height:180px"></textarea>
<div class="btns">{B("cp", "📋 کپی نتیجه", False)}{B("dl", "⬇ دانلود فایل")}{B("docx", "⬇ دانلود Word")}</div>{MSG}{NOTE}''',
    steps=["CSV را بچسبان یا فایل را باز کن.", "قالب خروجی و خطوط را انتخاب کن.", "نتیجه را کپی یا دانلود کن."],
    sections=[("نکته‌ها", "<ul><li>برای LaTeX فارسی از XeLaTeX و xepersian استفاده کن و متن لاتین داخل خانه‌ها را در صورت نیاز با <code>\\lr{}</code> بنویس.</li><li>فایل xlsx را اول در Excel با قالب CSV UTF-8 ذخیره کن یا خانه‌ها را کپی کن.</li></ul>")],
    faq=[("ویرگول داخل متن چه می‌شود؟", "متن داخل \" \" یک خانه حساب می‌شود."), ("پیش‌نمایش چند سطر است؟", "تا ۱۰۰ سطر؛ خروجی کامل است.")],
    feats=["LaTeX و Markdown", "Word راست‌به‌چپ", "تشخیص خودکار جداکننده"],
    howto="تبدیل CSV به جدول", related=["three-line-table", "chart-maker", "bw-print-palette"],
)
# ------------------------------------------------------------ ۴
tool(
    slug="bw-print-palette", icon="◐", short="پالت سیاه‌وسفید", js="bw-print-palette",
    title="پالت رنگ نمودار سازگار با چاپ سیاه‌وسفید + بررسی رنگ‌ها",
    og="پالت سازگار با چاپ سیاه‌وسفید",
    desc="پالت خاکستری و طرح هاشور برای نمودارهایی که سیاه‌وسفید چاپ می‌شوند بگیر و بررسی کن رنگ‌های خودت قابل تفکیک‌اند؛ رایگان.",
    h1="پالت سازگار با چاپ سیاه‌وسفید",
    lead="نموداری بساز که بعد از چاپ هم خوانا بماند.",
    quick="تعداد رنگ را انتخاب کن تا خاکستری‌هایی با فاصله‌ی روشنایی یکسان بگیری، یا رنگ‌های خودت را وارد کن تا بررسی شوند.",
    short_desc="خاکستری‌های قابل تفکیک، طرح هاشور و بررسی رنگ.",
    audience="مناسب: نمودار و شکل برای چاپ",
    maker=f'''<div class="opts">{sel("n", "تعداد رنگ", [(str(i), t) for i, t in zip(range(2, 9), "۲۳۴۵۶۷۸")], "4")}{inp("own", "یا رنگ‌های خودت (کد HEX)", "#1f77b4 #ff7f0e #2ca02c")}</div>
<div class="inline">{CHK("pattern", "همراه طرح هاشور", True)}</div>
<div class="swatches" id="view" aria-live="polite"></div><div id="warn"></div>
<div class="btns">{B("cp", "📋 کپی کدها", False)}{B("mpl", "📋 کپی برای Python")}{B("png", "⬇ PNG")}{B("svg", "⬇ SVG")}</div>{MSG}{NOTE}''',
    steps=["تعداد رنگ را انتخاب کن یا کدهای خودت را بنویس.", "روشنایی و هشدارها را بررسی کن.", "کدها را کپی یا پالت را دانلود کن."],
    sections=[("چرا طرح هم لازم است؟", "<p>با بیشتر از چهار یا پنج سری، خاکستری‌ها به هم نزدیک می‌شوند. ترکیب روشنایی با هاشور، خط‌چین و شکل نشانگر تفکیک را آسان‌تر می‌کند. معیار هشدار اینجا اختلاف کمتر از ۱۵ واحد در روشنایی L* است که یک قاعده‌ی تجربی است.</p>")],
    faq=[("رنگ‌های من کنار خاکستری نشان داده می‌شوند؟", "بله؛ زیر هر رنگ معادل خاکستری آن می‌آید."), ("در نمودارساز هم هست؟", "بله؛ رنگ را روی «سیاه‌وسفید با طرح» بگذار.")],
    feats=["خاکستری با فاصله‌ی یکسان", "طرح هاشور", "بررسی رنگ دلخواه"],
    howto="انتخاب پالت سیاه‌وسفید", related=["chart-maker", "three-line-table", "csv-to-table"],
)
