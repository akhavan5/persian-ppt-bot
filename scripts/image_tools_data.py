# -*- coding: utf-8 -*-
"""داده‌ی ابزارهای عکس سایت (محتوا، سئو و فرم هر ابزار). خروجی را scripts/gen-image-tools.py به HTML تبدیل می‌کند."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from pdf_tools_data import DROP, FOOT, CANCEL, SITE

MODIFIED = "2026-12-01"
ACCEPT = "image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg"
IMG_DROP = lambda multiple=False: DROP(("🖼️", "عکس‌ها را اینجا رها کن یا انتخاب کن" if multiple else "عکس را اینجا رها کن یا انتخاب کن", "انتخاب عکس‌ها" if multiple else "انتخاب عکس"), multiple, ACCEPT)
LIST = '<ul class="flist" id="list" aria-label="فهرست عکس‌ها"></ul><p class="muted" id="info" aria-live="polite"></p>'
CLEAR = '<button class="alt" id="clear" type="button">پاک کردن فهرست</button>'
Q = lambda gid="g-q": f'<div id="{gid}"><label for="q">کیفیت: <span id="qv"></span></label><input id="q" type="range" min="10" max="100" value="85"></div>'
COLOR = lambda i, v, lab: f'<div><label for="{i}">{lab}</label><input id="{i}" type="color" value="{v}"></div>'
FMT3 = lambda i="fmt", d="png": f'<div><label for="{i}">فرمت خروجی</label><select id="{i}"><option value="png"{" selected" if d=="png" else ""}>PNG (بدون افت، پشتیبان شفافیت)</option><option value="jpg"{" selected" if d=="jpg" else ""}>JPG (سبک‌تر)</option><option value="webp"{" selected" if d=="webp" else ""}>WebP (کم‌حجم و شفاف)</option></select></div>'

TOOLS = []


def tool(**k):
    TOOLS.append(k)
    return k


# ------------------------------------------------------------ ۱. کم‌حجم کردن
tool(
    slug="compress-image", icon="🗜️", short="کم‌حجم کردن عکس", js="compress-image",
    title="کم حجم کردن عکس آنلاین رایگان | کاهش حجم JPG و PNG تا ۱۰۰ کیلوبایت",
    og="کم‌حجم کردن عکس آنلاین",
    desc="حجم عکس را آنلاین و رایگان کم کن؛ با انتخاب کیفیت یا حجم هدف (مثلاً ۱۰۰ کیلوبایت). JPG، PNG و WebP، چند عکس همزمان، بدون آپلود و بدون افت محسوس.",
    h1="کم‌حجم کردن عکس؛ کاهش حجم JPG، PNG و WebP",
    lead="حجم عکس را با کیفیت دلخواه یا تا یک حجم مشخص (مثلاً ۵۰ یا ۱۰۰ کیلوبایت) پایین بیاور؛ بدون نصب برنامه و بدون آپلود.",
    quick="برای کم‌کردن حجم عکس، فایل‌ها را انتخاب کن، کیفیت را تنظیم کن (۷۵٪ معمولاً تفاوتی دیده نمی‌شود) یا حجم هدف را به کیلوبایت بنویس و «کم‌حجم کن» را بزن. حجم قبل و بعد هر عکس را می‌بینی.",
    short_desc="حجم عکس را با کیفیت دلخواه یا تا حجم هدف کم کن.",
    audience="مناسب: بارگذاری مدارک در سامانه‌ها، ایمیل، وب‌سایت و پیام‌رسان",
    maker=f'''{IMG_DROP(True)}{LIST}
<div class="opts"><div><label for="fmt">فرمت خروجی</label><select id="fmt"><option value="same">همان فرمت عکس</option><option value="webp">WebP (کم‌حجم‌ترین)</option><option value="jpg">JPG (سازگار با همه‌جا)</option></select></div>
{Q().replace('value="85"','value="75"')}
<div><label for="maxd">حداکثر ابعاد (ضلع بلندتر)</label><select id="maxd"><option value="0">بدون تغییر ابعاد</option><option value="4096">۴۰۹۶ پیکسل</option><option value="2560">۲۵۶۰ پیکسل</option><option value="1920">۱۹۲۰ پیکسل</option><option value="1280">۱۲۸۰ پیکسل</option><option value="1024">۱۰۲۴ پیکسل</option></select></div>
<div><label for="target">حجم هدف به کیلوبایت (اختیاری)</label><input id="target" inputmode="numeric" dir="ltr" placeholder="مثلاً 100" autocomplete="off"></div></div>
<div class="btns"><span class="muted">سقف‌های رایج:</span><button type="button" class="mini alt" data-kb="50" data-nogate>۵۰ کیلوبایت</button><button type="button" class="mini alt" data-kb="100" data-nogate>۱۰۰</button><button type="button" class="mini alt" data-kb="200" data-nogate>۲۰۰</button><button type="button" class="mini alt" data-kb="500" data-nogate>۵۰۰</button><button type="button" class="mini alt" data-kb="1024" data-nogate>۱ مگابایت</button></div>
<p class="muted">اگر «حجم هدف» را بنویسی، ابزار خودش کیفیت را (و در صورت نیاز ابعاد را) کم می‌کند تا عکس از آن حجم کوچک‌تر شود؛ در این حالت PNG به JPG تبدیل می‌شود.</p>
<div class="btns"><button id="run" data-run disabled>🗜️ کم‌حجم کن</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس‌ها را با دکمه‌ی انتخاب یا کشیدن و رها کردن اضافه کن؛ چند عکس همزمان هم مشکلی ندارد.", "کیفیت را با نوار لغزنده تنظیم کن، یا حجم هدف را به کیلوبایت بنویس (مثلاً ۱۰۰).", "«کم‌حجم کن» را بزن و عکس یا بسته‌ی ZIP را دانلود کن؛ جدول حجم قبل و بعد را هم می‌بینی."],
    sections=[
        ("این ابزار به چه کاری می‌آید؟", "<ul><li>رسیدن به سقف حجم سامانه‌های ثبت‌نام و استخدام (مثلاً «عکس حداکثر ۱۰۰ کیلوبایت»)</li><li>سبک‌کردن عکس‌های وب‌سایت و فروشگاه برای سرعت بیشتر و سئوی بهتر</li><li>کوچک‌کردن عکس پیش از ارسال با ایمیل یا گذاشتن در اسلاید تا فایل ارائه سنگین نشود</li><li>تبدیل عکس‌های سنگین گوشی به WebP یا JPG سبک</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>JPG و WebP با کاهش کیفیت کم‌حجم می‌شوند؛ PNG بدون افت بازنویسی می‌شود و معمولاً کم‌تر کوچک می‌شود. برای PNG سنگین، خروجی WebP یا JPG را انتخاب کن.</li><li>اگر عکس را به JPG تبدیل کنی، بخش شفاف با رنگ سفید پر می‌شود.</li><li>اگر نتیجه از فایل اصلی بزرگ‌تر شود، ابزار همان فایل اصلی را نگه می‌دارد.</li><li>ذخیره‌ی WebP در مرورگرهای خیلی قدیمی (Safari قدیمی) ممکن نیست؛ ابزار خودکار JPG می‌سازد.</li><li>حداکثر حجم هر فایل ۱۵۰ مگابایت است.</li></ul>"),
    ],
    faq=[
        ("چطور حجم عکس را تا ۱۰۰ کیلوبایت کم کنم؟", "در قسمت «حجم هدف» عدد ۱۰۰ را بنویس و دکمه‌ی کم‌حجم کردن را بزن. ابزار کیفیت را آن‌قدر پایین می‌آورد که عکس زیر ۱۰۰ کیلوبایت شود و اگر لازم باشد ابعاد را هم کمی کوچک می‌کند."),
        ("کم‌کردن حجم کیفیت عکس را خراب می‌کند؟", "کیفیت ۷۰ تا ۸۵ درصد برای بیشتر عکس‌ها تفاوت قابل‌دیدی ندارد ولی حجم را چند برابر کم می‌کند. هر چه حجم هدف کوچک‌تر باشد افت کیفیت بیشتر است."),
        ("فرق JPG، PNG و WebP برای حجم چیست؟", "WebP معمولاً کم‌حجم‌ترین است، JPG برای عکس‌های معمولی خوب و سازگار است و PNG برای لوگو و عکس شفاف مناسب ولی سنگین‌تر است."),
        ("آیا عکس‌هایم آپلود می‌شوند؟", "نه؛ فشرده‌سازی در مرورگر خودت انجام می‌شود و عکس به سرور فرستاده نمی‌شود."),
        ("چند عکس را می‌شود همزمان کم‌حجم کرد؟", "بله؛ هر تعداد عکس را بده و نتیجه در یک فایل ZIP می‌آید. در گوشی‌های کم‌حافظه بهتر است هر بار تعداد کمتری بدهی."),
    ],
    related=["resize-image", "convert-image", "remove-image-metadata", "crop-image"],
    howto="کم‌حجم کردن عکس آنلاین", feats=["کم‌حجم‌کردن تا حجم هدف", "انتخاب کیفیت و ابعاد", "JPG، PNG و WebP", "چند عکس همزمان", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۲. تغییر اندازه
tool(
    slug="resize-image", icon="📐", short="تغییر اندازه‌ی عکس", js="resize-image",
    title="تغییر سایز عکس آنلاین رایگان | تغییر اندازه و ابعاد عکس با پیکسل و درصد",
    og="تغییر اندازه‌ی عکس آنلاین",
    desc="اندازه‌ی عکس را آنلاین و رایگان تغییر بده: پیکسل دلخواه، درصد یا اندازه‌ی آماده‌ی اینستاگرام، استوری و عکس ۳×۴. حفظ نسبت، چند عکس همزمان، بدون آپلود.",
    h1="تغییر اندازه‌ی عکس؛ تغییر ابعاد با پیکسل، درصد یا اندازه‌ی آماده",
    lead="عرض و ارتفاع عکس را عوض کن، با حفظ نسبت یا بدون آن؛ برای اینستاگرام، استوری، وب‌سایت و فرم‌های اداری.",
    quick="برای تغییر سایز عکس، فایل را بده، «پیکسل» را بزن و عرض یا ارتفاع را بنویس (با قفل نسبت، یکی کافی است)؛ یا درصد یا یک اندازه‌ی آماده را انتخاب کن و «تغییر اندازه» را بزن.",
    short_desc="عرض و ارتفاع عکس را با پیکسل، درصد یا اندازه‌ی آماده تغییر بده.",
    audience="مناسب: شبکه‌های اجتماعی، وب‌سایت، عکس ۳×۴ و بارگذاری مدارک",
    maker=f'''{IMG_DROP(True)}{LIST}
<p class="muted" id="calc" aria-live="polite"></p>
<div class="opts"><div><label for="mode">روش تغییر اندازه</label><select id="mode"><option value="px">بر اساس پیکسل</option><option value="pct">بر اساس درصد</option><option value="pre">اندازه‌ی آماده</option><option value="cm">سانتی‌متر (برای چاپ)</option></select></div>
<div id="g-cm" hidden><label for="cmw">عرض × ارتفاع (سانتی‌متر)</label><div style="display:flex;gap:6px"><input id="cmw" inputmode="decimal" dir="ltr" placeholder="10" autocomplete="off"><input id="cmh" inputmode="decimal" dir="ltr" placeholder="15" aria-label="ارتفاع به سانتی‌متر" autocomplete="off"></div><label for="dpi">وضوح</label><select id="dpi"><option value="300">۳۰۰ DPI (چاپ)</option><option value="200">۲۰۰ DPI</option><option value="150">۱۵۰ DPI (پوستر)</option></select></div>
<div><label for="maxkb">سقف حجم هر عکس (کیلوبایت، اختیاری)</label><input id="maxkb" inputmode="numeric" dir="ltr" autocomplete="off"></div>
<div id="g-pct"><label for="pct">درصد اندازه‌ی جدید</label><input id="pct" inputmode="numeric" dir="ltr" value="50" autocomplete="off"></div>
<div id="g-pre"><label for="pre">اندازه‌ی آماده</label><select id="pre"><option value="1080x1080">۱۰۸۰×۱۰۸۰ — پست مربع اینستاگرام</option><option value="1080x1350">۱۰۸۰×۱۳۵۰ — پست عمودی اینستاگرام (۴:۵)</option><option value="1080x1920">۱۰۸۰×۱۹۲۰ — استوری و ریلز</option><option value="1200x630">۱۲۰۰×۶۳۰ — پیش‌نمایش لینک (OG)</option><option value="1920x1080">۱۹۲۰×۱۰۸۰ — فول‌اچ‌دی</option><option value="1280x720">۱۲۸۰×۷۲۰ — HD و کاور ویدیو</option><option value="300x400">۳۰۰×۴۰۰ — عکس ۳×۴</option><option value="150x200">۱۵۰×۲۰۰ — عکس ۳×۴ کوچک</option><option value="512x512">۵۱۲×۵۱۲ — آواتار و آیکون</option></select></div>
<div id="g-px"><label for="w">عرض (پیکسل)</label><input id="w" inputmode="numeric" dir="ltr" placeholder="مثلاً 800" autocomplete="off"></div>
<div id="g-px2"><label for="h">ارتفاع (پیکسل)</label><input id="h" inputmode="numeric" dir="ltr" placeholder="خالی = خودکار" autocomplete="off"></div></div>
<div class="inline" id="g-lock"><label><input type="checkbox" id="lock" checked> حفظ نسبت (عرض و ارتفاع سقف‌اند)</label></div>
<div class="opts"><div id="g-fit"><label for="fit">وقتی نسبت عکس با اندازه فرق دارد</label><select id="fit"><option value="cover">برش از وسط (بدون حاشیه)</option><option value="contain">کل عکس با حاشیه‌ی رنگی</option><option value="stretch">کشیدن عکس</option></select></div>
<div id="g-bg"><label for="bg">رنگ حاشیه</label><input id="bg" type="color" value="#ffffff"><label class="chk"><input type="checkbox" id="transp"> حاشیه‌ی شفاف (PNG/WebP)</label></div>
{FMT3("fmt","png").replace('<option value="png" selected>','<option value="same" selected>همان فرمت عکس</option><option value="png">')}
{Q()}</div>
<div class="btns"><button id="run" data-run disabled>📐 تغییر اندازه</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس یا عکس‌ها را انتخاب کن؛ اندازه‌ی اصلی اولین عکس نشان داده می‌شود.", "روش را انتخاب کن: پیکسل، درصد یا اندازه‌ی آماده؛ عرض و ارتفاع را بنویس.", "«تغییر اندازه» را بزن و عکس یا ZIP را دانلود کن."],
    sections=[
        ("این ابزار به چه کاری می‌آید؟", "<ul><li>آماده‌کردن عکس پست و استوری اینستاگرام با اندازه‌ی دقیق</li><li>رسیدن به ابعاد خواسته‌شده در فرم‌ها، مثلاً عکس ۳×۴ برای سامانه‌ها</li><li>کوچک‌کردن عکس‌های بزرگ دوربین برای وب‌سایت، ایمیل و اسلایدها</li><li>بزرگ‌کردن یک عکس کوچک برای چاپ یا نمایش (کیفیت از اندازه‌ی اصلی بیشتر نمی‌شود)</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>با «حفظ نسبت» عکس کشیده نمی‌شود: عرض و ارتفاع سقف‌اند و عکس داخل آن‌ها جا می‌گیرد. برای اندازه‌ی دقیق، قفل را بردار و روش برش یا حاشیه را انتخاب کن.</li><li>بزرگ‌کردن عکس کوچک آن را شفاف‌تر نمی‌کند و ممکن است کمی محو شود.</li><li>خروجی تا حدود ۱۶ میلیون پیکسل (مثلاً ۴۰۰۰×۴۰۰۰) ممکن است؛ بیشتر از توان مرورگر موبایل است.</li><li>برای کم‌کردن حجم، از <a href=\"/tools/image/compress-image\">کم‌حجم کردن عکس</a> استفاده کن.</li></ul>"),
    ],
    faq=[
        ("چطور اندازه‌ی عکس را بدون کشیده‌شدن عوض کنم؟", "قفل «حفظ نسبت» را روشن بگذار و فقط عرض یا فقط ارتفاع را بنویس؛ اندازه‌ی دیگر خودکار حساب می‌شود."),
        ("چطور عکس را دقیقاً ۱۰۸۰×۱۰۸۰ کنم؟", "روش «اندازه‌ی آماده» را بزن و پست مربع اینستاگرام را انتخاب کن؛ عکس از وسط برش می‌خورد تا دقیقاً همین اندازه شود، یا حالت حاشیه‌دار را برای دیدن کل عکس بگذار."),
        ("می‌شود چند عکس را همزمان تغییر سایز داد؟", "بله؛ همه‌ی عکس‌ها با یک تنظیم تغییر می‌کنند و در یک ZIP می‌آیند."),
        ("تغییر سایز کیفیت را کم می‌کند؟", "کوچک‌کردن با الگوریتم باکیفیت انجام می‌شود و افت دیده نمی‌شود. بزرگ‌کردن بیش از اندازه‌ی اصلی طبیعتاً کمی محو می‌شود."),
        ("آیا عکسم به سرور می‌رود؟", "نه؛ همه‌چیز در مرورگر تو اجرا می‌شود."),
    ],
    related=["compress-image", "crop-image", "convert-image", "photo-collage-maker"],
    howto="تغییر اندازه‌ی عکس آنلاین", feats=["تغییر اندازه با پیکسل و درصد", "اندازه‌های آماده‌ی اینستاگرام و ۳×۴", "حفظ نسبت یا برش از وسط", "چند عکس همزمان", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۳. تبدیل فرمت
tool(
    slug="convert-image", icon="🔁", short="تبدیل فرمت عکس", js="convert-image",
    title="تبدیل فرمت عکس آنلاین | PNG به JPG، JPG به PNG، تبدیل به WebP رایگان",
    og="تبدیل فرمت عکس PNG، JPG و WebP",
    desc="فرمت عکس را آنلاین و رایگان عوض کن: تبدیل PNG به JPG، JPG به PNG، WebP به JPG و تبدیل به WebP. چند عکس همزمان، رنگ زمینه‌ی دلخواه برای شفافیت، بدون آپلود.",
    h1="تبدیل فرمت عکس؛ PNG به JPG، JPG به PNG و WebP",
    lead="عکس‌های JPG، PNG، WebP، GIF، BMP، AVIF و SVG را به PNG، JPG یا WebP تبدیل کن؛ بدون نصب برنامه و بدون آپلود.",
    quick="برای تبدیل فرمت عکس، فایل را بده، PNG، JPG یا WebP را انتخاب کن و «تبدیل» را بزن. اگر به JPG تبدیل کنی، بخش شفاف با رنگ زمینه‌ای که انتخاب می‌کنی پر می‌شود.",
    short_desc="عکس را به PNG، JPG یا WebP تبدیل کن؛ چند عکس همزمان.",
    audience="مناسب: وب‌سایت، چاپ، فرم‌های اداری و عکس‌های WebP که باز نمی‌شوند",
    maker=f'''{IMG_DROP(True)}{LIST}
<div class="opts">{FMT3("fmt","jpg")}{Q()}<div id="g-bg"><label for="bg">رنگ زمینه‌ی بخش شفاف (برای JPG)</label><input id="bg" type="color" value="#ffffff"></div></div>
<div id="g-sign" hidden><label class="chk"><input type="checkbox" id="white"> <span>امضا یا مهر روی کاغذ: زمینه‌ی روشن شفاف و دورش بریده شود</span></label>
<div class="opts" id="g-th" hidden><div><label for="th">آستانه‌ی روشنی کاغذ: <span id="thv"></span></label><input id="th" type="range" min="80" max="250" value="180"></div><div><label for="ink">رنگ جوهر</label><select id="ink"><option value="">رنگ خود عکس</option><option value="blue">آبی</option><option value="black">مشکی</option></select></div></div></div>
<div class="btns"><button id="run" data-run disabled>🔁 تبدیل کن</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس‌ها را انتخاب کن یا رها کن؛ هر فرمتی که مرورگر باز می‌کند قبول است.", "فرمت خروجی را انتخاب کن (PNG، JPG یا WebP)؛ برای امضا یا مهر، PNG و گزینه‌ی «زمینه‌ی روشن شفاف» را بزن.", "«تبدیل کن» را بزن و فایل یا ZIP را دانلود کن."],
    sections=[
        ("کدام فرمت را انتخاب کنم؟", "<ul><li><strong>JPG:</strong> برای عکس‌های معمولی؛ سبک و سازگار با همه‌ی برنامه‌ها و سامانه‌ها، ولی شفافیت ندارد.</li><li><strong>PNG:</strong> برای لوگو، متن روی تصویر و عکس شفاف؛ بدون افت کیفیت ولی سنگین‌تر.</li><li><strong>WebP:</strong> فرمت امروزی وب؛ معمولاً از JPG و PNG کم‌حجم‌تر و دارای شفافیت. بعضی برنامه‌های قدیمی آن را باز نمی‌کنند.</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>تبدیل JPG به PNG کیفیت را بهتر نمی‌کند؛ فقط فرمت عوض می‌شود و حجم بیشتر می‌شود.</li><li>تبدیل PNG شفاف به JPG، شفافیت را با رنگ زمینه جایگزین می‌کند.</li><li>GIF متحرک فقط اولین فریم را می‌دهد.</li><li>HEIC آیفون فقط در مرورگرهایی که آن را بخوانند (مثل Safari) باز می‌شود.</li><li>ذخیره‌ی WebP در مرورگرهای خیلی قدیمی ممکن نیست.</li></ul>"),
    ],
    faq=[
        ("چطور PNG را به JPG تبدیل کنم؟", "فایل PNG را بده، JPG را انتخاب کن، رنگ زمینه را برای بخش‌های شفاف تعیین کن و «تبدیل کن» را بزن."),
        ("چطور عکس WebP را به JPG یا PNG تبدیل کنم؟", "عکس WebP را در همین ابزار انتخاب کن و فرمت خروجی را JPG یا PNG بگذار؛ مرورگر آن را باز می‌کند و در فرمت دلخواه ذخیره می‌کند."),
        ("چطور عکس را به WebP تبدیل کنم؟", "WebP را به‌عنوان خروجی انتخاب کن. اگر مرورگرت ذخیره‌ی WebP را پشتیبانی نکند، پیام خطا می‌بینی و باید JPG یا PNG را انتخاب کنی."),
        ("کیفیت بعد از تبدیل کم می‌شود؟", "PNG بدون افت است. JPG و WebP فشرده‌اند؛ با کیفیت ۸۵ تا ۹۵ درصد افت قابل‌دیدی نیست."),
        ("عکس‌هایم آپلود می‌شوند؟", "نه؛ تبدیل در مرورگر خودت انجام می‌شود."),
    ],
    related=["compress-image", "resize-image", "remove-image-metadata", "favicon-generator"],
    howto="تبدیل فرمت عکس به PNG، JPG یا WebP", feats=["تبدیل PNG، JPG و WebP", "ورودی GIF، BMP، AVIF و SVG", "رنگ زمینه برای شفافیت", "چند عکس همزمان", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۴. برش
STAGE = '<div class="stage" id="stage"><div class="sin" id="sin"><div class="sel" id="sel"><i class="hd" data-h="nw"></i><i class="hd" data-h="n"></i><i class="hd" data-h="ne"></i><i class="hd" data-h="e"></i><i class="hd" data-h="se"></i><i class="hd" data-h="s"></i><i class="hd" data-h="sw"></i><i class="hd" data-h="w"></i></div></div></div>'
tool(
    slug="crop-image", icon="✂️", short="برش عکس", js="crop-image",
    title="برش عکس آنلاین رایگان | کراپ عکس با نسبت ۱:۱، ۳×۴ و ۱۶:۹",
    og="برش عکس آنلاین (کراپ)",
    desc="عکس را آنلاین و رایگان برش بده: کادر قابل‌کشیدن، نسبت‌های آماده (۱:۱، ۴:۳، ۳:۴، ۱۶:۹، ۹:۱۶)، چرخاندن و ورودی دقیق پیکسلی. بدون آپلود و روی گوشی هم کار می‌کند.",
    h1="برش عکس آنلاین (کراپ)؛ با کادر قابل‌کشیدن و نسبت آماده",
    lead="بخش دلخواه عکس را با کشیدن کادر برش بزن؛ نسبت مربع، ۳×۴ و ۱۶:۹ آماده است و اندازه را هم می‌توانی دقیق بنویسی.",
    quick="برای برش عکس، فایل را بده، کادر را با کشیدن جابه‌جا کن و با دستگیره‌ها اندازه‌اش را تنظیم کن؛ اگر نسبت مشخصی می‌خواهی (مثل ۱:۱) آن را انتخاب کن و «برش و دانلود» را بزن.",
    short_desc="با کادر قابل‌کشیدن و نسبت آماده، بخش دلخواه عکس را ببر.",
    audience="مناسب: عکس پروفایل، عکس ۳×۴، پست اینستاگرام و حذف حاشیه",
    maker=f'''{IMG_DROP(False)}<ul class="flist" id="list" hidden></ul><p class="muted" id="info" aria-live="polite"></p>
<div id="opts" hidden>
<div class="opts"><div><label for="preset">آماده</label><select id="preset"><option value="">—</option><option value="300x400">عکس پرسنلی ۳×۴ برای سامانه (۳۰۰×۴۰۰)</option><option value="600x800">عکس پرسنلی ۳×۴ باکیفیت (۶۰۰×۸۰۰)</option></select></div>
<div><label for="ow">اندازه‌ی خروجی (عرض × ارتفاع، اختیاری)</label><div style="display:flex;gap:6px"><input id="ow" inputmode="numeric" dir="ltr" autocomplete="off"><input id="oh" inputmode="numeric" dir="ltr" aria-label="ارتفاع خروجی" autocomplete="off"></div></div>
<div><label for="maxkb">سقف حجم (کیلوبایت، اختیاری)</label><input id="maxkb" inputmode="numeric" dir="ltr" autocomplete="off"></div></div>
<div class="opts"><div><label for="ratio">نسبت کادر</label><select id="ratio"><option value="free">آزاد</option><option value="1:1">۱:۱ (مربع)</option><option value="4:3">۴:۳</option><option value="3:4">۳:۴ (عکس پرسنلی)</option><option value="3:2">۳:۲</option><option value="2:3">۲:۳</option><option value="16:9">۱۶:۹ (افقی)</option><option value="9:16">۹:۱۶ (استوری)</option></select></div>
{FMT3("fmt","jpg")}{Q()}<div><label for="outname">نام فایل خروجی</label><input id="outname" value="cropped" maxlength="80" autocomplete="off"></div></div>
{STAGE}
<p class="muted" id="info2" aria-live="polite"></p>
<div class="opts4"><div><label for="in-x">X</label><input id="in-x" inputmode="numeric" dir="ltr"></div><div><label for="in-y">Y</label><input id="in-y" inputmode="numeric" dir="ltr"></div><div><label for="in-w">عرض</label><input id="in-w" inputmode="numeric" dir="ltr"></div><div><label for="in-h">ارتفاع</label><input id="in-h" inputmode="numeric" dir="ltr"></div></div>
<div class="btns"><button type="button" class="alt" id="rl">↺ چرخش به چپ</button><button type="button" class="alt" id="rr">↻ چرخش به راست</button><button type="button" class="alt" id="all">انتخاب کل عکس</button></div>
<div class="opts"><div><label for="angle">صاف‌کردن کجی: <span id="anglev"></span></label><input id="angle" type="range" min="-15" max="15" step="0.5" value="0"></div></div>
<div class="btns"><span class="muted">بخش داخل کادر:</span><button type="button" class="alt" id="cover" data-nogate>⬛ بپوشان</button><button type="button" class="alt" id="pixel" data-nogate>▦ شطرنجی کن</button><button type="button" class="alt" id="undo" data-nogate disabled>↩ بازگشت</button></div>
<div class="btns"><label for="psize">برای چاپ عکس پرسنلی:</label><select id="psize" style="width:auto"><option value="3x4">۳×۴ سانتی‌متر</option><option value="4x6">۴×۶ سانتی‌متر</option></select><button type="button" class="alt" id="sheet" data-nogate>🖨 برگه‌ی ۱۰×۱۵</button></div></div>
<div class="btns"><button id="run" data-run disabled>✂️ برش و دانلود</button>{CANCEL}</div>
{FOOT}''',
    steps=["عکس را انتخاب کن؛ کادر برش روی آن می‌آید.", "کادر را بکش و با دستگیره‌های گوشه و کناره‌ها اندازه‌اش را تنظیم کن؛ در صورت نیاز نسبت آماده را انتخاب کن.", "برای عکس پرسنلی، «آماده» را انتخاب و اندازه و سقف حجم را طبق راهنمای سامانه تنظیم کن؛ بعد «برش و دانلود» را بزن."],
    sections=[
        ("این ابزار به چه کاری می‌آید؟", "<ul><li>برش مربعی برای عکس پروفایل و پست اینستاگرام</li><li>درآوردن عکس ۳×۴ از یک عکس بزرگ‌تر برای فرم‌ها</li><li>حذف حاشیه، تاریخ یا بخش‌های اضافه‌ی عکس و اسکرین‌شات</li><li>چرخاندن عکس خوابیده و برش هم‌زمان</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>خروجی با اندازه‌ی واقعی همان بخش از عکس اصلی ساخته می‌شود؛ پیکسل‌ها دست نمی‌خورند و تصویر محو نمی‌شود.</li><li>روی گوشی کادر را با انگشت بکش؛ برای دقت بیشتر از ورودی‌های X، Y، عرض و ارتفاع استفاده کن.</li><li>برای تغییر اندازه‌ی بخش برش‌خورده از <a href=\"/tools/image/resize-image\">تغییر اندازه‌ی عکس</a> کمک بگیر.</li><li>عکس‌های بسیار بزرگ (بیش از ۱۶ میلیون پیکسل) پیش از برش کمی کوچک می‌شوند.</li></ul>"),
    ],
    faq=[
        ("چطور عکس را مربعی برش بدهم؟", "نسبت «۱:۱» را انتخاب کن؛ کادر مربع می‌شود و با کشیدن آن بخش دلخواه را می‌گیری."),
        ("چطور عکس ۳×۴ بسازم؟", "نسبت «۳:۴» را انتخاب کن و کادر را روی صورت قرار بده. اگر اندازه‌ی مشخصی (مثل ۳۰۰×۴۰۰) لازم است، بعد از برش از ابزار تغییر اندازه استفاده کن."),
        ("می‌شود عکس را بچرخانم و برش بدهم؟", "بله؛ دکمه‌های چرخش ۹۰ درجه‌ای هست و بعد از چرخاندن کادر دوباره تنظیم می‌شود."),
        ("بعد از برش کیفیت کم می‌شود؟", "پیکسل‌ها همان‌طور که هستند برداشته می‌شوند. در JPG و WebP با ذخیره‌ی دوباره، فشرده‌سازی جدیدی انجام می‌شود که با تنظیم کیفیت کنترلش می‌کنی؛ PNG بدون افت است."),
        ("عکسم به سرور می‌رود؟", "نه؛ همه‌چیز در مرورگر خودت اجرا می‌شود."),
    ],
    related=["resize-image", "round-image-corners", "photo-collage-maker", "compress-image"],
    howto="برش عکس آنلاین", feats=["کادر برش قابل‌کشیدن", "نسبت‌های آماده", "ورودی دقیق پیکسلی", "چرخش ۹۰ درجه‌ای", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۵. گوشه‌گرد
tool(
    slug="round-image-corners", icon="⭕", short="گوشه‌گرد کردن عکس", js="round-image-corners",
    title="گرد کردن گوشه‌ی عکس و دایره‌ای کردن عکس آنلاین رایگان | PNG شفاف",
    og="گوشه‌گرد و دایره‌ای کردن عکس",
    desc="گوشه‌ی عکس را گرد کن یا عکس را دایره‌ای ببر؛ خروجی PNG یا WebP با زمینه‌ی شفاف. پیش‌نمایش زنده، چند عکس همزمان، آنلاین و بدون آپلود.",
    h1="گرد کردن گوشه‌ی عکس و دایره‌ای کردن عکس",
    lead="با یک نوار لغزنده گوشه‌ها را نرم کن، یا عکس را به شکل دایره دربیاور؛ خروجی با زمینه‌ی شفاف برای پروفایل، لوگو و طراحی.",
    quick="برای گرد کردن گوشه‌ی عکس، فایل را بده، میزان گردی را با نوار لغزنده تنظیم کن (یا «دایره» را بزن) و خروجی PNG را دانلود کن؛ زمینه‌ی گوشه‌ها شفاف می‌ماند.",
    short_desc="گوشه‌ی عکس را گرد کن یا آن را دایره‌ای ببر؛ با زمینه‌ی شفاف.",
    audience="مناسب: عکس پروفایل، لوگو، کارت معرفی و اسلاید",
    maker=f'''{IMG_DROP(True)}{LIST}
<div id="pvbox" class="pvwrap" hidden><canvas id="pv" class="pv checker" width="1" height="1" aria-label="پیش‌نمایش"></canvas></div>
<div class="opts"><div><label for="rad">گردی گوشه‌ها: <span id="radv"></span></label><input id="rad" type="range" min="0" max="50" value="15"></div>
{FMT3("fmt","png")}{Q()}
<div id="g-bg"><label for="bg">رنگ زمینه</label><input id="bg" type="color" value="#ffffff"></div>
<div><label for="bw">ضخامت حاشیه: <span id="bwv"></span></label><input id="bw" type="range" min="0" max="10" step="0.5" value="0"></div><div><label for="bc">رنگ حاشیه</label><input id="bc" type="color" value="#2563eb"></div></div>
<div class="inline"><label><input type="checkbox" id="circle"> دایره‌ای (برش مربع از وسط عکس)</label><label><input type="checkbox" id="transp" checked> زمینه‌ی شفاف (PNG/WebP)</label></div>
<div class="btns"><button id="run" data-run disabled>⭕ ساخت و دانلود</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس یا عکس‌ها را انتخاب کن؛ پیش‌نمایش اولین عکس نشان داده می‌شود.", "گردی گوشه‌ها را تنظیم کن یا «دایره‌ای» را بزن و فرمت را (PNG برای شفافیت) انتخاب کن.", "«ساخت و دانلود» را بزن."],
    sections=[
        ("این ابزار به چه کاری می‌آید؟", "<ul><li>ساخت عکس پروفایل گرد برای شبکه‌های اجتماعی، سایت و پیام‌رسان</li><li>گوشه‌گرد کردن لوگو، اسکرین‌شات و عکس محصول برای اسلاید و طراحی</li><li>ساخت عکس مدرن و نرم برای کارت معرفی و وب‌سایت</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>برای زمینه‌ی شفاف، خروجی را PNG یا WebP بگذار؛ JPG شفافیت ندارد و گوشه‌ها با رنگ زمینه پر می‌شوند.</li><li>در حالت دایره، عکس از وسط مربع می‌شود تا دایره‌ی کامل بسازد؛ اگر کادر دیگری می‌خواهی ابتدا <a href=\"/tools/image/crop-image\">برش عکس</a> را انجام بده.</li><li>گردی ۵۰٪ در عکس مستطیلی شکل کپسولی می‌دهد.</li></ul>"),
    ],
    faq=[
        ("چطور گوشه‌ی عکس را گرد کنم؟", "عکس را بده و نوار گردی را بکش تا پیش‌نمایش را بپسندی؛ سپس «ساخت و دانلود» را بزن."),
        ("چطور عکس را دایره‌ای کنم؟", "گزینه‌ی «دایره‌ای» را تیک بزن؛ عکس از وسط مربع و به شکل دایره بریده می‌شود."),
        ("چرا گوشه‌ها شفاف نیست؟", "احتمالاً JPG انتخاب شده یا «زمینه‌ی شفاف» خاموش است. PNG یا WebP را انتخاب کن و گزینه‌ی شفافیت را روشن بگذار."),
        ("می‌شود چند عکس را با یک تنظیم گرد کرد؟", "بله؛ همه‌ی عکس‌ها با همان گردی ساخته می‌شوند و در یک ZIP می‌آیند."),
        ("عکسم آپلود می‌شود؟", "نه؛ پردازش در مرورگر تو انجام می‌شود."),
    ],
    related=["crop-image", "resize-image", "favicon-generator", "convert-image"],
    howto="گرد کردن گوشه‌ی عکس", feats=["گوشه‌گرد با نوار لغزنده", "عکس دایره‌ای", "خروجی PNG و WebP شفاف", "پیش‌نمایش زنده", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۶. حذف متادیتا
tool(
    slug="remove-image-metadata", icon="🧹", short="حذف متادیتای عکس", js="remove-image-metadata",
    title="حذف متادیتای عکس و موقعیت مکانی (EXIF) آنلاین رایگان | بدون افت کیفیت",
    og="حذف متادیتا و EXIF عکس",
    desc="اطلاعات پنهان عکس (موقعیت GPS، مدل گوشی، تاریخ و XMP) را ببین و پاک کن؛ بدون افت کیفیت برای JPG، PNG و WebP. آنلاین، رایگان و بدون آپلود عکس.",
    h1="حذف متادیتای عکس؛ پاک کردن EXIF و موقعیت مکانی",
    lead="ببین عکس چه اطلاعات پنهانی دارد (مکان، دستگاه، زمان) و پیش از انتشار آن را بدون افت کیفیت پاک کن.",
    quick="برای حذف متادیتا، عکس‌ها را انتخاب کن؛ اطلاعات پیدا‌شده (مثل GPS) نشان داده می‌شود. «حذف متادیتا» را بزن تا فایل پاک‌شده با همان کیفیت اصلی دانلود شود.",
    short_desc="موقعیت GPS، مدل دستگاه و EXIF عکس را ببین و بدون افت کیفیت پاک کن.",
    audience="مناسب: انتشار عکس در شبکه‌های اجتماعی، فروش آنلاین و حفظ حریم خصوصی",
    maker=f'''{IMG_DROP(True)}{LIST}
<div class="opts"><div><label for="method">روش پاک‌سازی</label><select id="method"><option value="lossless">برداشتن متادیتا از خود فایل (بدون افت کیفیت)</option><option value="canvas">بازسازی کامل عکس (کیفیت کمی تغییر می‌کند)</option></select></div>{Q()}</div>
<div id="g-lossless" class="inline"><label><input type="checkbox" id="orient" checked> حفظ جهت عکس (تا عکس‌های عمودی خوابیده نشوند)</label><label><input type="checkbox" id="icc"> پروفایل رنگ (ICC) هم حذف شود</label></div>
<div class="btns"><button id="run" data-run disabled>🧹 حذف متادیتا</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس‌ها را انتخاب کن؛ زیر هر عکس می‌بینی چه اطلاعات پنهانی دارد.", "روش پاک‌سازی را انتخاب کن؛ پیش‌فرض بدون افت کیفیت است.", "«حذف متادیتا» را بزن و فایل‌های پاک‌شده را دانلود کن؛ وضعیت هر فایل بعد از حذف دوباره بررسی می‌شود."],
    sections=[
        ("متادیتای عکس چیست و چرا باید پاک شود؟", "<p>هر عکسی که با گوشی یا دوربین می‌گیری معمولاً علاوه بر تصویر، داده‌هایی همراه دارد: موقعیت جغرافیایی دقیق (GPS)، مدل گوشی، تاریخ و ساعت، نرم‌افزار ویرایش و گاهی نام صاحب. با انتشار عکس، این اطلاعات هم می‌تواند منتشر شود؛ مثلاً آدرس خانه‌ات از روی عکسی که برای فروش یک وسیله گرفته‌ای. بعضی پیام‌رسان‌ها و شبکه‌های اجتماعی خودشان آن را پاک می‌کنند ولی ایمیل، وب‌سایت و بسیاری از سرویس‌های ابری نه.</p>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>روش اول (بدون بازسازی) بخش‌های EXIF، XMP، IPTC و توضیحات را مستقیماً از فایل JPEG، PNG و WebP برمی‌دارد و پیکسل‌ها دست نمی‌خورند.</li><li>بعد از حذف، فایل دوباره خوانده می‌شود تا مطمئن شوی چیزی از GPS و دستگاه نمانده است.</li><li>GIF و فرمت‌های دیگر به PNG بازسازی می‌شوند (انیمیشن GIF ثابت می‌شود).</li><li>ابزار فقط ابرداده‌ی داخل فایل را پاک می‌کند؛ نام فایل و محتوای دیده‌شده‌ی عکس (مثل تابلو و پلاک) را تغییر نمی‌دهد.</li></ul>"),
    ],
    faq=[
        ("چطور موقعیت مکانی را از عکس پاک کنم؟", "عکس را در ابزار بده؛ اگر GPS داشته باشد با مختصات نشان داده می‌شود. «حذف متادیتا» را بزن و فایل جدید را به‌جای اصل منتشر کن."),
        ("EXIF چیست؟", "EXIF بخشی از فایل عکس است که اطلاعات عکس‌برداری (دستگاه، زمان، تنظیمات دوربین و مکان) را نگه می‌دارد."),
        ("حذف متادیتا کیفیت عکس را کم می‌کند؟", "در روش پیش‌فرض نه؛ فقط بخش‌های اطلاعاتی برداشته می‌شود و پیکسل‌ها همان می‌مانند. در روش «بازسازی کامل» عکس دوباره ذخیره می‌شود و ممکن است کمی تغییر کند."),
        ("چرا بعد از حذف، عکس عمودی خوابیده نشد؟", "گزینه‌ی «حفظ جهت عکس» جهت چرخش را در یک برچسب کوچک نگه می‌دارد تا عکس درست نمایش داده شود و هیچ اطلاعات دیگری همراهش نیست."),
        ("آیا عکسم آپلود می‌شود؟", "نه؛ خواندن و پاک‌سازی در مرورگر انجام می‌شود، که برای عکسی که اطلاعات حساس دارد مهم است."),
    ],
    related=["compress-image", "convert-image", "resize-image", "crop-image"],
    howto="حذف متادیتا و موقعیت مکانی از عکس", feats=["نمایش GPS و EXIF", "حذف بدون افت کیفیت", "JPG، PNG و WebP", "بررسی بعد از حذف", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۷. QR
tool(
    slug="qr-code-generator", icon="🔳", short="ساخت QR کد", js="qr-code-generator",
    title="ساخت QR کد رایگان | کیو آر کد لینک، وای‌فای، واتساپ و کارت ویزیت",
    og="ساخت QR کد آنلاین و رایگان",
    desc="QR کد رایگان بساز: لینک، متن، Wi-Fi، واتساپ، تلفن، ایمیل و کارت ویزیت. رنگ و اندازه دلخواه، افزودن لوگو، دانلود PNG و SVG. بدون ثبت‌نام و محدودیت اسکن.",
    h1="ساخت QR کد رایگان؛ لینک، وای‌فای، واتساپ و کارت ویزیت",
    lead="متن یا لینکت را بنویس تا همان لحظه کیو‌آر کد بسازد؛ با رنگ و لوگوی دلخواه و دانلود PNG یا SVG. QR کدها دائمی‌اند و محدودیت اسکن ندارند.",
    quick="برای ساخت QR کد، نوع آن را انتخاب کن (لینک، Wi-Fi، واتساپ…)، متن را بنویس و PNG یا SVG را دانلود کن. کد همان لحظه ساخته می‌شود و هیچ‌چیز ذخیره نمی‌شود.",
    short_desc="QR کد لینک، Wi-Fi، واتساپ و کارت ویزیت با رنگ و لوگو؛ خروجی PNG و SVG.",
    audience="مناسب: منو و کارت ویزیت، پوستر، معرفی وای‌فای و لینک شبکه‌های اجتماعی",
    maker=f'''<div id="box">
<div class="opts"><div><label for="type">نوع QR کد</label><select id="type"><option value="text">لینک یا متن</option><option value="wifi">اتصال به Wi-Fi</option><option value="wa">پیام واتساپ</option><option value="tel">شماره‌ی تلفن</option><option value="sms">پیامک</option><option value="mail">ایمیل</option><option value="vcard">کارت ویزیت (مخاطب)</option></select></div></div>
<div id="g-text"><label for="txt">لینک یا متن</label><textarea id="txt" dir="auto" maxlength="1500" placeholder="https://pptsaz.ir">https://pptsaz.ir</textarea></div>
<div id="g-wifi" hidden><div class="opts"><div><label for="ssid">نام شبکه (SSID)</label><input id="ssid" dir="auto" autocomplete="off"></div><div><label for="wenc">نوع رمزگذاری</label><select id="wenc"><option value="WPA">WPA/WPA2/WPA3</option><option value="WEP">WEP</option><option value="nopass">بدون رمز</option></select></div><div id="g-wpass"><label for="wpass">رمز</label><input id="wpass" dir="auto" autocomplete="off"></div></div><label class="chk"><input type="checkbox" id="whid"> شبکه‌ی مخفی است</label></div>
<div id="g-wa" hidden><div class="opts"><div><label for="wa">شماره‌ی واتساپ</label><input id="wa" inputmode="tel" dir="ltr" placeholder="09123456789" autocomplete="off"></div><div><label for="wat">متن پیام (اختیاری)</label><input id="wat" dir="auto" autocomplete="off"></div></div></div>
<div id="g-tel" hidden><label for="tel">شماره‌ی تلفن</label><input id="tel" inputmode="tel" dir="ltr" placeholder="09123456789" autocomplete="off"></div>
<div id="g-sms" hidden><div class="opts"><div><label for="sms">شماره‌ی گیرنده</label><input id="sms" inputmode="tel" dir="ltr" autocomplete="off"></div><div><label for="smsb">متن پیامک</label><input id="smsb" dir="auto" autocomplete="off"></div></div></div>
<div id="g-mail" hidden><div class="opts"><div><label for="mail">ایمیل گیرنده</label><input id="mail" type="email" dir="ltr" autocomplete="off"></div><div><label for="msub">موضوع</label><input id="msub" dir="auto" autocomplete="off"></div></div><label for="mbody">متن ایمیل</label><textarea id="mbody" dir="auto" style="min-height:70px"></textarea></div>
<div id="g-vcard" hidden><div class="opts"><div><label for="vn">نام</label><input id="vn" autocomplete="off"></div><div><label for="vf">نام خانوادگی</label><input id="vf" autocomplete="off"></div><div><label for="vo">شرکت یا سازمان</label><input id="vo" autocomplete="off"></div><div><label for="vt">موبایل</label><input id="vt" inputmode="tel" dir="ltr" autocomplete="off"></div><div><label for="ve">ایمیل</label><input id="ve" type="email" dir="ltr" autocomplete="off"></div><div><label for="vu">وب‌سایت</label><input id="vu" dir="ltr" autocomplete="off"></div></div></div>
<div class="opts"><div><label for="cap">متن زیر QR (برای برگه‌ی چاپی، اختیاری)</label><input id="cap" maxlength="60" placeholder="مثلاً: برای اتصال به وای‌فای اسکن کنید" autocomplete="off"></div></div>
<div class="opts"><div><label for="size">اندازه‌ی خروجی PNG (پیکسل)</label><input id="size" inputmode="numeric" dir="ltr" value="1024"></div><div><label for="ecc">تصحیح خطا</label><select id="ecc"><option value="L">کم (L) — QR ساده‌تر</option><option value="M" selected>متوسط (M)</option><option value="Q">بالا (Q)</option><option value="H">خیلی بالا (H)</option></select></div><div><label for="quiet">حاشیه‌ی سفید (ماژول)</label><input id="quiet" inputmode="numeric" dir="ltr" value="4"></div>
{COLOR("fg", "#000000", "رنگ QR")}{COLOR("bg", "#ffffff", "رنگ زمینه")}</div>
<div class="inline"><label><input type="checkbox" id="transp"> زمینه‌ی شفاف</label><button type="button" class="alt" id="lchoose" onclick="document.getElementById('logo').click()" data-nogate data-noresume>🖼️ افزودن لوگو وسط QR</button><input class="sr" id="logo" type="file" accept="image/*" tabindex="-1" aria-label="لوگو"><span class="muted" id="lname"></span><button type="button" class="alt" id="lclear" hidden data-nogate>حذف لوگو</button></div>
<div class="opts"><div><label for="lsize">اندازه‌ی لوگو (٪ عرض QR)</label><input id="lsize" inputmode="numeric" dir="ltr" value="22"></div></div>
<div class="pvwrap"><canvas id="pv" class="pv" width="360" height="360" aria-label="پیش‌نمایش QR کد"></canvas><p class="muted" id="qinfo" aria-live="polite"></p><p class="warn" id="warn" role="status"></p></div>
<div class="btns" id="dls" style="justify-content:center"><button type="button" id="dl-png" data-nogate>⬇ دانلود PNG</button><button type="button" class="alt" id="dl-svg" data-nogate>⬇ دانلود SVG</button><button type="button" class="alt" id="dl-jpg" data-nogate>⬇ دانلود JPG</button></div></div>
{FOOT}''',
    steps=["نوع QR کد را انتخاب کن و لینک، متن یا اطلاعات را بنویس؛ پیش‌نمایش همان لحظه ساخته می‌شود.", "رنگ، اندازه و در صورت نیاز لوگو را تنظیم کن؛ برای چاپ، SVG بگیر.", "قبل از چاپ یا انتشار، QR را با گوشی اسکن کن تا مطمئن شوی درست است."],
    sections=[
        ("نوع‌های QR کد", "<ul><li><strong>لینک یا متن:</strong> آدرس سایت، صفحه‌ی اینستاگرام، موقعیت روی نقشه یا هر متن دلخواه.</li><li><strong>Wi-Fi:</strong> مهمان با اسکن، بدون تایپ رمز به شبکه وصل می‌شود.</li><li><strong>واتساپ:</strong> گفت‌وگوی مستقیم با شماره‌ی تو و متن آماده. شماره‌ی ایرانی را با ۰۹ بنویس؛ خودکار با کد ۹۸+ تبدیل می‌شود.</li><li><strong>تلفن، پیامک و ایمیل:</strong> با اسکن، شماره‌گیر یا ایمیل باز می‌شود.</li><li><strong>کارت ویزیت:</strong> مخاطب با نام، شماره و ایمیل مستقیم در گوشی ذخیره می‌شود.</li></ul>"),
        ("نکته‌ها برای QR خوانا", "<ul><li>رنگ QR باید تیره‌تر از زمینه باشد و تضاد کافی داشته باشد؛ ابزار هشدار می‌دهد.</li><li>حاشیه‌ی سفید دور QR را کم نکن؛ حداقل ۴ ماژول توصیه می‌شود.</li><li>با افزودن لوگو، تصحیح خطا خودکار روی بالاترین سطح می‌رود؛ لوگو را کوچک (زیر ۲۵٪) نگه دار.</li><li>متن کوتاه‌تر یعنی QR ساده‌تر و راحت‌تر اسکن‌شونده، مخصوصاً در چاپ کوچک.</li><li>QR کدی که اینجا می‌سازی ثابت (static) است: هیچ‌جا ثبت نمی‌شود، انقضا ندارد و تعداد اسکن آن محدود نیست.</li></ul>"),
    ],
    faq=[
        ("چطور QR کد لینک بسازم؟", "نوع «لینک یا متن» را انتخاب کن، آدرس کامل را با https:// بنویس و PNG یا SVG را دانلود کن."),
        ("چطور QR کد وای‌فای بسازم؟", "نوع «اتصال به Wi-Fi» را بزن، نام شبکه و رمز را بنویس و نوع رمزگذاری را انتخاب کن؛ مهمان‌ها با دوربین گوشی به شبکه وصل می‌شوند."),
        ("QR کد منقضی می‌شود یا محدودیت اسکن دارد؟", "نه؛ این QR کد ثابت است، اطلاعات داخل خود تصویر است و به سایت یا سرور ما وابسته نیست."),
        ("بهتر است PNG بگیرم یا SVG؟", "برای استفاده‌ی دیجیتال PNG کافی است. برای چاپ در اندازه‌های بزرگ مثل پوستر و بنر، SVG بگیر که با هر بزرگ‌نمایی تیز می‌ماند."),
        ("آیا اطلاعاتم ذخیره می‌شود؟", "نه؛ QR کد در مرورگر خودت ساخته می‌شود و متن یا رمز وای‌فای تو به سرور فرستاده نمی‌شود."),
    ],
    related=["favicon-generator", "photo-collage-maker", "resize-image", "image-color-palette"],
    howto="ساخت QR کد", feats=["QR لینک، متن، Wi-Fi و واتساپ", "کارت ویزیت vCard", "رنگ و لوگوی دلخواه", "خروجی PNG، SVG و JPG", "بدون محدودیت اسکن و ثبت‌نام"],
)

# ------------------------------------------------------------ ۸. پالت رنگ
tool(
    slug="image-color-palette", icon="🎨", short="استخراج پالت رنگ از عکس", js="image-color-palette",
    title="استخراج پالت رنگ از عکس آنلاین رایگان | کد رنگ HEX و RGB",
    og="استخراج پالت رنگ از عکس",
    desc="رنگ‌های اصلی عکس را آنلاین استخراج کن و کد HEX، RGB و HSL بگیر. قطره‌چکان برای انتخاب رنگ دقیق، خروجی CSS و تصویر پالت؛ رایگان و بدون آپلود.",
    h1="استخراج پالت رنگ از عکس؛ کد HEX، RGB و HSL",
    lead="رنگ‌های غالب عکس را پیدا کن و کد آماده‌ی آن‌ها را برای طراحی، اسلاید و وب بردار؛ با قطره‌چکان هر نقطه را هم انتخاب کن.",
    quick="برای استخراج رنگ از عکس، آن را انتخاب کن؛ پالت ۳ تا ۱۲ رنگی با کد HEX، RGB و HSL می‌آید. روی هر رنگ بزن تا کدش کپی شود، یا روی خود عکس بزن تا رنگ همان نقطه را بگیری.",
    short_desc="رنگ‌های اصلی عکس را با کد HEX، RGB و HSL استخراج کن.",
    audience="مناسب: طراح، دانشجو و کسی که برای اسلاید به رنگ‌های هماهنگ نیاز دارد",
    maker=f'''{IMG_DROP(False)}<ul class="flist" id="list" hidden></ul><p class="muted" id="info" aria-live="polite"></p>
<div id="opts" hidden>
<div class="pvwrap"><canvas id="pv" class="pv" width="1" height="1" style="cursor:crosshair" aria-label="عکس؛ برای انتخاب رنگ کلیک کن"></canvas><p class="muted">برای برداشتن رنگ دقیق یک نقطه، روی عکس کلیک کن.</p></div>
<div class="opts"><div><label for="count">تعداد رنگ‌ها</label><select id="count"><option>3</option><option>4</option><option>5</option><option selected>6</option><option>8</option><option>10</option><option>12</option></select></div></div>
<div class="pal" id="pal" aria-label="پالت رنگ"></div>
<p><strong>ترکیب‌های خوانا برای اسلاید</strong> <span class="muted">(زمینه و نوشته با تضاد کافی؛ بزن تا کپی شود)</span></p><div class="btns" id="pairs"></div>
<div class="btns"><button type="button" class="alt" id="cp-hex" data-nogate>کپی همه‌ی HEXها</button><button type="button" class="alt" id="cp-css" data-nogate>کپی CSS</button><button type="button" class="alt" id="cp-json" data-nogate>کپی JSON</button><button type="button" class="alt" id="dl-img" data-nogate>⬇ دانلود تصویر پالت</button></div>
<label for="code">کد CSS</label><textarea id="code" class="codebox" readonly></textarea></div>
<div class="btns"><button id="run" data-run disabled>🔄 استخراج دوباره</button></div>
{FOOT}''',
    steps=["عکس را انتخاب کن.", "تعداد رنگ‌ها را تعیین کن؛ پالت مرتب‌شده از رنگ پرتکرار به کم‌تکرار می‌آید.", "روی هر رنگ بزن تا کدش کپی شود، یا خروجی CSS و تصویر پالت را بگیر."],
    sections=[
        ("این ابزار به چه کاری می‌آید؟", "<ul><li>ساختن پالت رنگی هماهنگ برای اسلاید پاورپوینت بر اساس رنگ‌های لوگو یا عکس موضوع</li><li>برداشتن کد HEX و RGB رنگ‌های یک تصویر برای طراحی وب و گرافیک</li><li>پیدا‌کردن رنگ دقیق یک نقطه از عکس با قطره‌چکان</li><li>الهام‌گرفتن از رنگ‌های یک عکس برای برند، دکوراسیون و طراحی</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>پالت با خوشه‌بندی رنگ‌های عکس ساخته می‌شود؛ هر بار نتیجه برای یک عکس و تعداد یکسان ثابت است.</li><li>نام رنگ‌ها تقریبی است و برای راهنمایی است؛ کد HEX مرجع دقیق است.</li><li>رنگ نمایشگرها و ویرایش عکس روی کد اثر می‌گذارد؛ ممکن است با رنگ واقعی کمی فرق کند.</li><li>بخش‌های شفاف عکس در محاسبه نادیده گرفته می‌شود.</li></ul>"),
    ],
    faq=[
        ("چطور رنگ‌های یک عکس را پیدا کنم؟", "عکس را در ابزار بده؛ رنگ‌های اصلی با کد HEX، RGB و HSL نشان داده می‌شود. تعداد رنگ‌ها را از ۳ تا ۱۲ می‌توانی تغییر بدهی."),
        ("چطور رنگ یک نقطه‌ی مشخص را بگیرم؟", "روی همان نقطه از عکس کلیک کن؛ رنگ آن نقطه به‌عنوان «رنگ انتخابی» کنار پالت اضافه می‌شود."),
        ("کد HEX چیست؟", "HEX کد شش‌رقمی رنگ است که با # شروع می‌شود، مثل #2563EB، و در CSS و بیشتر نرم‌افزارهای طراحی استفاده می‌شود."),
        ("می‌توانم پالت را در طراحی استفاده کنم؟", "بله؛ کد CSS، JSON و تصویر پالت آماده است. برای اسلاید، کد HEX را در رنگ‌های سفارشی پاورپوینت وارد کن."),
        ("عکسم آپلود می‌شود؟", "نه؛ استخراج رنگ در مرورگر انجام می‌شود."),
    ],
    related=["favicon-generator", "crop-image", "qr-code-generator", "convert-image"],
    howto="استخراج پالت رنگ از عکس", feats=["استخراج ۳ تا ۱۲ رنگ", "کد HEX، RGB و HSL", "قطره‌چکان روی عکس", "خروجی CSS و JSON", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۹. فاوآیکون
tool(
    slug="favicon-generator", icon="⭐", short="ساخت فاوآیکون", js="favicon-generator",
    title="ساخت فاوآیکون رایگان | ساخت favicon.ico و آیکون سایت از عکس یا متن",
    og="ساخت فاوآیکون (favicon) آنلاین",
    desc="فاوآیکون سایتت را بساز: از عکس، حرف یا ایموجی. خروجی favicon.ico، PNGهای ۱۶ تا ۵۱۲، apple-touch-icon، manifest و کد HTML در یک ZIP؛ رایگان و بدون آپلود.",
    h1="ساخت فاوآیکون (favicon.ico) از عکس، حرف یا ایموجی",
    lead="لوگو یا یک حرف را بده و بسته‌ی کامل آیکون سایت بگیر: favicon.ico، آیکون موبایل و اپ، manifest و کدی که باید در سایت بگذاری.",
    quick="برای ساخت فاوآیکون، عکس لوگو را بده یا یک حرف یا ایموجی بنویس، شکل و رنگ زمینه را تنظیم کن و «ساخت بسته‌ی فاوآیکون» را بزن؛ ZIP شامل favicon.ico و همه‌ی اندازه‌های لازم است.",
    short_desc="بسته‌ی کامل فاوآیکون (ICO، PNG، manifest) از عکس، حرف یا ایموجی.",
    audience="مناسب: صاحب سایت، وبلاگ، فروشگاه آنلاین و توسعه‌دهنده",
    maker=f'''<div id="box">
<div class="opts"><div><label for="mode">منبع آیکون</label><select id="mode"><option value="image">عکس یا لوگو</option><option value="text">حرف یا ایموجی</option></select></div></div>
<div id="g-img">{IMG_DROP(False)}<ul class="flist" id="list"></ul><p class="muted" id="info" aria-live="polite"></p></div>
<div id="g-txt" hidden><div class="opts"><div><label for="txt">حرف، کلمه‌ی کوتاه یا ایموجی (تا ۳ نویسه)</label><input id="txt" maxlength="6" value="پ" autocomplete="off"></div>{COLOR("fc", "#ffffff", "رنگ نوشته")}</div></div>
<div class="opts"><div><label for="shape">شکل آیکون</label><select id="shape"><option value="round">مربع گوشه‌گرد</option><option value="square">مربع</option><option value="circle">دایره</option></select></div>{COLOR("bg", "#2563eb", "رنگ زمینه")}
<div><label for="pad">حاشیه‌ی داخلی (٪)</label><input id="pad" inputmode="numeric" dir="ltr" value="8"></div>
<div id="g-fit"><label for="fit">جا دادن عکس</label><select id="fit"><option value="contain">کل عکس دیده شود</option><option value="cover">پر کردن (برش از وسط)</option></select></div>
<div><label for="appname">نام سایت (برای manifest)</label><input id="appname" placeholder="نام سایت من" autocomplete="off"></div></div>
<div class="inline"><label><input type="checkbox" id="transp"> زمینه‌ی شفاف (برای آیکون‌های ICO و PNG)</label></div></div>
<div id="dlbox" hidden>
<p class="muted">پیش‌نمایش در اندازه‌های ۱۶، ۳۲، ۴۸ و ۱۸۰:</p><div class="fav" id="favs"></div>
<div class="btns"><button id="run" data-run disabled>⭐ ساخت بسته‌ی فاوآیکون</button><button type="button" class="alt" id="cp-html" data-nogate>کپی کد HTML</button>{CANCEL}</div></div>
{FOOT}''',
    steps=["عکس لوگو را انتخاب کن، یا حالت «حرف یا ایموجی» را بزن و نوشته را بنویس.", "شکل، رنگ زمینه و حاشیه را تنظیم کن و پیش‌نمایش اندازه‌های کوچک را ببین.", "ZIP را دانلود کن، فایل‌ها را در ریشه‌ی سایت بگذار و کد HTML را در بخش head صفحه‌ها قرار بده."],
    sections=[
        ("داخل بسته چه فایل‌هایی هست؟", "<ul><li><code>favicon.ico</code> با سه اندازه‌ی ۱۶، ۳۲ و ۴۸ برای همه‌ی مرورگرها</li><li><code>favicon-16x16.png</code>، <code>favicon-32x32.png</code> و <code>favicon-48x48.png</code></li><li><code>apple-touch-icon.png</code> (۱۸۰×۱۸۰) برای افزودن سایت به صفحه‌ی اصلی آیفون و آیپد</li><li><code>icon-192.png</code>، <code>icon-512.png</code> و نسخه‌ی maskable برای اپ وب (PWA) و اندروید</li><li><code>site.webmanifest</code> و فایل <code>favicon-html.txt</code> شامل خطوط لازم برای head</li></ul>"),
        ("نکته‌ها برای فاوآیکون خوب", "<ul><li>فاوآیکون در ۱۶ پیکسل دیده می‌شود؛ طرح ساده، یک حرف یا یک شکل درشت بهتر از لوگوی پرجزئیات جواب می‌دهد.</li><li>برای آیکون‌های iOS و maskable، زمینه همیشه پر می‌شود چون این آیکون‌ها شفافیت را با رنگ تیره یا سفید جایگزین می‌کنند.</li><li>گوگل برای نمایش در نتایج، فاوآیکونی با ضلع مضرب ۴۸ پیکسل و آدرس ثابت را ترجیح می‌دهد؛ favicon.ico و PNG ۴۸ در بسته هست.</li><li>پس از جایگزینی، مرورگرها فاوآیکون را کش می‌کنند و ممکن است تغییر دیر دیده شود.</li></ul>"),
    ],
    faq=[
        ("فاوآیکون چیست؟", "فاوآیکون آیکون کوچکی است که کنار عنوان تب مرورگر، بوکمارک و نتایج جست‌وجو دیده می‌شود."),
        ("چطور فاوآیکون را در سایتم قرار بدهم؟", "فایل‌های ZIP را در ریشه‌ی سایت (کنار صفحه‌ی اصلی) آپلود کن و محتوای favicon-html.txt را در بخش head صفحه‌ها بگذار؛ دکمه‌ی «کپی کد HTML» هم همین را می‌دهد."),
        ("چه اندازه‌ای برای favicon.ico لازم است؟", "فایل ICO ما سه اندازه‌ی ۱۶، ۳۲ و ۴۸ دارد که برای مرورگرها و موتورهای جست‌وجو کافی است."),
        ("می‌شود با یک حرف فارسی یا ایموجی فاوآیکون ساخت؟", "بله؛ حالت «حرف یا ایموجی» را انتخاب کن. حرف با فونت وزیرمتن و ایموجی با فونت ایموجی دستگاهت کشیده می‌شود."),
        ("آیا لوگوی من آپلود می‌شود؟", "نه؛ ساخت آیکون‌ها و فشرده‌سازی ZIP در مرورگر خودت انجام می‌شود."),
    ],
    related=["round-image-corners", "resize-image", "convert-image", "qr-code-generator"],
    howto="ساخت فاوآیکون برای وب‌سایت", feats=["favicon.ico سه‌اندازه‌ای", "PNG ۱۶ تا ۵۱۲", "apple-touch-icon و maskable", "site.webmanifest و کد HTML", "پردازش در مرورگر بدون آپلود"],
)

# ------------------------------------------------------------ ۱۰. کلاژ
tool(
    slug="photo-collage-maker", icon="🧩", short="ساخت کلاژ عکس", js="photo-collage-maker",
    title="ساخت کلاژ عکس آنلاین رایگان | ترکیب چند عکس در یک تصویر",
    og="ساخت کلاژ عکس آنلاین",
    desc="چند عکس را در یک کلاژ ترکیب کن: چیدمان‌های آماده، اندازه‌ی پست و استوری اینستاگرام، فاصله، گوشه‌گرد و رنگ زمینه. آنلاین، رایگان و بدون آپلود.",
    h1="ساخت کلاژ عکس؛ ترکیب چند عکس در یک تصویر",
    lead="تا ۱۲ عکس را بده، چیدمان را انتخاب کن و کلاژ آماده‌ی پست، استوری یا چاپ را بگیر؛ با پیش‌نمایش زنده.",
    quick="برای ساخت کلاژ، عکس‌ها را انتخاب کن، با ↑ و ↓ ترتیب را بچین، چیدمان و اندازه را انتخاب کن (مثلاً ۱۰۸۰×۱۳۵۰ برای اینستاگرام) و «ساخت کلاژ» را بزن.",
    short_desc="چند عکس را با چیدمان آماده، فاصله و گوشه‌گرد در یک تصویر ترکیب کن.",
    audience="مناسب: پست و استوری اینستاگرام، آلبوم خاطره و عکس محصول",
    maker=f'''{IMG_DROP(True)}{LIST}
<div id="pvbox" class="pvwrap" hidden><canvas id="pv" class="pv" width="1" height="1" aria-label="پیش‌نمایش کلاژ"></canvas></div>
<div class="opts"><div><label for="layout">چیدمان</label><select id="layout"></select></div>
<div><label for="size">اندازه‌ی کلاژ</label><select id="size"><option value="sq">۱۰۸۰×۱۰۸۰ — پست مربع</option><option value="p45">۱۰۸۰×۱۳۵۰ — پست عمودی (۴:۵)</option><option value="st">۱۰۸۰×۱۹۲۰ — استوری</option><option value="ls">۱۹۲۰×۱۰۸۰ — افقی</option><option value="a4">۱۶۵۴×۲۳۳۹ — A4 (چاپ)</option><option value="custom">اندازه‌ی دلخواه</option></select></div>
<div id="g-custom" hidden><label for="cw">عرض × ارتفاع</label><div style="display:flex;gap:6px"><input id="cw" inputmode="numeric" dir="ltr" value="1080"><input id="ch" inputmode="numeric" dir="ltr" value="1080"></div></div>
<div><label for="tags">برچسب روی هر عکس (برای شکل مقاله)</label><select id="tags"><option value="">ندارد</option><option value="fa">الف، ب، ج</option><option value="num">۱، ۲، ۳</option><option value="en">a, b, c</option></select></div>
<div><label for="fit">جا دادن عکس‌ها</label><select id="fit"><option value="cover">پر کردن قاب (برش از وسط)</option><option value="contain">کل عکس دیده شود</option></select></div>
<div><label for="gap">فاصله‌ی بین عکس‌ها: <span id="gapv"></span></label><input id="gap" type="range" min="0" max="60" value="12"></div>
<div><label for="margin">حاشیه‌ی بیرونی: <span id="marv"></span></label><input id="margin" type="range" min="0" max="100" value="12"></div>
<div><label for="rad">گردی گوشه‌ها: <span id="radv"></span></label><input id="rad" type="range" min="0" max="100" value="0"></div>
{COLOR("bg", "#ffffff", "رنگ زمینه")}{FMT3("fmt","jpg")}{Q()}<div><label for="outname">نام فایل</label><input id="outname" value="collage" maxlength="80" autocomplete="off"></div></div>
<div class="btns"><button id="run" data-run disabled>🧩 ساخت کلاژ</button>{CLEAR}{CANCEL}</div>
{FOOT}''',
    steps=["عکس‌ها را اضافه کن (تا ۱۲ عکس) و با ↑ و ↓ ترتیبشان را بچین.", "چیدمان، اندازه، فاصله، گردی گوشه‌ها و رنگ زمینه را انتخاب کن؛ پیش‌نمایش زنده است.", "«ساخت کلاژ» را بزن و تصویر نهایی را دانلود کن."],
    sections=[
        ("چیدمان‌های موجود", "<ul><li><strong>شبکه‌ای:</strong> عکس‌ها در سطر و ستون‌های برابر؛ تعداد ستون با شکل کلاژ تنظیم می‌شود.</li><li><strong>کنار هم یا زیر هم:</strong> نوار افقی یا عمودی؛ مناسب پیش و پس از یا مراحل یک کار.</li><li><strong>یک عکس بزرگ + بقیه:</strong> عکس اول بزرگ‌تر است و بقیه کنارش یا زیرش می‌آیند؛ مناسب عکس اصلی و جزئیات.</li></ul>"),
        ("نکته‌ها و محدودیت‌ها", "<ul><li>حداکثر ۱۲ عکس برای هر کلاژ، تا مرورگر و گوشی کم‌حافظه به مشکل نخورد.</li><li>عکس اول فهرست در چیدمان «یک عکس بزرگ» بزرگ‌ترین قاب را می‌گیرد؛ با ↑ جابه‌جایش کن.</li><li>با «پر کردن قاب»، قسمتی از لبه‌ی عکس‌ها بریده می‌شود؛ اگر می‌خواهی کل عکس دیده شود «کل عکس دیده شود» را انتخاب کن.</li><li>برای کوچک‌کردن حجم کلاژ، خروجی JPG با کیفیت ۸۰ تا ۸۵ را انتخاب کن یا بعد از ساخت از <a href=\"/tools/image/compress-image\">کم‌حجم کردن عکس</a> استفاده کن.</li></ul>"),
    ],
    faq=[
        ("چطور چند عکس را در یک عکس ترکیب کنم؟", "عکس‌ها را در ابزار اضافه کن، چیدمان را انتخاب کن و «ساخت کلاژ» را بزن؛ یک تصویر واحد می‌گیری."),
        ("برای اینستاگرام چه اندازه‌ای انتخاب کنم؟", "برای پست مربع ۱۰۸۰×۱۰۸۰، برای پست عمودی ۱۰۸۰×۱۳۵۰ و برای استوری ۱۰۸۰×۱۹۲۰ را انتخاب کن."),
        ("می‌شود ترتیب عکس‌ها را عوض کنم؟", "بله؛ با دکمه‌های ↑ و ↓ کنار هر عکس جایش را عوض کن و پیش‌نمایش بلافاصله به‌روز می‌شود."),
        ("چند عکس را می‌شود در یک کلاژ گذاشت؟", "تا ۱۲ عکس."),
        ("آیا عکس‌هایم آپلود می‌شوند؟", "نه؛ کلاژ در مرورگر خودت ساخته می‌شود."),
    ],
    related=["resize-image", "crop-image", "round-image-corners", "compress-image"],
    howto="ساخت کلاژ عکس آنلاین", feats=["چیدمان‌های آماده", "اندازه‌ی پست و استوری", "فاصله و گوشه‌گرد", "تا ۱۲ عکس", "پردازش در مرورگر بدون آپلود"],
)
