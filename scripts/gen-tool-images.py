#!/usr/bin/env python3
"""تصویرهای صفحه‌های ابزارهای رایگان (public/tools/**/*.html) و درج آن‌ها در همان صفحه‌ها.

برای هر صفحه: PNG ۱۲۰۰×۶۳۰ (og:image، twitter:image و داده‌ی ساخت‌یافته) و برای هر ابزار یک WebP «مراحل کار» زیر بخش «چطور استفاده کنم؟».
اجرا (از ریشه‌ی پروژه):  python3 scripts/gen-tool-images.py
برای ساخت تصویر فقط بخشی از صفحه‌ها:  --only <پیشوند> (مثل proposal یا index؛ قابل تکرار)
بعد از هر بار اجرای gen-*-tools.py دوباره اجرا شود (تولیدکننده‌ها صفحه را از نو می‌سازند). اجرای تکراری بی‌خطر است.
نیازمندی‌ها: playwright (با chromium)، Pillow و یک قلم ایموجی رنگی. فقط درج در HTML بدون ساخت تصویر:  --inject-only
"""
import html, importlib.util, io, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("seoimg", HERE / "gen-seo-images.py")
S = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(S)  # قالب‌ها، رنگ‌ها و تصویر مراحل؛ بخش main اجرا نمی‌شود

PUB = S.PUB
OUT = PUB / "img" / "tools"
SITE = "https://pptsaz.ir"
CATS = {"": ("ابزارهای رایگان", "🧰"), "pdf": ("ابزارهای PDF", "📄"), "image": ("ابزارهای عکس", "🖼️"), "office": ("ابزارهای آفیس", "📂"),
        "persian": ("ابزارهای متن فارسی", "🔤"), "presenter": ("ابزارهای ارائه‌دهنده", "🎤"), "audio": ("ابزارهای صدا", "🎧"), "thesis": ("ابزارهای پایان‌نامه", "🎓"), "proposal": ("ابزارهای پروپوزال", "📝"), "research": ("ابزارهای مقاله و منابع", "📚"), "stats": ("ابزارهای آمار پژوهش", "📊"), "charts": ("ابزارهای نمودار و جدول", "📈"), "files": ("ابزارهای فایل‌های پژوهشی", "🗂️"), "teacher": ("ابزارهای معلم و مدرسه", "🏫"), "business": ("ابزارهای اداری و دفتری", "🏢"), "finance": ("ابزارهای کسب‌وکار و مالی", "💼"), "validation": ("ابزارهای هویت و اعتبارسنجی", "🪪"), "calendar": ("ابزارهای زمان و تقویم", "📅"), "seo": ("ابزارهای وب‌مستر و سئو", "🔍"), "dev": ("ابزارهای توسعه‌دهنده و امنیت", "🔐"), "media": ("ابزارهای تصویر و صدا", "🎬")}


