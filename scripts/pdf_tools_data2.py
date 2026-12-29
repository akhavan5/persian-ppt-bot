# -*- coding: utf-8 -*-
"""ادامه‌ی داده‌ی ابزارهای PDF (ابزار ۶ تا ۱۰)."""
from pdf_tools_data import tool, DROP, PDF_DROP, FOOT, CANCEL, FNAME

# ---------------------------------------------------------------- ۶. PDF به عکس
tool(
    slug="pdf-to-image", icon="📷", short="تبدیل PDF به عکس", js="pdf-to-image",
    title="تبدیل PDF به عکس آنلاین رایگان | PDF به JPG و PNG",
    og="تبدیل PDF به عکس",
    desc="صفحه‌های PDF را به عکس JPG یا PNG تبدیل کن؛ وضوح و بازه‌ی صفحه را خودت انتخاب کن. آنلاین، رایگان، بدون آپلود و بدون محدودیت شمار فایل.",
    h1="تبدیل PDF به عکس (JPG و PNG)",
    lead="هر صفحه‌ی PDF را به یک عکس با وضوح دلخواه تبدیل کن؛ مناسب اسلاید، پوستر و اشتراک در شبکه‌های اجتماعی.",
    quick="برای تبدیل PDF به عکس، فایل را انتخاب کن، قالب (JPG یا PNG) و وضوح را بگذار و «تبدیل» را بزن. یک صفحه یک عکس می‌دهد و چند صفحه در یک ZIP می‌آید.",
    short_desc="صفحه‌های PDF را به JPG یا PNG با وضوح دلخواه تبدیل کن.",
    audience="مناسب: گذاشتن صفحه‌های PDF در اسلاید، وب‌سایت یا پیام‌رسان",
    maker=f'''{PDF_DROP()}{FNAME}
<div id="opts" hidden>
<div class="opts"><div><label for="fmt">قالب عکس</label><select id="fmt"><option value="jpg">JPG (حجم کم)</option><option value="png">PNG (لبه‌ی تیزتر)</option></select></div>
<div><label for="scale">وضوح</label><select id="scale"><option value="1">استاندارد کم (~۷۲ DPI)</option><option value="2" selected>خوب (~۱۴۴ DPI)</option><option value="3">بالا (~۲۱۶ DPI)</option><option value="4">خیلی بالا (~۲۸۸ DPI)</option></select></div>
<div><label for="ranges">صفحه‌ها (خالی = همه)</label><input id="ranges" dir="ltr" placeholder="1-3, 7" autocomplete="off"></div>
<div><label for="maxkb">حداکثر حجم هر عکس (کیلوبایت، اختیاری)</label><input id="maxkb" inputmode="numeric" placeholder="مثلاً 200" autocomplete="off"></div></div>
<label class="chk"><input type="checkbox" id="long"> <span>همه‌ی صفحه‌ها در یک عکس بلند (برای پیام‌رسان؛ تا ۴۰ صفحه)</span></label></div>
<div class="btns"><button id="run" data-run disabled>📷 تبدیل به عکس</button>{CANCEL}</div>
{FOOT}''',
    steps=["فایل PDF را انتخاب کن.", "قالب (JPG یا PNG)، وضوح و در صورت نیاز بازه‌ی صفحه‌ها را بگذار.", "«تبدیل به عکس» را بزن؛ یک عکس مستقیم دانلود می‌شود و چند عکس در ZIP می‌آید."],
    sections=[
        ("JPG بهتر است یا PNG؟", """<div class="tablewrap"><table><thead><tr><th>قالب</th><th>حجم</th><th>مناسب</th></tr></thead><tbody><tr><td>JPG</td><td>کم</td><td>صفحه‌های دارای عکس، اشتراک و ارسال</td></tr><tr><td>PNG</td><td>بیشتر</td><td>متن و نمودار با لبه‌های تیز، اسلاید</td></tr></tbody></table></div><p class="muted">وضوح ۱۴۴ DPI برای نمایش روی صفحه کافی است؛ برای چاپ ۲۱۶ یا ۲۸۸ را بگذار.</p>"""),
        ("نکته‌ها و محدودیت‌ها", """<ul><li>در هر بار حداکثر ۳۰۰ صفحه تبدیل می‌شود.</li><li>اگر سقف حجم بنویسی خروجی JPG است و کیفیت، و در صورت لزوم ابعاد، کم می‌شود.</li><li>اندازه‌ی عکس خروجی به اندازه‌ی صفحه و وضوح بستگی دارد؛ برای جلوگیری از کمبود حافظه، سقف حدود ۱۶ میلیون پیکسل برای هر صفحه گذاشته شده است.</li><li>اگر فونتی داخل فایل جاسازی نشده باشد، ممکن است جایگزین شود و ظاهر متن کمی فرق کند.</li><li>فایل رمزدار پشتیبانی نمی‌شود.</li><li>برای ساختن اسلاید از محتوای PDF، <a href="/pdf-to-pptx">تبدیل PDF به پاورپوینت</a> را ببین.</li></ul>"""),
    ],
    faq=[
        ("چطور PDF را به عکس تبدیل کنم؟", "فایل را انتخاب کن، JPG یا PNG را بگذار و «تبدیل به عکس» را بزن؛ هر صفحه یک عکس می‌شود."),
        ("چند صفحه را هم‌زمان می‌شود تبدیل کرد؟", "تا ۳۰۰ صفحه در هر بار. می‌توانی با بازه‌ی صفحه فقط بخشی را بگیری، مثل 1-3, 7."),
        ("وضوح عکس چقدر باشد؟", "برای نمایش روی صفحه ۱۴۴ DPI (گزینه‌ی «خوب»)؛ برای چاپ یا بزرگ‌نمایی ۲۱۶ یا ۲۸۸."),
        ("چرا فایل ZIP می‌گیرم؟", "برای چند صفحه، همه‌ی عکس‌ها در یک بسته می‌آیند تا یکی‌یکی دانلود نکنی؛ برای ۲۴ صفحه‌ی اول پیش‌نمایش هم نشان داده می‌شود."),
        ("فایلم آپلود می‌شود؟", "نه؛ تبدیل در مرورگر خودت انجام می‌شود."),
    ],
    related=["image-to-pdf", "extract-pdf-text", "compress-scanned-pdf", "extract-pdf-pages"],
    howto="تبدیل PDF به عکس", feats=["خروجی JPG و PNG", "انتخاب وضوح", "بازه‌ی صفحه", "ZIP برای چند صفحه"],
)

