/* چک‌لیست پروپوزال؛ قابل‌ویرایش و ذخیره در همین مرورگر. */
(function () {
  "use strict";
  var DEF = [
    ["عنوان", ["کوتاه، گویا و بدون ابهام است", "متغیرها یا مفهوم‌های اصلی در آن آمده", "قلمرو (جامعه، مکان یا زمان) در صورت لزوم مشخص است"]],
    ["مسئله و ضرورت", ["مسئله روشن و مشخص بیان شده", "شکاف پژوهشی با منبع نشان داده شده", "اهمیت نظری و کاربردی توضیح داده شده"]],
    ["اهداف، سؤال‌ها و فرضیه‌ها", ["یک هدف اصلی و چند هدف فرعی دارد", "هر هدف سؤال متناظر دارد", "فرضیه‌ها آزمون‌پذیرند (اگر روش فرضیه می‌خواهد)", "متغیرها تعریف مفهومی و عملیاتی دارند"]],
    ["پیشینه", ["پژوهش‌های داخلی و خارجی مرتبط مرور شده", "منابع تازه استفاده شده", "نوآوری نسبت به پیشینه مشخص است"]],
    ["روش", ["نوع و طرح پژوهش مشخص است", "جامعه، نمونه و روش نمونه‌گیری آمده", "ابزار گردآوری، روایی و پایایی توضیح داده شده", "روش تحلیل داده‌ها با سؤال‌ها هماهنگ است", "ملاحظات اخلاقی آمده"]],
    ["زمان، بودجه و شکل", ["جدول زمان‌بندی (گانت) دارد", "بودجه در صورت نیاز برآورد شده", "شیوه‌ی ارجاع یکدست است و منابع کامل‌اند", "فرم رسمی دانشگاه استفاده شده", "غلط‌های نگارشی بازبینی شده"]],
  ];
  function fresh() { return DEF.map(function (g) { return { name: g[0], items: g[1].map(function (t) { return { t: t, done: false }; }) }; }); }
  function stats(groups) { var n = 0, d = 0; groups.forEach(function (g) { g.items.forEach(function (x) { n++; if (x.done) d++; }); }); return { all: n, done: d, pct: n ? Math.floor(d / n * 100) : 0 }; }
  function text(groups) { return groups.map(function (g) { return g.name + "\n" + g.items.map(function (x) { return (x.done ? "☑ " : "☐ ") + x.t; }).join("\n"); }).join("\n\n"); }
  PX.logic.proposalChecklist = { fresh: fresh, stats: stats, text: text };

  if (typeof document === "undefined" || !PX.$("list")) return;
  var $ = PX.$, groups = TX.load("proposal-checklist") || fresh();
  function sum() {
    TX.save("proposal-checklist", groups);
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
  $("dl").onclick = function () { PX.download("proposal-checklist.txt", text(groups), "text/plain", true); };
  window.addEventListener("resize", PX.debounce(function () { Array.prototype.forEach.call($("list").querySelectorAll("textarea"), fit); }, 150));
  $("print").onclick = function () { window.print(); };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
/* بررسی خودکار فایل Word پروپوزال: بخش‌های لازم، منابع و خطاهای رایج. */
(function () {
  "use strict";
  var PARTS = [["عنوان", /عنوان/], ["بیان مسئله", /(بیان|طرح) ?(مسئله|مساله|مسأله)/], ["اهمیت و ضرورت", /ضرورت|اهمیت/], ["پیشینه", /پیشینه|سابقه ?(پژوهش|تحقیق)/], ["نوآوری", /نوآوری|نواوری|جنبه.{0,6}(جدید|نو)/], ["اهداف", /اهداف|هدف/], ["سؤال‌ها", /سؤال|سوال|پرسش(?!نامه| نامه)/], ["فرضیه‌ها", /فرضیه/], ["روش پژوهش", /روش ?(پژوهش|تحقیق|شناسی)|نوع (پژوهش|تحقیق|مطالعه)/], ["جامعه و نمونه", /جامعه|حجم نمونه|نمونه ?گیری/], ["ابزار گردآوری", /ابزار|گردآوری/], ["روش تحلیل", /تحلیل|تجزیه/], ["زمان‌بندی", /زمان ?بندی|جدول زمان|گانت/], ["منابع", /منابع|مراجع|مآخذ/]];
  // مقایسه‌ی متن بدون تفاوت ی/ک عربی و نیم‌فاصله
  function norm(s) { return String(s).replace(/ي|ى/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim(); }
  function check(paras) {
    var heads = paras.map(function (p) { var t = norm(p.text); return t && (p.level || t.length < 80) ? t : ""; });
    var found = [], missing = [];
    PARTS.forEach(function (x) { (heads.some(function (t) { return x[1].test(t); }) ? found : missing).push(x[0]); });
    var at = -1; heads.forEach(function (t, i) { if (t.length < 40 && /^[0-9۰-۹\s.\-–()]*(فهرست )?(منابع|مراجع)/.test(t)) at = i; });
    var refs = at < 0 ? [] : paras.slice(at + 1).filter(function (p) { return p.text.trim().length > 25; });
    var recent = refs.filter(function (p) { var t = p.text.replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }); return /(^|\D)(140[0-5]|202[1-6])(\D|$)/.test(t); }).length;
    var all = paras.map(function (p) { return p.text; }).join("\n");
    return { found: found, missing: missing, refs: refs.length, recent: recent, hasRefs: at >= 0, arabic: (all.match(/[يكى]/g) || []).length, words: (all.match(/\S+/g) || []).length };
  }
  PX.logic.proposalCheck = check;

  if (typeof document === "undefined" || !PX.$("docxfile")) return;
  var $ = PX.$;
  $("docxfile").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    var box = $("auto"); box.textContent = "در حال بررسی…";
    TD.read(f).then(function (d) {
      var r = check(d.paras), out = [], fa = PX.fa;
      out.push(r.missing.length ? "⚠️ عنوان این بخش‌ها پیدا نشد: " + r.missing.join("، ") : "✅ عنوان همه‌ی بخش‌های رایج در فایل هست.");
      if (r.found.length) out.push("✅ پیدا شد: " + r.found.join("، "));
      if (!r.hasRefs) out.push("⚠️ فهرست منابع جداگانه‌ای پیدا نشد.");
      else out.push((r.refs && r.recent / r.refs >= 0.3 ? "✅ " : "⚠️ ") + "حدود " + fa(r.refs) + " منبع، " + fa(r.recent) + " مورد از سال ۱۴۰۰ / ۲۰۲۱ به بعد.");
      if (r.arabic) out.push("⚠️ " + fa(r.arabic) + " حرف عربی (ي، ك، ى) به‌جای ی و ک فارسی هست.");
      if (d.comments || d.changes) out.push("⚠️ فایل " + fa(d.comments) + " توضیح و " + fa(d.changes) + " تغییر ردیابی‌شده دارد.");
      out.push("ℹ️ کل متن حدود " + fa(r.words) + " کلمه است.");
      box.textContent = "";
      box.appendChild(PX.el("ul", { "class": "checks" }, out.map(function (t) { return PX.el("li", { text: t }); })));
      PX.msg("");
    }, function (e) { box.textContent = ""; PX.msg((e && e.message) || "فایل خوانده نشد.", "err"); });
  });
})();
