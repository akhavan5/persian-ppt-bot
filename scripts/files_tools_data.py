# -*- coding: utf-8 -*-
"""داده‌ی ابزارهای فایل‌های پژوهشی. خروجی را scripts/gen-files-tools.py به HTML تبدیل می‌کند."""
from persian_tools_data import SITE, CHK, B

MODIFIED = "2026-12-27"
TOOLS = []


def tool(**k):
    TOOLS.append(k)
    return k


MSG = '<div id="msg" class="msg" role="status" aria-live="polite"></div>'
NOTE = '<p class="muted gatenote">فایل در مرورگر خودت پردازش می‌شود و آپلود نمی‌شود. فایل اصلی را نگه دار.</p>'
TAIL = f'<progress id="prog" hidden></progress>{MSG}<div id="out"></div>{NOTE}'
PDF = "application/pdf,.pdf"
DOCX = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def drop(icon, text, btn, accept, multiple=False):
    return f'<div class="drop" id="drop"><span class="ic" aria-hidden="true">{icon}</span><p><strong>{text}</strong></p><button type="button" id="pick" data-noresume>{btn}</button><input class="sr" id="file" type="file" accept="{accept}"{" multiple" if multiple else ""} tabindex="-1" aria-label="{btn}"></div>'


def sel(i, label, opts, chosen=None):
    o = "".join(f'<option value="{v}"{" selected" if v == chosen else ""}>{t}</option>' for v, t in opts)
    return f'<div><label for="{i}">{label}</label><select id="{i}">{o}</select></div>'


def run(label):
    return f'<div class="btns"><button type="button" id="run" data-run data-nogate="1">{label}</button></div>'


FNAME = '<p class="muted" id="fname"></p>'
DOCX_DROP = drop("📝", "فایل Word را اینجا رها کن یا انتخاب کن", "انتخاب فایل DOCX", DOCX)
PDF_DROP = drop("📄", "فایل PDF را اینجا رها کن یا انتخاب کن", "انتخاب فایل PDF", PDF)
LIMITS = "نکته‌ها و محدودیت‌ها"