# ---------------------------------------------------------------- ۷. استخراج متن
tool(
    slug="extract-pdf-text", icon="🔤", short="استخراج متن PDF", js="extract-pdf-text",
    title="استخراج متن از PDF آنلاین رایگان | PDF به متن (فقط فایل متنی)",
    og="استخراج متن از PDF",
    desc="متن PDFهای دارای لایه‌ی متن را آنلاین و رایگان کپی و دانلود کن؛ با اصلاح حروف عربی و ارقام فارسی. فایل اسکن‌شده متن ندارد و OCR این‌جا نیست.",
    h1="استخراج متن از PDF",
    lead="متن واقعی یک PDF متنی (ورد، ارائه، کتاب الکترونیکی) را بیرون بکش، کپی کن یا به‌صورت Word و TXT بگیر.",
    quick="برای استخراج متن از PDF، فایل را انتخاب کن و «استخراج» را بزن. این ابزار فقط PDFهایی را می‌خواند که متن واقعی دارند؛ PDF اسکن‌شده (عکس) متن ندارد و OCR می‌خواهد که این ابزار انجام نمی‌دهد.",
    short_desc="متن PDFهای دارای لایه‌ی متن را کپی یا به‌صورت TXT دانلود کن.",
    audience="مناسب: برداشتن متن مقاله، جزوه‌ی تایپی و خروجی ورد",
    maker=f'''{PDF_DROP()}{FNAME}
<div id="opts" hidden>
<div class="opts"><div><label for="order">ترتیب حروف فارسی</label><select id="order"><option value="auto">تشخیص خودکار</option><option value="keep">همان‌طور که در فایل است</option><option value="flip">وارونه‌کن (اگر متن برعکس آمد)</option></select></div>
<div><label for="digits">ارقام</label><select id="digits"><option value="keep">بدون تغییر</option><option value="fa">همه فارسی (۱۲۳)</option><option value="en">همه لاتین (123)</option></select></div></div>
<label class="chk"><input type="checkbox" id="norm" checked> <span>اصلاح حروف (ی و ک عربی، شکل‌های جداشده‌ی حروف)</span></label>
<label class="chk"><input type="checkbox" id="join"> <span>پیوستن خط‌های شکسته‌ی یک پاراگراف</span></label>
<label class="chk"><input type="checkbox" id="sep" checked> <span>نشان دادن جداکننده‌ی «صفحه n»</span></label></div>
<div class="btns"><button id="run" data-run disabled>🔤 استخراج متن</button>{CANCEL}</div>
{FOOT}''',
    steps=["فایل PDF متنی را انتخاب کن.", "گزینه‌های اصلاح حروف، ارقام و جداکننده‌ی صفحه را در صورت نیاز تنظیم کن.", "«استخراج متن» را بزن؛ متن را کپی کن یا به‌صورت Word (DOCX) و TXT دانلود کن."],
    sections=[
        ("کدام PDFها متن دارند؟", """<div class="tablewrap"><table><thead><tr><th>نوع فایل</th><th>نتیجه</th></tr></thead><tbody><tr><td>خروجی ورد، پاورپوینت و نرم‌افزارهای صفحه‌آرایی</td><td>معمولاً متن کامل می‌آید</td></tr><tr><td>کتاب الکترونیکی PDF و مقاله‌ی دانلودی</td><td>معمولاً متن می‌آید؛ ترتیب ستون‌ها ممکن است به‌هم بخورد</td></tr><tr><td>اسکن و عکس صفحه</td><td>متنی نیست؛ ابزار هشدار می‌دهد و OCR لازم است</td></tr></tbody></table></div><p class="muted">اگر نمی‌دانی فایلت کدام است، همین‌جا امتحان کن؛ اگر متن نیامد و هشدار دیدی، فایل تصویری است.</p>"""),
        ("نکته‌ها و محدودیت‌ها", """<ul><li>این ابزار OCR ندارد. برای PDF اسکن‌شده از <a href="/pdf-to-pptx">تبدیل PDF اسکن‌شده به پاورپوینت با OCR</a> استفاده کن؛ دقت OCR فارسی محدود است و باید نتیجه را بخوانی.</li><li>بعضی PDFهای فارسی حروف را به‌ترتیب دیداری (وارونه) یا جداجدا ذخیره کرده‌اند؛ ابزار وارونگی را خودکار تشخیص می‌دهد و گزینه‌ی دستی هم دارد، ولی اگر باز هم متن آشفته بود کمک <a href="/tools/persian-text-fixer">اصلاح متن فارسی</a> لازم است.</li><li>کلمه‌های دارای نیم‌فاصله (مثل «می‌شود») گاهی جابه‌جا یا چسبیده درمی‌آیند.</li><li>جدول‌ها، ستون‌های چندگانه و پاورقی‌ها به‌صورت متن ساده و گاهی به‌هم‌ریخته می‌آیند.</li><li>فایل رمزدار پشتیبانی نمی‌شود.</li></ul>"""),
    ],
    faq=[
        ("چطور متن PDF را کپی کنم؟", "فایل را در ابزار بده و «استخراج متن» را بزن؛ متن در کادر می‌آید و با «کپی متن»، «دانلود Word» یا «دانلود TXT» برمی‌داری. فایل Word فقط متن دارد و صفحه‌آرایی، جدول و عکس را بازسازی نمی‌کند."),
        ("چرا متن نمی‌آید؟", "احتمالاً PDF اسکن‌شده یا عکس است و لایه‌ی متن ندارد. این ابزار OCR ندارد؛ برای چنین فایلی باید از ابزار OCR استفاده کنی."),
        ("متن فارسی آشفته یا وارونه شد، چه کنم؟", "بعضی PDFها متن را وارونه ذخیره می‌کنند. گزینه‌ی «اصلاح حروف» را روشن نگه دار و در صورت ادامه‌ی مشکل متن را در ابزار اصلاح متن فارسی بچسبان."),
        ("ارقام را می‌شود فارسی کرد؟", "بله؛ در گزینه‌ی «ارقام» فارسی یا لاتین را انتخاب کن."),
        ("فایلم آپلود می‌شود؟", "نه؛ متن در مرورگر خودت از فایل بیرون کشیده می‌شود و هیچ‌جا فرستاده نمی‌شود."),
    ],
    related=["pdf-to-image", "extract-pdf-pages", "merge-pdf", "split-pdf"],
    howto="استخراج متن از PDF", feats=["خواندن لایه‌ی متن PDF", "اصلاح حروف عربی", "تبدیل ارقام", "دانلود TXT"],
)

