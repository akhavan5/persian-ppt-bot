/* شمارنده‌ی کلمات فصل‌ها و درصد پیشرفت؛ فقط نام، هدف و تعداد کلمه در مرورگر ذخیره می‌شود، نه متن. */
(function () {
  "use strict";
  var DEF = [["فصل ۱: کلیات", 3000], ["فصل ۲: ادبیات و پیشینه", 9000], ["فصل ۳: روش پژوهش", 4000], ["فصل ۴: یافته‌ها", 6000], ["فصل ۵: نتیجه‌گیری", 3000]];
  function words(t) { return String(t).split(/[\s\u200b\u00a0]+/).filter(function (w) { return PX.hasLetter(w); }).length; }
  // هر فصل حداکثر تا سقف هدف خودش در درصد کل حساب می‌شود
  function totals(list) {
    var w = 0, t = 0, c = 0;
    list.forEach(function (x) { w += x.count; t += x.target; c += Math.min(x.count, x.target); });
    return { words: w, target: t, pct: t ? Math.floor(c / t * 100) : 0, left: t - c };
  }
  // فصل‌ها از روی سرتیتر سطح ۱ (یا سطرهای کوتاهی که با «فصل» شروع می‌شوند) جدا می‌شوند
  function chapters(paras) {
    var byHeading = paras.some(function (p) { return p.level === 1; }), out = [], cur = null;
    paras.forEach(function (p) {
      if (p.toc) return;
      var t = p.text.trim();
      var head = byHeading ? p.level === 1 : !p.table && t.length < 60 && /^فصل[\s\u200c]/.test(t);
      if (head && t) { if (/^(منابع|مراجع|فهرست منابع|پیوست)/.test(t)) cur = null; else { cur = { name: t, count: 0 }; out.push(cur); } }
      if (cur) cur.count += words(p.text);
    });
    return out;
  }
  PX.logic.progress = { words: words, totals: totals, chapters: chapters };

  if (typeof document === "undefined" || !PX.$("list")) return;
  var $ = PX.$;
  function fresh() { return DEF.map(function (x) { return { name: x[0], target: x[1], count: 0 }; }); }
  var list = TX.load("progress") || fresh();
  function pct(x) { return x.target ? Math.floor(x.count / x.target * 100) : 0; }
  function sum() {
    TX.save("progress", list);
    var t = totals(list);
    PX.stats("stat", [["پیشرفت کل", PX.fa(t.pct) + "٪"], ["کلمه‌ی نوشته‌شده", PX.fa(PX.sep(t.words, "٬"))], ["هدف کل", PX.fa(PX.sep(t.target, "٬"))], ["کلمه‌ی مانده", PX.fa(PX.sep(t.left, "٬"))]]);
    $("total").value = t.pct;
  }
  function draw() {
    var box = $("list"); box.textContent = "";
    list.forEach(function (x, i) {
      var bar = PX.el("i", {}), label = PX.el("p", { "class": "muted" });
      function paint() { bar.style.width = Math.min(100, pct(x)) + "%"; label.textContent = PX.fa(pct(x)) + "٪ از هدف"; sum(); }
      var count = TX.input(PX.fa(x.count), "کلمه‌ی نوشته‌شده", "num", function (v) { x.count = Math.max(0, Math.floor(TX.num(v, 0))); paint(); });
      var ta = PX.el("textarea", { "aria-label": "متن فصل برای شمارش", placeholder: "متن فصل را اینجا بچسبان تا کلمه‌هایش شمرده شود (ذخیره نمی‌شود)." });
      ta.addEventListener("input", PX.debounce(function () { x.count = words(ta.value); count.value = PX.fa(x.count); paint(); }, 200));
      box.appendChild(PX.el("div", { "class": "chbox" }, [
        PX.el("div", { "class": "lrow" }, [
          TX.input(x.name, "نام فصل", "", function (v) { x.name = v; sum(); }),
          count,
          TX.input(PX.fa(x.target), "هدف کلمه", "num", function (v) { x.target = Math.max(0, Math.floor(TX.num(v, 0))); paint(); }),
          TX.btn("✕", "حذف فصل", function () { list.splice(i, 1); draw(); }),
        ]),
        PX.el("div", { "class": "bar" }, [bar]), label,
        PX.el("details", {}, [PX.el("summary", { text: "شمارش از روی متن" }), ta]),
      ]));
      paint();
    });
    sum();
  }
  $("docxfile").addEventListener("change", function () {
    var file = this.files[0], input = this; if (!file) return;
    PX.msg("در حال شمارش…");
    TD.read(file).then(function (d) {
      var found = chapters(d.paras);
      if (!found.length) return PX.msg("فصلی پیدا نشد؛ عنوان فصل‌ها را با سبک Heading 1 بساز یا با «فصل» شروع کن.", "err");
      // هدف‌های قبلی به ترتیب فصل‌ها حفظ می‌شود
      list = found.map(function (c, i) { return { name: c.name, count: c.count, target: list[i] ? list[i].target : 3000 }; });
      draw(); PX.msg(PX.fa(found.length) + " بخش شمرده شد ✓ (متن پیش از اولین فصل حساب نشده است)", "ok");
    }, function (e) { PX.msg((e && e.message) || "فایل خوانده نشد.", "err"); }).then(function () { input.value = ""; });
  });
  $("add").onclick = function () { list.push({ name: "", target: 3000, count: 0 }); draw(); };
  $("reset").onclick = function () { if (window.confirm("همه‌ی فصل‌ها و شمارش‌ها به حالت اولیه برگردد؟")) { list = fresh(); draw(); } };
  $("cp").onclick = function () {
    var t = totals(list);
    PX.copy(list.map(function (x) { return x.name + ": " + PX.fa(x.count) + " از " + PX.fa(x.target) + " کلمه (" + PX.fa(pct(x)) + "٪)"; }).join("\n") + "\nپیشرفت کل: " + PX.fa(t.pct) + "٪");
  };
  draw();
})();