# ------------------------------------------------------------ ۱
tool(
    slug="merge-chapters", icon="📚", short="ادغام فصل‌ها", js="merge-chapters",
    title="ادغام فصل‌های پایان‌نامه در یک PDF با نشانک فصل‌ها",
    og="ادغام فصل‌ها در یک PDF",
    desc="فایل PDF فصل‌های پایان‌نامه را یک‌جا ادغام کن؛ مرتب‌سازی خودکار، نشانک برای هر فصل و شروع فصل از صفحه‌ی فرد. رایگان.",
    h1="ادغام فصل‌های پایان‌نامه در یک PDF",
    lead="فصل‌ها را یکی کن و برای هرکدام نشانک بساز.",
    quick="فایل PDF فصل‌ها را انتخاب کن؛ ترتیب از روی نام فایل پیشنهاد می‌شود. عنوان نشانک‌ها را ویرایش کن و ادغام را بزن.",
    short_desc="مرتب‌سازی فصل‌ها، نشانک و شروع از صفحه‌ی فرد.",
    audience="مناسب: نسخه‌ی نهایی پایان‌نامه و رساله",
    maker=f'''{drop("📚", "فایل‌های PDF فصل‌ها را اینجا رها کن یا انتخاب کن", "انتخاب فایل‌های PDF", PDF, True)}
<div id="opts" hidden><ul class="flist" id="list"></ul>
<div class="inline">{CHK("marks", "نشانک (Bookmark) برای هر فایل", True)}{CHK("odd", "هر فصل از صفحه‌ی فرد (چاپ دورو)")}</div>
<label for="name">نام فایل خروجی</label><input id="name" autocomplete="off" dir="auto" placeholder="thesis"></div>
{run("🔗 ادغام فصل‌ها")}{TAIL}''',
    steps=["فایل‌های فصل‌ها را انتخاب کن.", "ترتیب و عنوان نشانک‌ها را بررسی کن.", "ادغام کن و PDF را دانلود کن."],
    sections=[(LIMITS, "<ul><li>Word را اول به PDF تبدیل کن.</li><li>لینک‌های داخلی بین فصل‌ها و نشانک‌های داخل هر فایل منتقل نمی‌شوند.</li><li>برای شماره‌گذاری از <a href=\"/tools/thesis/thesis-page-numbering\">شماره‌گذاری صفحات پایان‌نامه</a> استفاده کن.</li></ul>")],
    faq=[("ترتیب فصل‌ها را از کجا می‌فهمد؟", "از عدد یا «فصل اول، دوم…» در نام فایل؛ همیشه خودت هم می‌توانی جابه‌جا کنی."), ("حجم زیاد شد چه کنم؟", "از ابزار کم‌حجم کردن برای سامانه استفاده کن.")],
    feats=["مرتب‌سازی خودکار", "نشانک فارسی", "صفحه‌ی فرد"],
    howto="ادغام فصل‌ها", related=["compress-for-upload", "anonymize-for-review", "docx-rtl-fixer"],
)
# ------------------------------------------------------------ ۲
tool(
    slug="compress-for-upload", icon="🗜️", short="کم‌حجم برای سامانه", js="compress-for-upload",
    title="کم‌حجم کردن PDF برای بارگذاری در سامانه با سقف دلخواه",
    og="کم‌حجم کردن PDF برای سامانه",
    desc="سقف حجم سامانه را انتخاب کن تا PDF تا حد ممکن با حفظ متن کم‌حجم شود؛ فشرده‌سازی عکس‌ها در مرورگر، رایگان و بدون آپلود.",
    h1="کم‌حجم کردن PDF برای بارگذاری در سامانه",
    lead="سقف را بگو؛ ابزار از کم‌ضررترین روش شروع می‌کند.",
    quick="فایل را انتخاب کن و سقف حجم را تعیین کن. اول بدون افت، بعد با فشرده‌سازی عکس‌ها تلاش می‌شود و متن قابل‌انتخاب می‌ماند.",
    short_desc="تا رسیدن به سقف حجم، با حفظ متن در حد امکان.",
    audience="مناسب: سامانه‌ی دانشگاه، ایرانداک و مجله",
    maker=f'''{PDF_DROP}{FNAME}
<div id="opts" hidden><div class="opts">{sel("target", "سقف حجم", [("2", "۲ مگابایت"), ("5", "۵ مگابایت"), ("10", "۱۰ مگابایت"), ("20", "۲۰ مگابایت"), ("50", "۵۰ مگابایت"), ("custom", "دلخواه")], "10")}<div id="custombox" hidden><label for="custom">سقف دلخواه (مگابایت)</label><input id="custom" inputmode="decimal" autocomplete="off"></div></div>
<div class="inline">{CHK("raster", "اگر لازم شد صفحه‌ها عکس شوند (متن دیگر قابل‌انتخاب نیست)")}</div></div>
{run("🗜️ کم‌حجم کن")}{TAIL}''',
    steps=["فایل PDF را انتخاب کن.", "سقف حجم سامانه را تعیین کن.", "نتیجه را دانلود و کیفیتش را بررسی کن."],
    sections=[(LIMITS, "<ul><li>حجمِ فایلی که بیشترش متن و فونت است کم‌کردنی نیست.</li><li>عکس‌های CMYK یا غیر JPEG در مرحله‌ی دوم دست نمی‌خورند.</li><li>سقف و قالب مجاز را از راهنمای سامانه بخوان.</li></ul>")],
    faq=[("کیفیت متن کم می‌شود؟", "تا وقتی گزینه‌ی عکس‌کردن صفحه‌ها خاموش است، نه."), ("به سقف نرسید؟", "گزینه‌ی عکس‌کردن را روشن کن یا فایل را تقسیم کن.")],
    feats=["سقف حجم دلخواه", "حفظ متن", "بدون آپلود"],
    howto="کم‌حجم کردن PDF", related=["merge-chapters", "anonymize-for-review", "remove-docx-comments"],
)
# ------------------------------------------------------------ ۳
tool(
    slug="anonymize-for-review", icon="🕶️", short="ناشناس‌سازی برای داوری", js="anonymize-for-review",
    title="حذف نام نویسنده از متادیتای PDF و Word برای داوری دوسوکور",
    og="حذف نام نویسنده برای داوری دوسوکور",
    desc="متادیتای نویسنده را از PDF و DOCX پاک کن و ببین نامت هنوز کجای متن مانده است؛ برای داوری دوسوکور، رایگان و بدون آپلود.",
    h1="حذف نام نویسنده برای داوری دوسوکور",
    lead="متادیتا را پاک کن و نام‌های مانده در متن را پیدا کن.",
    quick="فایل PDF یا DOCX را انتخاب کن و نام خودت، همکاران و دانشگاه را بنویس تا در متن هم جست‌وجو شوند.",
    short_desc="پاک‌کردن متادیتا و گزارش نام‌های مانده در متن.",
    audience="مناسب: ارسال مقاله به مجله و همایش",
    maker=f'''{drop("🕶️", "فایل PDF یا Word را اینجا رها کن یا انتخاب کن", "انتخاب فایل", PDF + "," + DOCX)}{FNAME}
<div id="opts" hidden><label for="names">نام‌هایی که نباید در متن باشند (هر خط یکی؛ اختیاری)</label><textarea id="names" dir="auto" style="min-height:90px" placeholder="نام و نام خانوادگی&#10;نام دانشگاه&#10;ایمیل"></textarea></div>
{run("🕶️ پاک‌سازی و بررسی")}{TAIL}''',
    steps=["فایل را انتخاب کن.", "نام‌های خود و همکاران را بنویس.", "فایل پاک‌شده و گزارش را بررسی کن."],
    sections=[(LIMITS, "<ul><li>نام داخل متن خودکار حذف نمی‌شود؛ فقط گزارش می‌شود تا در فایل اصلی اصلاح کنی.</li><li>نام داخل عکس‌ها (و متادیتای داخل عکس)، امضا، تشکر و قدردانی و خودارجاعی‌ها را خودت بررسی کن.</li><li>جست‌وجوی متن فارسی در PDF همیشه کامل نیست؛ برای اطمینان بیشتر نسخه‌ی Word را بررسی کن.</li></ul>")],
    faq=[("چه چیزهایی پاک می‌شود؟", "نویسنده، ویرایشگر، عنوان و کلیدواژه‌ی فایل، متادیتای XMP و نام نویسنده‌ی کامنت‌ها و تغییرات."), ("کامنت‌ها حذف می‌شوند؟", "نه، فقط نامشان؛ برای حذف از ابزار حذف کامنت استفاده کن.")],
    feats=["PDF و DOCX", "جست‌وجوی نام در متن", "بدون آپلود"],
    howto="ناشناس‌سازی فایل", related=["remove-docx-comments", "merge-chapters", "compress-for-upload"],
)
# ------------------------------------------------------------ ۴
tool(
    slug="docx-rtl-fixer", icon="↩️", short="راست‌چین‌سازی Word", js="docx-rtl-fixer",
    title="راست‌چین کردن فایل Word و تبدیل اعداد به فارسی آنلاین",
    og="راست‌چین‌سازی و اصلاح ارقام DOCX",
    desc="پاراگراف‌ها و جدول‌های فارسی فایل DOCX را راست‌به‌چپ کن، اعداد را فارسی و «ي» و «ك» عربی را اصلاح کن؛ رایگان و بدون آپلود.",
    h1="راست‌چین‌سازی و اصلاح ارقام فایل Word",
    lead="فایل DOCX به‌هم‌ریخته را یک‌جا فارسی و راست‌به‌چپ کن.",
    quick="فایل DOCX را انتخاب کن و اصلاح‌ها را علامت بزن. پاراگراف‌های انگلیسی و قالب‌بندی متن دست نمی‌خورند.",
    short_desc="راست‌به‌چپ، ارقام فارسی و اصلاح «ی» و «ک».",
    audience="مناسب: فایل‌های تایپ‌شده با تنظیمات انگلیسی",
    maker=f'''{DOCX_DROP}{FNAME}
<div id="opts" hidden><div class="inline">{CHK("rtl", "پاراگراف‌های فارسی راست‌به‌چپ", True)}{CHK("tables", "جدول‌ها راست‌به‌چپ", True)}{CHK("digits", "ارقام فارسی", True)}{CHK("letters", "اصلاح «ی» و «ک»", True)}</div>
<div class="opts">{sel("font", "فونت متن فارسی", [("", "بدون تغییر"), ("B Nazanin", "B Nazanin"), ("B Lotus", "B Lotus"), ("Vazirmatn", "Vazirmatn")])}</div></div>
{run("↩️ اصلاح فایل")}{TAIL}''',
    steps=["فایل DOCX را انتخاب کن.", "اصلاح‌های لازم را علامت بزن.", "فایل تازه را دانلود و در Word بررسی کن."],
    sections=[(LIMITS, "<ul><li>فهرست خودکار و شماره‌ی صفحه فیلدند؛ پس از باز کردن، آن‌ها را به‌روز کن (F9).</li><li>شماره‌ی خودکار فهرست‌ها متن نیست و تغییر نمی‌کند.</li><li>فونت باید روی رایانه‌ی خواننده نصب باشد.</li></ul>")],
    faq=[("متن انگلیسی خراب می‌شود؟", "پاراگراف‌های انگلیسی و عددهای چسبیده به حروف لاتین دست نمی‌خورند."), ("فایل .doc قدیمی؟", "اول در Word با قالب DOCX ذخیره کن.")],
    feats=["راست‌به‌چپ واقعی", "ارقام و حروف فارسی", "حفظ قالب‌بندی"],
    howto="راست‌چین کردن فایل Word", related=["remove-docx-comments", "anonymize-for-review", "merge-chapters"],
)
# ------------------------------------------------------------ ۵
tool(
    slug="remove-docx-comments", icon="🧹", short="حذف کامنت و تغییرات", js="remove-docx-comments",
    title="حذف کامنت و تغییرات ردیابی‌شده از فایل Word آنلاین",
    og="حذف کامنت و تغییرات ردیابی‌شده",
    desc="همه‌ی کامنت‌های فایل DOCX را حذف کن و تغییرات Track Changes را یک‌جا بپذیر یا رد کن؛ رایگان، در مرورگر و بدون آپلود.",
    h1="حذف کامنت و تغییرات ردیابی‌شده",
    lead="نسخه‌ی تمیز فایل را پیش از تحویل بساز.",
    quick="فایل DOCX را انتخاب کن، حذف کامنت‌ها و پذیرفتن یا رد تغییرات را مشخص کن و فایل تمیز را بگیر.",
    short_desc="حذف کامنت‌ها؛ پذیرفتن یا رد همه‌ی تغییرات.",
    audience="مناسب: نسخه‌ی نهایی پس از اصلاحات استاد و داور",
    maker=f'''{DOCX_DROP}{FNAME}
<div id="opts" hidden><div class="opts">{sel("changes", "تغییرات ردیابی‌شده", [("accept", "پذیرفتن همه"), ("reject", "رد همه"), ("keep", "دست نزن")])}</div>
<div class="inline">{CHK("comments", "حذف همه‌ی کامنت‌ها", True)}</div></div>
{run("🧹 ساخت فایل تمیز")}{TAIL}''',
    steps=["فایل DOCX را انتخاب کن.", "درباره‌ی تغییرات و کامنت‌ها تصمیم بگیر.", "فایل تمیز را دانلود و مرور کن."],
    sections=[(LIMITS, "<ul><li>همه‌ی تغییرات یک‌جا پذیرفته یا رد می‌شوند؛ برای تصمیم تک‌به‌تک از Word استفاده کن.</li><li>ساختارهای پیچیده‌ی جدول را پس از پردازش مرور کن.</li></ul>")],
    faq=[("متن حذف‌شده واقعاً پاک می‌شود؟", "با «پذیرفتن همه»، بله از متن سند حذف می‌شود."), ("نام نویسنده هم پاک می‌شود؟", "برای متادیتا از ابزار ناشناس‌سازی استفاده کن.")],
    feats=["حذف همه‌ی کامنت‌ها", "پذیرفتن یا رد", "بدون آپلود"],
    howto="تمیز کردن فایل Word", related=["anonymize-for-review", "docx-rtl-fixer", "merge-chapters"],
)