# ---------------------------------------------------------------- ۸. شماره‌ی صفحه
tool(
    slug="add-pdf-page-numbers", icon="🔢", short="افزودن شماره‌ی صفحه", js="add-pdf-page-numbers",
    title="افزودن شماره صفحه به PDF آنلاین رایگان | شماره‌گذاری فارسی",
    og="افزودن شماره‌ی صفحه به PDF",
    desc="به صفحه‌های PDF شماره‌ی صفحه اضافه کن: ارقام فارسی یا لاتین، «صفحه n از N»، محل و شروع دلخواه. آنلاین، رایگان و بدون آپلود فایل.",
    h1="افزودن شماره‌ی صفحه به PDF",
    lead="صفحه‌های PDF را شماره‌گذاری کن؛ با ارقام فارسی یا لاتین، قالب «صفحه ۳ از ۱۰» و محل دلخواه.",
    quick="برای شماره‌گذاری PDF فایل را انتخاب کن، قالب و محل شماره را بگذار و «افزودن شماره» را بزن. می‌توانی از صفحه‌ی دلخواه شروع کنی تا جلد شماره نخورد.",
    short_desc="به صفحه‌های PDF شماره‌ی فارسی یا لاتین اضافه کن.",
    audience="مناسب: پایان‌نامه، گزارش و جزوه که شماره‌ی صفحه ندارند",
    maker=f'''{PDF_DROP()}{FNAME}
<div id="opts" hidden>
<div class="opts"><div><label for="fmt">قالب شماره</label><select id="fmt"><option value="n">۱</option><option value="dash">- ۱ -</option><option value="page">صفحه ۱</option><option value="of">۱ از ۱۰</option><option value="pageof">صفحه ۱ از ۱۰</option><option value="en1">Page 1</option><option value="en">Page 1 of 10</option><option value="custom">دلخواه</option></select></div>
<div id="cbox"><label for="custom">قالب دلخواه ({{n}} شماره، {{N}} آخرین شماره)</label><input id="custom" value="پیوست ۱ — صفحه {{n}}" maxlength="60" autocomplete="off"></div>
<div><label for="digits">ارقام</label><select id="digits"><option value="fa">فارسی (۱۲۳)</option><option value="en">لاتین (123)</option></select></div>
<div><label for="pos">محل شماره</label><select id="pos"><option value="bottom-center">پایین وسط</option><option value="bottom-left">پایین چپ</option><option value="bottom-right">پایین راست</option><option value="top-center">بالا وسط</option><option value="top-left">بالا چپ</option><option value="top-right">بالا راست</option></select></div>
<div><label for="from">شماره‌گذاری از صفحه‌ی</label><input id="from" inputmode="numeric" value="1" autocomplete="off"></div>
<div><label for="start">شماره‌ی اولین صفحه</label><input id="start" inputmode="numeric" value="1" autocomplete="off"></div>
<div><label for="size">اندازه‌ی قلم (پوینت)</label><input id="size" inputmode="numeric" value="12" autocomplete="off"></div>
<div><label for="margin">فاصله از لبه (پوینت)</label><input id="margin" inputmode="numeric" value="28" autocomplete="off"></div>
<div><label for="color">رنگ</label><input id="color" type="color" value="#333333" class="swatch"></div></div>
<div class="opts"><div><label for="skip">تعداد صفحه‌ی بدون شماره در انتها</label><input id="skip" inputmode="numeric" value="0" autocomplete="off"></div></div>
<label class="chk"><input type="checkbox" id="mirror"> <span>چاپ دورو: در صفحه‌های زوج، چپ و راست برعکس شود</span></label>
<p class="muted" id="sample" aria-live="polite"></p><div id="pv"></div></div>
<div class="btns"><button id="run" data-run disabled>🔢 افزودن شماره</button><button type="button" class="alt" id="prev">👁 پیش‌نمایش</button>{CANCEL}</div>
{FOOT}''',
    steps=["فایل PDF را انتخاب کن.", "قالب، ارقام فارسی یا لاتین، محل شماره و صفحه‌ی شروع را انتخاب کن و «پیش‌نمایش» را ببین.", "«افزودن شماره» را بزن و فایل شماره‌دار را دانلود کن."],
    sections=[
        ("چند مثال از تنظیم‌ها", """<ul><li><strong>پایان‌نامه با جلد:</strong> «شماره‌گذاری از صفحه‌ی» را ۲ بگذار تا جلد شماره نخورد.</li><li><strong>شروع از شماره‌ی دیگر:</strong> اگر فایل ادامه‌ی فصل قبلی است، «شماره‌ی اولین صفحه» را مثلاً ۱۲ بگذار.</li><li><strong>قالب «صفحه ۳ از ۱۰»:</strong> «از ۱۰» آخرین شماره‌ی فایل شماره‌دار است.</li><li><strong>رنگ و اندازه:</strong> رنگ خاکستری تیره و قلم ۱۰ تا ۱۲ در بیشتر اسناد رسمی مناسب است.</li></ul>"""),
        ("نکته‌ها و محدودیت‌ها", """<ul><li>شماره‌ها به‌صورت تصویر کوچک روی صفحه می‌نشینند تا حروف فارسی درست و چسبیده بمانند؛ متن آن قابل‌انتخاب و جست‌وجو نیست.</li><li>اگر صفحه‌ای چرخیده باشد (مثل اسکن افقی)، شماره با جهت دیده‌شده‌ی صفحه جابه‌جا می‌شود.</li><li>شماره روی محتوا گذاشته می‌شود؛ حاشیه‌ی لبه را برای فایل‌های بدون حاشیه کمی بیشتر کن.</li><li>امضای دیجیتال فایل پس از ویرایش معتبر نمی‌ماند.</li></ul>"""),
    ],
    faq=[
        ("چطور به PDF شماره‌ی صفحه اضافه کنم؟", "فایل را انتخاب کن، قالب و محل شماره را بگذار و «افزودن شماره» را بزن؛ فایل شماره‌دار را دانلود کن."),
        ("می‌شود شماره را فارسی کرد؟", "بله؛ در گزینه‌ی «ارقام» فارسی را انتخاب کن تا ۱ ۲ ۳ به ۱ ۲ ۳ فارسی نوشته شود. قالب‌هایی مثل «صفحه ۳ از ۱۰» هم هست."),
        ("چطور جلد را شماره‌گذاری نکنم؟", "«شماره‌گذاری از صفحه‌ی» را ۲ بگذار؛ شماره‌ی اولین صفحه‌ی شماره‌دار را هم با «شماره‌ی اولین صفحه» تعیین کن."),
        ("شماره‌ها در PDF قابل‌ویرایش‌اند؟", "نه؛ شماره‌ها روی صفحه چسبیده‌اند و تصویر کوچکی‌اند. اگر اشتباه شد، از فایل اصلی دوباره شروع کن."),
        ("فایلم آپلود می‌شود؟", "نه؛ شماره‌گذاری در مرورگر خودت انجام می‌شود."),
    ],
    related=["pdf-watermark", "merge-pdf", "rotate-sort-pdf-pages", "extract-pdf-pages"],
    howto="افزودن شماره‌ی صفحه به PDF", feats=["ارقام فارسی و لاتین", "قالب صفحه n از N", "شروع از صفحه و شماره‌ی دلخواه", "شش محل دلخواه"],
)

