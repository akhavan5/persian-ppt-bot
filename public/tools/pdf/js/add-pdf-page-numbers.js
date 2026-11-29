/* افزودن شماره‌ی صفحه: عددها با بوم مرورگر (فونت وزیرمتن) ساخته و روی صفحه گذاشته می‌شوند تا حروف فارسی درست و چسبیده بمانند؛
   چرخش صفحه و CropBox در نظر گرفته می‌شود. */
(function () {
  var $ = PT.$, cur = null;
  var FORMATS = { n: "{n}", dash: "- {n} -", page: "صفحه {n}", of: "{n} از {N}", pageof: "صفحه {n} از {N}", en: "Page {n} of {N}", en1: "Page {n}" };
  function label(fmt, n, N, fa) {
    var s = FORMATS[fmt].replace("{n}", n).replace("{N}", N);
    return fa ? PT.fa(s) : s;
  }
  function sample() { $("sample").textContent = "نمونه: " + label($("fmt").value, +PT.en($("start").value) || 1, 12, $("digits").value === "fa"); }
  ["fmt", "digits", "start"].forEach(function (i) { $(i).addEventListener("input", sample); });
  sample();
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        try {
          var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
          cur = { file: files[0], doc: doc, n: doc.getPageCount() };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var n = cur.n, from = parseInt(PT.en($("from").value), 10) || 1, start = parseInt(PT.en($("start").value), 10);
      if (isNaN(start)) start = 1;
      if (from < 1 || from > n) throw new Error("«شماره‌گذاری از صفحه‌ی» باید بین ۱ و " + PT.fa(n) + " باشد.");
      var fs = Math.min(40, Math.max(6, parseFloat(PT.en($("size").value)) || 12)), m = Math.max(0, parseFloat(PT.en($("margin").value)) || 28);
      var fmt = $("fmt").value, fa = $("digits").value === "fa", pos = $("pos").value, color = $("color").value;
      var last = start + (n - from), L = await PT.pdfLib(), pages = cur.doc.getPages();
      for (var i = from - 1; i < n; i++) {
        PT.progress(i - from + 1, n - from + 1, "صفحه " + PT.fa(i + 1) + " از " + PT.fa(n) + "…");
        var t = await PT.textPng(label(fmt, start + (i - from + 1), last, fa), { size: fs, color: color, weight: 400, scale: 4 });
        var img = await cur.doc.embedPng(t.bytes), v = PT.vis(pages[i]), vx, vy;
        vx = /left/.test(pos) ? m : /right/.test(pos) ? v.W - m - t.w : (v.W - t.w) / 2;
        vy = /top/.test(pos) ? v.H - m - t.h : m;
        PT.stamp(L, pages[i], img, t.w, t.h, vx, vy, 0, 1);
        PT.tick();
      }
      cur.doc.setProducer("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await cur.doc.save()), name: PT.fname(PT.base(cur.file.name), "file") + "-numbered.pdf" }], PT.fa(n - from + 1) + " صفحه شماره خورد");
      // سند حافظه تغییر کرده؛ برای اجرای دوباره از فایل اصلی دوباره بخوان
      cur.doc = await L.PDFDocument.load(await PT.readBuf(cur.file));
    });
  });
})();
