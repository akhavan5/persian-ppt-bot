/* چک‌لیست قالب‌بندی پایان‌نامه؛ قابل‌ویرایش و ذخیره در همین مرورگر. */
(function () {
  "use strict";
  var DEF = [
    ["صفحه و حاشیه", ["اندازه‌ی کاغذ A4 است", "حاشیه‌ها طبق شیوه‌نامه‌ی دانشگاه تنظیم شده", "حاشیه‌ی صحافی (سمت راست) بزرگ‌تر است", "فاصله‌ی سطرها در کل متن یکسان است"]],
    ["قلم و متن", ["قلم و اندازه‌ی متن فارسی طبق شیوه‌نامه است", "قلم و اندازه‌ی متن انگلیسی یکدست است", "نیم‌فاصله‌ها درست رعایت شده", "ارقام متن فارسی، فارسی‌اند", "متن دوطرف تراز است"]],
    ["ترتیب صفحه‌ها", ["جلد و صفحه‌ی عنوان", "صفحه‌ی تصویب و تعهدنامه", "تقدیم و سپاسگزاری", "چکیده و کلیدواژه‌ها", "فهرست مطالب، جدول‌ها و شکل‌ها", "منابع، پیوست‌ها و چکیده‌ی انگلیسی"]],
    ["شماره‌گذاری", ["صفحه‌های ابتدایی با حروف و متن اصلی با عدد شماره‌گذاری شده", "عنوان‌ها شماره‌ی سلسله‌مراتبی درست دارند", "هر فصل از صفحه‌ی تازه شروع می‌شود"]],
    ["جدول و شکل", ["عنوان جدول بالای آن است", "عنوان شکل و نمودار زیر آن است", "همه‌ی جدول‌ها و شکل‌ها در متن ارجاع دارند", "منبع جدول و شکل‌های اقتباسی ذکر شده"]],
    ["ارجاع و منابع", ["شیوه‌ی ارجاع در کل متن یکسان است", "همه‌ی ارجاع‌های متن در فهرست منابع هستند", "منبع بدون ارجاع در فهرست نمانده"]],
  ];
  function fresh() { return DEF.map(function (g) { return { name: g[0], items: g[1].map(function (t) { return { t: t, done: false }; }) }; }); }
  function stats(groups) { var n = 0, d = 0; groups.forEach(function (g) { g.items.forEach(function (x) { n++; if (x.done) d++; }); }); return { all: n, done: d, pct: n ? Math.floor(d / n * 100) : 0 }; }
  function text(groups) { return groups.map(function (g) { return g.name + "\n" + g.items.map(function (x) { return (x.done ? "☑ " : "☐ ") + x.t; }).join("\n"); }).join("\n\n"); }
  PX.logic.checklist = { fresh: fresh, stats: stats, text: text };

  if (typeof document === "undefined" || !PX.$("list")) return;
  var $ = PX.$, groups = TX.load("checklist") || fresh();
  function sum() {
    TX.save("checklist", groups);
    var s = stats(groups);
    PX.stats("stat", [["انجام‌شده", PX.fa(s.done) + " از " + PX.fa(s.all)], ["پیشرفت", PX.fa(s.pct) + "٪"]]);
    $("total").value = s.pct;
  }
  function fit(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
  function draw() {
    var box = $("list"); box.textContent = "";
    groups.forEach(function (g, gi) {
      var head = PX.el("div", { "class": "lrow" }, [TX.input(g.name, "نام دسته", "", function (v) { g.name = v; sum(); }), TX.btn("✕", "حذف دسته", function () { if (window.confirm("این دسته و موردهایش حذف شود؟")) { groups.splice(gi, 1); draw(); } })]);
      var rows = g.items.map(function (x, i) {
        var row = PX.el("div", { "class": "lrow" + (x.done ? " done" : "") });
        var c = PX.el("input", { type: "checkbox", "aria-label": "انجام شد" }); c.checked = x.done;
        c.addEventListener("change", function () { x.done = c.checked; row.classList.toggle("done", x.done); sum(); });
        var ta = PX.el("textarea", { rows: "1", "aria-label": "متن مورد", placeholder: "متن مورد" }); ta.value = x.t;
        ta.addEventListener("input", function () { x.t = ta.value.replace(/\n/g, " "); fit(ta); sum(); });
        row.appendChild(c); row.appendChild(ta);
        row.appendChild(TX.btn("✕", "حذف مورد", function () { g.items.splice(i, 1); draw(); }));
        return row;
      });
      var add = TX.btn("➕ مورد تازه", "افزودن مورد", function () { g.items.push({ t: "", done: false }); draw(); });
      box.appendChild(PX.el("div", { "class": "chbox" }, [head, PX.el("div", { "class": "rows" }, rows), PX.el("div", { "class": "btns" }, [add])]));
    });
    Array.prototype.forEach.call(box.querySelectorAll("textarea"), fit);
    sum();
  }
  $("add").onclick = function () { groups.push({ name: "دسته‌ی تازه", items: [{ t: "", done: false }] }); draw(); };
  $("reset").onclick = function () { if (window.confirm("چک‌لیست به حالت اولیه برگردد؟ ویرایش‌هایت پاک می‌شود.")) { groups = fresh(); draw(); } };
  $("cp").onclick = function () { PX.copy(text(groups)); };
  $("dl").onclick = function () { PX.download("thesis-checklist.txt", text(groups), "text/plain", true); };
  window.addEventListener("resize", PX.debounce(function () { Array.prototype.forEach.call($("list").querySelectorAll("textarea"), fit); }, 150));
  $("print").onclick = function () { window.print(); };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
/* بررسی خودکار فایل Word: اندازه و حاشیه، شماره‌گذاری، سرتیترها، فهرست، قلم، فاصله‌ی سطر و خطاهای نگارشی. */
(function () {
  "use strict";
  var FA = "\u0600-\u06FF";
  function count(text, re) { return (text.match(re) || []).length; }
  function top(map) { return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }); }
  // d: خروجی TD.read ؛ want: حاشیه‌ی مورد انتظار (سانتی‌متر). خروجی: [[وضعیت ok|warn|info, متن]]
  function check(d, want) {
    var out = [], add = function (s, t) { out.push([s, t]); }, fa = PX.fa;
    var cm = function (x) { return fa(String(Math.round(x * 10) / 10)); };
    var notA4 = d.sections.filter(function (s) { return !(Math.abs(Math.min(s.w, s.h) - 11906) < 120 && Math.abs(Math.max(s.w, s.h) - 16838) < 120); });
    add(notA4.length ? "warn" : "ok", notA4.length ? fa(notA4.length) + " بخش اندازه‌ی کاغذ غیر A4 دارد." : "اندازه‌ی کاغذ A4 است.");
    var names = { top: "بالا", right: "راست", bottom: "پایین", left: "چپ" }, off = {};
    d.sections.forEach(function (s) { Object.keys(names).forEach(function (k) { var v = s[k] + (k === "right" ? s.gutter : 0); if (Math.abs(v - want[k]) > 0.2) off[names[k] + ": " + cm(v) + " به‌جای " + cm(want[k])] = 1; }); });
    add(Object.keys(off).length ? "warn" : "ok", Object.keys(off).length ? "حاشیه با مقدار خواسته‌شده فرق دارد (سانتی‌متر) — " + Object.keys(off).join("؛ ") : "حاشیه‌ها با مقدار خواسته‌شده یکی است.");
    add(d.pageField ? "ok" : "warn", d.pageField ? "شماره‌ی صفحه‌ی خودکار در سرصفحه یا پاصفحه هست." : "شماره‌ی صفحه‌ی خودکار پیدا نشد.");
    var abjad = d.sections.some(function (s) { return /arabic(Abjad|Alpha)/.test(s.fmt); }), restart = d.sections.some(function (s) { return s.fmt === "decimal" && s.start === "1"; });
    add(abjad && restart ? "ok" : "warn", abjad && restart ? "صفحه‌های ابتدایی حروفی است و متن اصلی از ۱ شروع می‌شود." : !abjad ? "بخشی با شماره‌گذاری حروفی (ابجد/الفبا) برای صفحه‌های ابتدایی نیست." : "متن اصلی شماره‌گذاری را از ۱ از نو شروع نمی‌کند.");
    var h1 = d.paras.filter(function (p) { return p.level === 1; }).length, h2 = d.paras.filter(function (p) { return p.level === 2; }).length;
    add(h1 ? "ok" : "warn", h1 ? "سرتیترها با سبک Heading ساخته شده‌اند (" + fa(h1) + " سطح ۱ و " + fa(h2) + " سطح ۲)." : "هیچ سرتیتری با سبک Heading 1 نیست؛ فهرست خودکار و شماره‌ی فصل کار نمی‌کند.");
    var tocf = d.fields.some(function (f) { return /^\s*TOC\b/.test(f) && !/\\c/.test(f); });
    add(tocf ? "ok" : "warn", tocf ? "فهرست مطالب خودکار است." : "فهرست مطالب خودکار (TOC) پیدا نشد؛ فهرست دستی با تغییر متن به‌هم می‌ریزد.");
    var manual = d.paras.filter(function (p) { return !p.toc && !p.table && p.text.length < 150 && /^\s*(جدول|شکل|نمودار)\s*[0-9۰-۹]+(\s*[-–.]\s*[0-9۰-۹]+)*\s*[:：.]/.test(p.text); }).length;
    var seq = d.fields.filter(function (f) { return /^\s*SEQ\b/.test(f); }).length;
    if (manual > seq) add("warn", "دست‌کم " + fa(manual - seq) + " عنوان جدول یا شکل دستی شماره‌گذاری شده است؛ از Insert Caption استفاده کن.");
    else if (seq) add("ok", "عنوان جدول و شکل‌ها خودکار شماره خورده (" + fa(seq) + " مورد).");
    var fonts = {}, sizes = {}, lines = {}, total = 0, body = 0, text = "", latin = 0;
    d.paras.forEach(function (p) {
      if (p.toc) return;
      text += p.text + "\n";
      var normal = !p.level && !p.table && p.text.length > 80;
      p.runs.forEach(function (r) { var n = count(r.t, new RegExp("[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]", "g")); if (n && normal) { var f = r.cs || "(نامشخص)"; fonts[f] = (fonts[f] || 0) + n; sizes[r.size] = (sizes[r.size] || 0) + n; total += n; } });
      if (normal) { var l = String(Math.round(p.line * 100) / 100); lines[l] = (lines[l] || 0) + 1; body++; }
      if (new RegExp("[" + FA + "]").test(p.text)) latin += count(p.text, new RegExp("(^|[" + FA + "]\\s)[0-9]+(?=\\s[" + FA + "]|[.،؛:]|$)", "g"));
    });
    if (total) {
      var f = top(fonts);
      add(fonts[f[0]] / total >= 0.95 ? "ok" : "warn", fonts[f[0]] / total >= 0.95 ? "قلم متن یکدست است: " + f[0] : "قلم متن یکدست نیست: " + f.slice(0, 4).map(function (k) { return k + " (" + fa(Math.round(fonts[k] / total * 100)) + "٪)"; }).join("، "));
      var z = top(sizes);
      add(sizes[z[0]] / total >= 0.95 ? "ok" : "warn", "اندازه‌ی قلم متن: " + z.slice(0, 4).map(function (k) { return fa(k) + " (" + fa(Math.round(sizes[k] / total * 100)) + "٪)"; }).join("، "));
    }
    if (body) { var ls = top(lines); add(lines[ls[0]] / body >= 0.95 ? "ok" : "warn", "فاصله‌ی سطر بندهای متن (برابر): " + ls.slice(0, 4).map(function (k) { return fa(k) + " در " + fa(lines[k]) + " بند"; }).join("، ")); }
    var arabic = count(text, /[يكى]/g);
    add(arabic ? "warn" : "ok", arabic ? fa(arabic) + " حرف عربی (ي، ك، ى) به‌جای ی و ک فارسی هست." : "حرف عربی ي و ك در متن نیست.");
    var zw = count(text, /(^|\s)(می|نمی) (?=[\u0600-\u06FF])/g) + count(text, /[\u0600-\u06FF] (ها|های|هایی|تر|ترین)(?=\s|[.،؛:!؟)]|$)/g);
    add(zw ? "warn" : "ok", zw ? fa(zw) + " مورد احتمالی نیم‌فاصله‌ی رعایت‌نشده (مثل «می شود»، «کتاب ها»)." : "مورد آشکاری از نیم‌فاصله‌ی رعایت‌نشده نیست.");
    var sp = count(text, / {2,}/g) + count(text, / [،؛:.!؟](?=\s|$)/g);
    add(sp ? "warn" : "ok", sp ? fa(sp) + " فاصله‌ی اضافه (دو فاصله یا فاصله پیش از نشانه)." : "فاصله‌ی اضافه دیده نشد.");
    if (latin) add("info", "حدود " + fa(latin) + " عدد با رقم لاتین تایپ‌شده در متن فارسی هست (بسته به تنظیم Word ممکن است فارسی دیده شود).");
    add(d.comments || d.changes ? "warn" : "ok", d.comments || d.changes ? "فایل " + fa(d.comments) + " توضیح و " + fa(d.changes) + " تغییر ردیابی‌شده دارد؛ پیش از تحویل پاک کن." : "توضیح و تغییر ردیابی‌شده‌ای باقی نمانده.");
    return out;
  }
  PX.logic.docxCheck = check;

  if (typeof document === "undefined" || !PX.$("docxfile")) return;
  var $ = PX.$, doc = null, result = [];
  var ICON = { ok: "✅", warn: "⚠️", info: "ℹ️" };
  function show() {
    var box = $("auto"); box.textContent = "";
    if (!doc) return;
    var want = { top: TX.num($("mt").value, 3), right: TX.num($("mr").value, 3.5), bottom: TX.num($("mb").value, 2.5), left: TX.num($("ml").value, 2.5) };
    result = check(doc, want);
    var bad = result.filter(function (r) { return r[0] === "warn"; }).length;
    box.appendChild(PX.el("p", {}, [PX.el("strong", { text: bad ? PX.fa(bad) + " مورد نیاز به بررسی دارد:" : "مشکلی در موارد بررسی‌شده پیدا نشد ✓" })]));
    box.appendChild(PX.el("ul", { "class": "checks" }, result.slice().sort(function (a, b) { return (a[0] !== "warn") - (b[0] !== "warn"); }).map(function (r) { return PX.el("li", { text: ICON[r[0]] + " " + r[1] }); })));
    $("autocp").hidden = false;
  }
  $("docxfile").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    doc = null; $("auto").textContent = "در حال بررسی…"; $("autocp").hidden = true;
    TD.read(f).then(function (d) { doc = d; show(); PX.msg(""); }, function (e) { $("auto").textContent = ""; PX.msg((e && e.message) || "فایل خوانده نشد.", "err"); });
  });
  TX.persist("margins", ["mt", "mr", "mb", "ml"]);
  PX.watch(["mt", "mr", "mb", "ml"], show, 200);
  $("autocp").onclick = function () { PX.copy(result.map(function (r) { return ICON[r[0]] + " " + r[1]; }).join("\n")); };
})();
