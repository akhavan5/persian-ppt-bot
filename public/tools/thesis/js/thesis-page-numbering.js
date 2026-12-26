/* شماره‌گذاری PDF پایان‌نامه: صفحه‌های ابتدایی با حروف ابجد (الف، ب، ج…) و متن اصلی با عدد. */
(function () {
  "use strict";
  var ABJAD = "ا ب ج د ه و ز ح ط ی ک ل م ن س ع ف ص ق ر ش ت ث خ ذ ض ظ غ".split(" ");
  ABJAD[0] = "الف"; ABJAD[4] = "ه\u200d";
  // n از ۱؛ بعد از «غ» دوباره از ابتدا با دو حرف (الف‌الف، ب‌ب، …)
  function abjad(n) { var i = (n - 1) % 28, r = Math.floor((n - 1) / 28) + 1; return new Array(r + 1).join(ABJAD[i] + " ").trim().replace(/ /g, "\u200c"); }
  // برچسب هر صفحه: "" یعنی بدون شماره. o: {n, skip, body, letter, start, hidden:{index:1}, digits}
  function labels(o) {
    var out = [];
    for (var p = 1; p <= o.n; p++) {
      var t = "";
      if (p >= o.body) { t = String(o.start + p - o.body); if (o.digits === "fa") t = PX.fa(t); }
      else if (p > o.skip) t = abjad(o.letter + p - o.skip - 1);
      out.push(o.hidden[p - 1] ? "" : t);
    }
    return out;
  }
  PX.logic.thesisNumbers = { abjad: abjad, labels: labels };

  if (typeof document === "undefined" || !PX.$("drop")) return;
  var $ = PX.$, cur = null;
  function options(n) {
    var hidden = {};
    var h = $("hide").value.trim();
    if (h) { var r = PT.ranges(h, n); if (r.err) throw new Error(r.err); r.pages.forEach(function (i) { hidden[i] = 1; }); }
    var skip = Math.max(0, Math.floor(TX.num($("skip").value, 0))), body = Math.floor(TX.num($("body").value, 0));
    if (body < 1 || body > n) throw new Error("«اولین صفحه‌ی متن اصلی» باید بین ۱ و " + PX.fa(n) + " باشد.");
    if (skip >= body) throw new Error("تعداد صفحه‌های بدون شماره‌ی ابتدا باید کمتر از شماره‌ی صفحه‌ی شروع متن باشد.");
    return { n: n, skip: skip, body: body, hidden: hidden, digits: $("digits").value, letter: Math.max(1, +$("letter").value || 1), start: Math.max(0, Math.floor(TX.num($("start").value, 1))) };
  }
  function plan() {
    var box = $("plan"); box.textContent = "";
    if (!cur) return;
    try {
      var list = labels(options(cur.n));
      TX.table("plan", ["صفحه‌ی PDF", "شماره‌ای که چاپ می‌شود"], list.slice(0, 40).map(function (t, i) { return [PX.fa(i + 1), t || "— (بدون شماره)"]; }));
      PT.msg(cur.n > 40 ? "پیش‌نمایش ۴۰ صفحه‌ی اول نمایش داده شده است." : "");
    } catch (e) { PT.msg(e.message, "err"); }
  }
  ABJAD.forEach(function (_, i) { $("letter").appendChild(PX.el("option", { value: i + 1, text: abjad(i + 1) })); });
  PX.watch(["skip", "body", "letter", "start", "hide", "digits"], plan, 150);
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        cur = null; $("opts").hidden = true;
        var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
        cur = { file: files[0], n: doc.getPageCount() };
        $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
        $("opts").hidden = false; PT.runOff(false); plan();
      });
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var list = labels(options(cur.n)), L = await PT.pdfLib();
      var doc = await L.PDFDocument.load(await PT.readBuf(cur.file)), pages = doc.getPages(), done = 0;
      var fs = Math.min(40, Math.max(6, TX.num($("size").value, 12))), m = Math.max(0, TX.num($("margin").value, 36)), pos = $("pos").value;
      for (var i = 0; i < pages.length; i++) {
        PT.progress(i + 1, pages.length, "صفحه " + PT.fa(i + 1) + " از " + PT.fa(pages.length) + "…");
        if (!list[i]) continue;
        var t = await PT.textPng(list[i], { size: fs, color: "#000000", weight: 400, scale: 4 });
        var img = await doc.embedPng(t.bytes), v = PT.vis(pages[i]);
        var vx = /left/.test(pos) ? m : /right/.test(pos) ? v.W - m - t.w : (v.W - t.w) / 2;
        var vy = /top/.test(pos) ? v.H - m - t.h : m;
        PT.stamp(L, pages[i], img, t.w, t.h, vx, vy, 0, 1);
        done++; PT.tick();
      }
      doc.setProducer("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await doc.save()), name: PT.fname(PT.base(cur.file.name), "thesis") + "-numbered.pdf" }], PT.fa(done) + " صفحه شماره خورد");
    });
  });
})();
