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