# ---------------------------------------------------------------- ۹. واترمارک
tool(
    slug="pdf-watermark", icon="💧", short="واترمارک PDF", js="pdf-watermark",
    title="افزودن واترمارک به PDF آنلاین رایگان | متن یا لوگو روی صفحه‌ها",
    og="افزودن واترمارک به PDF",
    desc="روی صفحه‌های PDF واترمارک متنی (فارسی یا انگلیسی) یا لوگو بگذار؛ شفافیت، زاویه و تکرار دلخواه. آنلاین، رایگان و بدون آپلود فایل.",
    h1="افزودن واترمارک به PDF",
    lead="روی PDF یا عکس مدرک متن یا لوگو بگذار؛ مثل «فقط جهت ارائه به …»، «پیش‌نویس» یا نام شرکت.",
    quick="برای واترمارک PDF، فایل را انتخاب کن، متن (یا لوگو) را بنویس، شفافیت و زاویه را بگذار و «افزودن واترمارک» را بزن. متن فارسی هم درست و چسبیده نوشته می‌شود.",
    short_desc="متن یا لوگو را با شفافیت دلخواه روی صفحه‌های PDF بگذار.",
    audience="مناسب: پیش‌نویس قرارداد، پیشنهاد و فایل‌هایی که باید مالکشان مشخص باشد",
    maker=f'''{DROP(("📄", "PDF یا عکس مدرک را اینجا رها کن یا انتخاب کن", "انتخاب فایل"), False, "application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp")}{FNAME}
<div id="opts" hidden>
<div class="opts"><div><label for="preset">متن آماده</label><select id="preset"><option value="">—</option><option value="only">فقط جهت ارائه به … (با تاریخ امروز)</option><option value="copy">کپی برابر اصل نیست</option><option value="پیش‌نویس">پیش‌نویس</option><option value="محرمانه">محرمانه</option></select></div>
<div><label for="kind">نوع واترمارک</label><select id="kind"><option value="text">متن</option><option value="image">تصویر (لوگو)</option></select></div>
<div><label for="layout">چیدمان</label><select id="layout"><option value="center">یک واترمارک در وسط</option><option value="tile">تکرار در کل صفحه</option></select></div>
<div><label for="angle">زاویه</label><select id="angle"><option value="45">مورب (۴۵°)</option><option value="0">افقی</option><option value="90">عمودی</option><option value="-45">مورب برعکس</option></select></div>
<div><label for="op">شفافیت: <span id="opv"></span></label><input id="op" type="range" min="5" max="100" value="25"></div>
<div><label for="pages">صفحه‌ها (خالی = همه)</label><input id="pages" dir="ltr" placeholder="1-3, 7" autocomplete="off"></div></div>
<div id="tbox" class="opts"><div><label for="text">متن واترمارک</label><input id="text" value="پیش‌نویس" maxlength="60" autocomplete="off"></div>
<div><label for="size">اندازه‌ی قلم (پوینت)</label><input id="size" inputmode="numeric" value="56" autocomplete="off"></div>
<div><label for="color">رنگ</label><input id="color" type="color" value="#7a7a7a" class="swatch"></div></div>
<div id="ibox" class="opts" hidden><div><label for="logo">تصویر لوگو (PNG یا JPG)</label><input id="logo" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg"><span class="muted" id="logoname"></span></div>
<div><label for="lscale">اندازه (درصد عرض صفحه)</label><input id="lscale" inputmode="numeric" value="40" autocomplete="off"></div></div>
<div id="flatbox"><label class="chk"><input type="checkbox" id="flat"> <span>تثبیت: صفحه‌ها عکس شوند تا واترمارک به‌صورت لایه‌ی جدا برداشته نشود (متن دیگر قابل‌انتخاب نیست)</span></label></div>
<div id="pv"></div></div>
<div class="btns"><button id="run" data-run disabled>💧 افزودن واترمارک</button><button type="button" class="alt" id="prev">👁 پیش‌نمایش</button>{CANCEL}</div>
{FOOT}''',
    steps=["فایل PDF را انتخاب کن.", "متن واترمارک را بنویس یا لوگو را انتخاب کن؛ شفافیت، زاویه و چیدمان را بگذار.", "«افزودن واترمارک» را بزن و فایل را دانلود کن."],
    sections=[
        ("تنظیم‌های پیشنهادی", """<div class="tablewrap"><table><thead><tr><th>هدف</th><th>تنظیم</th></tr></thead><tbody><tr><td>ارسال عکس کارت ملی یا مدرک</td><td>«فقط جهت ارائه به …»، تکرار در کل صفحه، شفافیت ۳۰ تا ۴۰٪؛ برای PDF گزینه‌ی تثبیت</td></tr><tr><td>«پیش‌نویس» روی قرارداد</td><td>متن، مورب ۴۵°، شفافیت ۲۰ تا ۳۰٪، یک واترمارک وسط</td></tr><tr><td>نام شرکت روی همه‌ی صفحه‌ها</td><td>متن، تکرار در کل صفحه، شفافیت ۱۰ تا ۱۵٪</td></tr><tr><td>لوگو در وسط صفحه</td><td>تصویر PNG شفاف، اندازه‌ی ۳۰ تا ۴۰٪، شفافیت ۲۰٪</td></tr></tbody></table></div>"""),
        ("نکته‌ها و محدودیت‌ها", """<ul><li>واترمارک روی محتوا می‌نشیند، نه پشت آن؛ شفافیت را طوری بگذار که متن زیرش خوانا بماند.</li><li>فایل اصلی را نگه دار؛ این ابزار واترمارک را برنمی‌دارد.</li><li>ورودی عکس، خروجی عکس و PDF می‌دهد.</li><li>متن واترمارک به‌صورت تصویر روی صفحه می‌نشیند (برای درست‌ماندن حروف فارسی)؛ قابل‌جست‌وجو نیست.</li><li>این ابزار برای نشان‌دادن مالکیت است، نه جلوگیری از کپی؛ بدون «تثبیت»، واترمارک را می‌شود با ویرایشگر PDF برداشت؛ با تثبیت هم ویرایش تصویر ممکن است آن را پاک کند.</li><li>امضای دیجیتال فایل پس از ویرایش معتبر نمی‌ماند.</li></ul>"""),
    ],
    faq=[
        ("چطور روی PDF واترمارک بگذارم؟", "فایل را انتخاب کن، متن یا لوگو را بده، شفافیت و زاویه را تنظیم کن و «افزودن واترمارک» را بزن."),
        ("واترمارک فارسی درست نوشته می‌شود؟", "بله؛ حروف با فونت وزیرمتن و شکل‌دهی مرورگر نوشته می‌شوند، پس فارسی چسبیده و درست است."),
        ("می‌شود فقط روی چند صفحه گذاشت؟", "بله؛ در «صفحه‌ها» بازه‌ای مثل 1-3, 7 بنویس. اگر خالی باشد، همه‌ی صفحه‌ها واترمارک می‌گیرند."),
        ("حجم فایل زیاد می‌شود؟", "کمی؛ فقط یک تصویر کوچک ساخته می‌شود و برای همه‌ی صفحه‌ها دوباره استفاده می‌شود."),
        ("فایل و لوگوی من آپلود می‌شود؟", "نه؛ همه‌چیز در مرورگر خودت انجام می‌شود."),
    ],
    related=["add-pdf-page-numbers", "merge-pdf", "extract-pdf-pages", "compress-scanned-pdf"],
    howto="افزودن واترمارک به PDF", feats=["واترمارک متنی فارسی و انگلیسی", "واترمارک تصویری (لوگو)", "شفافیت و زاویه‌ی دلخواه", "تکرار در کل صفحه"],
)

