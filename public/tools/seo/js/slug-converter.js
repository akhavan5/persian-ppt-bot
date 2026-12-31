(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa, rows = [];
  var W = {};
  ("آموزش=tutorial|راهنما=guide|راهنمای=guide|خرید=buy|فروش=sale|قیمت=price|لیست=list|فهرست=list|بهترین=best|جدید=new|رایگان=free|دانلود=download|معرفی=introduction|بررسی=review|مقایسه=comparison|تفاوت=difference|انواع=types|نحوه=how-to|چگونه=how-to|چطور=how-to|چیست=what-is|نکات=tips|روش=method|روش‌های=methods|ساخت=create|طراحی=design|سایت=website|وبسایت=website|وب‌سایت=website|صفحه=page|مقاله=article|وبلاگ=blog|اخبار=news|خبر=news|محصول=product|محصولات=products|خدمات=services|تماس=contact|درباره=about|ما=us|فروشگاه=shop|اینترنتی=online|آنلاین=online|موبایل=mobile|گوشی=phone|لپتاپ=laptop|لپ‌تاپ=laptop|کتاب=book|دوره=course|کلاس=class|دانشگاه=university|دانشجو=student|مدرسه=school|معلم=teacher|پایان‌نامه=thesis|پروپوزال=proposal|پاورپوینت=powerpoint|ارائه=presentation|اسلاید=slide|قالب=template|نمونه=sample|فایل=file|عکس=photo|تصویر=image|ویدیو=video|صدا=audio|متن=text|فارسی=persian|انگلیسی=english|ایران=iran|ایرانی=iranian|تهران=tehran|شیراز=shiraz|اصفهان=isfahan|مشهد=mashhad|تبریز=tabriz|هزینه=cost|تعرفه=pricing|ثبت‌نام=signup|ورود=login|شرکت=company|کسب‌وکار=business|بازاریابی=marketing|دیجیتال=digital|سئو=seo|محتوا=content|برنامه=app|نرم‌افزار=software|هوش=intelligence|مصنوعی=artificial|امنیت=security|سلامت=health|پزشکی=medical|غذا=food|دستور=recipe|پخت=cooking|سفر=travel|گردشگری=tourism|هتل=hotel|خودرو=car|خانه=home|املاک=real-estate|اجاره=rent|استخدام=jobs|کار=work|پروژه=project|مدیریت=management|حسابداری=accounting|مالی=finance|بانک=bank|وام=loan|مالیات=tax|بیمه=insurance|قانون=law|حقوق=law|سوالات=questions|متداول=frequently-asked|پشتیبانی=support|نظرات=reviews|تخفیف=discount|ویژه=special|سفارش=order|ارسال=shipping|گارانتی=warranty|اصل=original|مردانه=mens|زنانه=womens|بچگانه=kids|کفش=shoes|لباس=clothing|ساعت=watch|کیف=bag|عطر=perfume|آرایشی=cosmetics|مبلمان=furniture|فرش=carpet|زعفران=saffron|پسته=pistachio|سال=year|ماه=month|روز=day|کامل=complete|ساده=simple|حرفه‌ای=professional|مبتدی=beginner|سریع=fast|ارزان=cheap|کوچک=small|بزرگ=big|دسته=category|دسته‌بندی=category|ابزار=tool|ابزارهای=tools|ماشین‌حساب=calculator|تبدیل=converter|تاریخ=date|تقویم=calendar|آزمون=exam|کنکور=konkur|زبان=language|ریاضی=math|علمی=science|پژوهش=research|تحقیق=research|آمار=statistics|داده=data|نمودار=chart|جدول=table").split("|").forEach(function (p) { var a = p.split("="); W[S.norm(a[0])] = a[1]; });
  var STOP = {}; "و در به از که با برای را این آن یک تا است های ها ی بر یا هم چه هر می شود".split(" ").forEach(function (w) { STOP[w] = 1; });
  var TR = { "ا": "a", "آ": "a", "ب": "b", "پ": "p", "ت": "t", "ث": "s", "ج": "j", "چ": "ch", "ح": "h", "خ": "kh", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "ژ": "zh", "س": "s", "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh", "ف": "f", "ق": "gh", "ک": "k", "گ": "g", "ل": "l", "م": "m", "ن": "n", "و": "o", "ه": "h", "ی": "i", "ئ": "e", "ء": "", "ؤ": "o" };
  function translit(w) {
    var o = "", n = w.length;
    for (var i = 0; i < n; i++) {
      var c = w[i];
      if (c === "و") o += i === 0 ? "v" : (w[i + 1] === "ا" || w[i + 1] === "ی") ? "v" : "o";
      else if (c === "ی") o += i === 0 ? "y" : w[i + 1] === "ا" || w[i + 1] === "و" ? "y" : "i";
      else if (c === "ه" && i === n - 1 && n > 2) o += "e";
      else o += TR[c] !== undefined ? TR[c] : /[a-z0-9]/.test(c) ? c : "";
    }
    return o;
  }
  function slug(title, mode, o) {
    var words = S.norm(title).replace(/[^a-z0-9\u0621-\u06d3\u200c]+/g, " ").trim().split(/\s+/).filter(Boolean), unknown = [];
    if (o.stop) words = words.filter(function (w) { return !STOP[w]; });
    var parts = [];
    words.forEach(function (w) {
      if (mode === "fa") return parts.push(w.replace(/\u200c/g, "-"));
      if (/^[a-z0-9]+$/.test(w)) return parts.push(w);
      var bare = w.replace(/\u200c(ها|های|ی|تر|ترین)$/, "");
      if (!W[bare]) { var b2 = w.replace(/(های|ها|یی|ی)$/, ""); if (W[b2]) bare = b2; }
      if (mode === "en" && (W[w] || W[bare])) return parts.push(W[w] || W[bare]);
      var t = w.split("\u200c").map(translit).join("");
      if (t) { parts.push(t); if (mode === "en") unknown.push(w + " ← " + t); }
    });
    var s = parts.join("-").replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
    if (o.max && s.length > o.max) { var cut = s.slice(0, o.max + 1), k = cut.lastIndexOf("-"); s = k > 0 ? cut.slice(0, k) : s.slice(0, o.max); }
    return { slug: s, unknown: unknown };
  }
  PX.logic.slug = slug;
  function opts() { return { stop: $("stop").checked, max: +PX.en($("max").value) || 0 }; }
  function one() {
    var r = slug($("ttl").value, $("mode").value, opts());
    $("res").value = r.slug;
    var base = S.url($("base").value), n = [];
    if (r.slug) n.push(["good", fa(r.slug.length) + " نویسه" + (base ? " — نشانی کامل: " + base.href.replace(/\/?$/, "/") + r.slug : "")]);
    if (r.unknown.length) n.push(["warn", "این کلمه‌ها در واژه‌نامه نبودند و آوانویسی تقریبی شدند (خودت در کادر نتیجه اصلاح کن): " + r.unknown.join("، ")]);
    S.notes("notes", n);
  }
  function bulk() {
    var box = $("bout"); box.textContent = ""; rows = [];
    var seen = {};
    PX.lines($("list").value).forEach(function (l) {
      if (!l.trim()) return;
      var s = slug(l, $("mode").value, opts()).slug;
      if (s && seen[s]) s += "-" + (++seen[s]); else if (s) seen[s] = 1;
      rows.push([l.trim(), s || "⚠ خالی"]);
    });
    if (rows.length) box.appendChild(S.table(["عنوان", "slug"], rows));
  }
  PX.watch(["ttl", "mode", "stop", "max", "base"], one, 120);
  PX.watch(["list", "mode", "stop", "max"], bulk, 250);
  S.copyVal("cp", "res");
  S.on("bcsv", function () { rows.length ? PX.download("slugs.csv", S.csv([["title", "slug"]].concat(rows)), "text/csv", true) : PX.msg("اول عنوان‌ها را بچسبان.", "err"); });
})();