def text(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


def key_of(p):
    """public/tools/pdf/merge-pdf.html ← pdf/merge-pdf ؛ صفحه‌ی دسته‌ها ← pdf/index"""
    return p.relative_to(PUB / "tools").with_suffix("").as_posix()


def icons(pages):
    """ایموجی هر ابزار از کارت‌های صفحه‌های دسته."""
    found = {}
    for p in pages:
        for icon, href in re.findall(r'<span class="ic"[^>]*>([^<]+)</span><h[23]><a href="/tools/([^"]+)"', p.read_text(encoding="utf-8")):
            found.setdefault(href, icon)
    return found


def hero_html(label, title, sub, icon, theme):
    size = 56 if len(title) <= 34 else 48 if len(title) <= 52 else 42
    css = S.BASE_CSS + S.theme_vars(theme, 1200, 630) + f"""
h1{{font-size:{size}px}}.sub{{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}}
.art{{flex:none;width:370px;align-self:center;height:420px;position:relative}}
.art i{{position:absolute;inset:26px 8px 8px 34px;border-radius:40px;background:var(--p);opacity:.16;transform:rotate(-8deg)}}
.art div{{position:absolute;inset:18px;border-radius:40px;background:var(--cardbg);box-shadow:0 18px 50px rgba(15,30,60,.2);display:flex;align-items:center;justify-content:center;font-size:190px;font-family:'Noto Color Emoji',sans-serif;border-bottom:16px solid var(--p)}}
"""
    deco = '<div class="bgdeco"><i style="width:640px;height:640px;left:-210px;top:-290px;background:var(--deco1)"></i><i style="width:460px;height:460px;right:-130px;bottom:-250px;background:var(--deco2)"></i></div>'
    e = html.escape
    return (f'<!doctype html><meta charset=utf-8><style>{css}</style><body>{deco}<div class="wrap"><div class="txt"><span class="chip">{e(label)}</span>'
            f'<h1>{e(title)}</h1><p class="sub">{e(sub)}</p><div class="brand"><b>📊</b>پاورپوینت‌ساز فارسی<span class="u">pptsaz.ir</span></div></div>'
            f'<div class="art"><i></i><div>{e(icon)}</div></div></div></body>')


def read_page(p, icon_map):
    s = p.read_text(encoding="utf-8")
    key = key_of(p)
    cat = key.split("/")[0] if "/" in key else ""
    label, cat_icon = CATS.get(cat, CATS[""])
    title = text(re.search(r'<meta property="og:title" content="([^"]*)"', s).group(1))
    lead = re.search(r'<p class="lead">(.*?)</p>', s, re.S)
    how = re.search(r'<h2>چطور استفاده کنم؟</h2>\s*<ol[^>]*>(.*?)</ol>', s, re.S)
    steps = [text(x) for x in re.findall(r"<li[^>]*>(.*?)</li>", how.group(1), re.S)] if how else []
    return {"path": p, "key": key, "label": label, "title": title, "lead": text(lead.group(1)) if lead else "",
            "icon": icon_map.get(key, cat_icon), "steps": steps, "theme": S.theme_for(key)}


def inject(page):
    p, key = page["path"], page["key"]
    s = p.read_text(encoding="utf-8")
    url = f"{SITE}/img/tools/{key}.png"
    s = s.replace(f"{SITE}/og-image.png", url)
    s = re.sub(r'\n?<figure class="fig tool-fig">.*?</figure>', "", s, flags=re.S)
    if page["steps"]:
        alt = html.escape(f"مراحل کار با «{page['title']}»: " + "، ".join(x.rstrip(".") for x in page["steps"]))
        fig = (f'\n<figure class="fig tool-fig"><img src="/img/tools/{key}-steps.webp" width="1200" height="630" alt="{alt}" loading="lazy" decoding="async">'
               f'<figcaption>{html.escape(page["title"])}: مراحل کار</figcaption></figure>')
        s, n = re.subn(r'(<h2>چطور استفاده کنم؟</h2>\s*<ol[^>]*>.*?</ol>)', lambda m: m.group(1) + fig, s, count=1, flags=re.S)
        assert n == 1, key
    p.write_text(s, encoding="utf-8")


def main():
    files = sorted((PUB / "tools").rglob("*.html"))
    icon_map = icons(files)
    pages = [read_page(p, icon_map) for p in files]
    if "--inject-only" not in sys.argv:
        from PIL import Image
        from playwright.sync_api import sync_playwright
        OUT.mkdir(parents=True, exist_ok=True)
        tmp = OUT / "_tmp.html"
        with sync_playwright() as pw:
            br = pw.chromium.launch()
            pg = br.new_page(viewport={"width": 1200, "height": 630})

            def shot(doc):
                tmp.write_text(doc, encoding="utf-8")
                pg.goto(tmp.as_uri())
                pg.evaluate("document.fonts.ready")
                pg.wait_for_timeout(60)
                return Image.open(io.BytesIO(pg.screenshot()))

            only = [sys.argv[i + 1] for i, a in enumerate(sys.argv[:-1]) if a == "--only"]
            for x in [x for x in pages if not only or any(x["key"] == o or x["key"].startswith(o + "/") for o in only)]:
                S.save(shot(hero_html(x["label"], x["title"], x["lead"], x["icon"], x["theme"])), OUT / x["key"], png=True, webp=False)
                if x["steps"]:
                    S.save(shot(S.steps_html(1200, 630, x["title"], x["steps"], x["theme"])), OUT / (x["key"] + "-steps"))
            br.close()
        tmp.unlink(missing_ok=True)
    for x in pages:
        inject(x)
    print("صفحه‌ها:", len(pages), "| بدون تصویر مراحل:", [x["key"] for x in pages if not x["steps"]])


if __name__ == "__main__":
    main()