# ---------------------------------------------------------------- ۱۰. کم‌حجم کردن PDF تصویری
tool(
    slug="compress-scanned-pdf", icon="🗜️", short="کم‌حجم کردن PDF تصویری", js="compress-scanned-pdf",
    title="کم حجم کردن PDF اسکن‌شده آنلاین رایگان | کاهش حجم PDF تصویری",
    og="کم‌حجم کردن PDF اسکن‌شده و تصویری",
    desc="حجم PDFهای اسکن‌شده و تصویری را کم کن: وضوح و کیفیت را انتخاب کن و حجم قبل و بعد را ببین. آنلاین، رایگان و بدون آپلود؛ مخصوص فایل‌های عکس‌محور.",
    h1="کم‌حجم کردن PDF اسکن‌شده و تصویری",
    lead="PDFهایی را که از اسکن یا عکس ساخته شده‌اند سبک کن تا بتوانی در سامانه‌ها بارگذاری و با پیام‌رسان‌ها ارسال کنی.",
    quick="برای کم‌حجم کردن PDF اسکن‌شده، فایل را انتخاب کن، سطح کیفیت را بگذار و «کم‌حجم کن» را بزن. این ابزار هر صفحه را به عکس JPEG تبدیل می‌کند، پس فقط برای PDF تصویری مناسب است؛ متن قابل‌انتخاب ازبین می‌رود.",
    short_desc="حجم PDF اسکن‌شده را با انتخاب کیفیت کم کن و حجم قبل و بعد را ببین.",
    audience="مناسب: اسکن مدارک و برگه‌ها برای ارسال یا بارگذاری با حد حجم",
    maker=f'''{PDF_DROP()}{FNAME}
<div id="opts" hidden>
<div class="warnbox" id="textwarn" hidden><strong>⚠ این PDF متن واقعی دارد.</strong> کم‌حجم‌کردن با این ابزار همه‌ی صفحه‌ها را به عکس تبدیل می‌کند و متن دیگر قابل‌انتخاب و جست‌وجو نمی‌ماند؛ برای PDF متنی بهتر است همین فایل را نگه داری.
<label class="chk"><input type="checkbox" id="force"> <span>می‌دانم؛ با این حال ادامه بده</span></label></div>
<div class="opts"><div><label for="preset">کیفیت</label><select id="preset"><option value="high">بالا (~۲۰۰ DPI، حجم بیشتر)</option><option value="balanced" selected>متعادل (~۱۵۰ DPI)</option><option value="small">کم‌حجم (~۱۱۰ DPI)</option><option value="tiny">خیلی کم‌حجم (~۸۵ DPI)</option><option value="target">تا حجم دلخواه (برای سامانه‌ها)</option></select></div>
<div id="tbox" hidden><label for="target">حجم هدف</label><input id="target" inputmode="decimal" value="2" autocomplete="off"><label for="unit">واحد</label><select id="unit"><option value="mb">مگابایت</option><option value="kb">کیلوبایت</option></select></div></div>
<label class="chk"><input type="checkbox" id="gray"> <span>سیاه‌وسفید (خاکستری)؛ برای اسکن متن حجم را بیشتر کم می‌کند</span></label></div>
<div class="btns"><button id="run" data-run disabled>🗜️ کم‌حجم کن</button>{CANCEL}</div>
{FOOT}''',
    steps=["PDF اسکن‌شده را انتخاب کن؛ اگر متن واقعی داشته باشد هشدار می‌بینی.", "سطح کیفیت یا «تا حجم دلخواه» را انتخاب کن و در صورت اسکن متن، گزینه‌ی سیاه‌وسفید را بزن.", "«کم‌حجم کن» را بزن؛ حجم قبل و بعد را می‌بینی و فایل را دانلود می‌کنی."],
    sections=[
        ("چه فایل‌هایی با این ابزار کوچک می‌شوند؟", """<div class="tablewrap"><table><thead><tr><th>نوع فایل</th><th>نتیجه</th></tr></thead><tbody><tr><td>اسکن مدارک و برگه‌ها (عکس درون PDF)</td><td>معمولاً حجم محسوس کم می‌شود</td></tr><tr><td>PDF ساخته‌شده از عکس‌های گوشی</td><td>کم می‌شود؛ بسته به کیفیت عکس</td></tr><tr><td>PDF متنی (ورد، مقاله)</td><td>مناسب نیست؛ متن به عکس تبدیل و گاهی حجم بیشتر می‌شود</td></tr></tbody></table></div>"""),
        ("نکته‌ها و محدودیت‌ها", """<ul><li>هر صفحه به عکس JPEG تبدیل می‌شود؛ متن قابل‌انتخاب، لینک و بوکمارک فایل از بین می‌رود.</li><li>اگر نتیجه از فایل اصلی بزرگ‌تر شد، ابزار هشدار می‌دهد؛ در آن صورت فایل اصلی را نگه دار یا کیفیت را پایین‌تر بیاور.</li><li>فایل‌های بلند روی گوشی کند است؛ می‌توانی با «لغو» متوقفش کنی.</li><li>این ابزار OCR ندارد و متن عکس را نمی‌خواند.</li><li>برای حجم کمتر در ساخت PDF از عکس، قبل از <a href="/tools/pdf/image-to-pdf">تبدیل عکس به PDF</a> عکس‌ها را کوچک‌تر کن.</li></ul>"""),
    ],
    faq=[
        ("چطور حجم PDF اسکن‌شده را کم کنم؟", "فایل را بده، کیفیت «متعادل» یا «کم‌حجم» را بگذار و «کم‌حجم کن» را بزن؛ حجم قبل و بعد نشان داده می‌شود."),
        ("چرا حجم PDF متنی کم نشد؟", "این ابزار صفحه‌ها را به عکس تبدیل می‌کند و برای PDF متنی مناسب نیست؛ فایل متنی معمولاً از قبل سبک است و تبدیل به عکس متن را هم از بین می‌برد."),
        ("متن فایل بعد از کم‌حجم شدن قابل‌انتخاب است؟", "نه؛ خروجی عکس است. برای فایل‌هایی که متن‌شان قابل‌جست‌وجو لازم است، این ابزار را به کار نبر."),
        ("کدام کیفیت بهتر است؟", "برای ارسال و بارگذاری «متعادل» یا «کم‌حجم»؛ برای اسکن متن سیاه‌وسفید با «کم‌حجم» معمولاً هنوز خوانا می‌ماند. «بالا» را برای چاپ بگذار."),
        ("فایلم آپلود می‌شود؟", "نه؛ همه‌ی مراحل در مرورگر خودت انجام می‌شود و فایل از دستگاه بیرون نمی‌رود."),
    ],
    related=["image-to-pdf", "pdf-to-image", "merge-pdf", "split-pdf"],
    howto="کم‌حجم کردن PDF اسکن‌شده", feats=["انتخاب چهار سطح کیفیت", "حالت سیاه‌وسفید", "نمایش حجم قبل و بعد", "هشدار برای PDF متنی"],
)
