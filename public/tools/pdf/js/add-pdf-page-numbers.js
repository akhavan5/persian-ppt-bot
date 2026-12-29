/* افزودن شماره‌ی صفحه: عددها با بوم مرورگر (فونت وزیرمتن) ساخته و روی صفحه گذاشته می‌شوند تا حروف فارسی درست و چسبیده بمانند؛
   چرخش صفحه و CropBox در نظر گرفته می‌شود. */
(function () {
  var $ = PT.$, cur = null;
  var FORMATS = { n: "{n}", dash: "- {n} -", page: "صفحه {n}", of: "{n} از {N}", pageof: "صفحه {n} از {N}", en: "Page {n} of {N}", en1: "Page {n}" };
  function label(fmt, n, N, fa) {
    var s = (fmt === "custom" ? $("custom").value : FORMATS[fmt]).replace(/\{n\}/g, n).replace(/\{N\}/g, N);
    return fa ? PT.fa(s) : s;
  }
  function sample() { $("cbox").hidden = $("fmt").value !== "custom"; $("sample").textContent = "نمونه: " + label($("fmt").value, +PT.en($("start").value) || 1, 12, $("digits").value === "fa"); }
  ["fmt", "digits", "start", "custom"].forEach(function (i) { $(i).addEventListener("input", sample); });
  sample();
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        try {
          var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
          cur = { file: files[0], n: doc.getPageCount() };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  function options() {
    var n = cur.n, from = parseInt(PT.en($("from").value), 10) || 1, start = parseInt(PT.en($("start").value), 10);
    if (isNaN(start)) start = 1;
    if (from < 1 || from > n) throw new Error("«شماره‌گذاری از صفحه‌ی» باید بین ۱ و " + PT.fa(n) + " باشد.");
    var skip = Math.max(0, Math.floor(PT.num("skip", 0)));
    if (from + skip > n) throw new Error("با این «شروع» و «بدون شماره در انتها» صفحه‌ای برای شماره‌گذاری نمی‌ماند.");
    if ($("fmt").value === "custom" && !/\{n\}/.test($("custom").value)) throw new Error("در قالب دلخواه، {n} را جای شماره بنویس.");
    return { from: from, to: n - skip, start: start, fs: Math.min(40, Math.max(6, PT.num("size", 12))), m: Math.max(0, PT.num("margin", 28)),
      fmt: $("fmt").value, fa: $("digits").value === "fa", pos: $("pos").value, color: $("color").value, mirror: $("mirror").checked };
  }
  // only: فقط همین صفحه (برای پیش‌نمایش)
  async function build(o, only) {
    var L = await PT.pdfLib(), doc = await L.PDFDocument.load(await PT.readBuf(cur.file)), pages = doc.getPages();
    if (only != null) { var d1 = await L.PDFDocument.create(), cp = await d1.copyPages(doc, [only]); d1.addPage(cp[0]); }
    var last = o.start + (o.to - o.from);
    for (var i = only != null ? only : o.from - 1; i < (only != null ? only + 1 : o.to); i++) {
      if (only == null) PT.progress(i - o.from + 1, o.to - o.from + 1, "صفحه " + PT.fa(i + 1) + " از " + PT.fa(cur.n) + "…");
      var target = only != null ? d1 : doc, page = only != null ? d1.getPages()[0] : pages[i];
      var t = await PT.textPng(label(o.fmt, o.start + (i - o.from + 1), last, o.fa), { size: o.fs, color: o.color, weight: 400, scale: 4 });
      var img = await target.embedPng(t.bytes), v = PT.vis(page), pos = o.pos;
      if (o.mirror && i % 2) pos = pos.replace(/left|right/, function (s) { return s === "left" ? "right" : "left"; });
      var vx = /left/.test(pos) ? o.m : /right/.test(pos) ? v.W - o.m - t.w : (v.W - t.w) / 2;
      var vy = /top/.test(pos) ? v.H - o.m - t.h : o.m;
      PT.stamp(L, page, img, t.w, t.h, vx, vy, 0, 1);
      PT.tick();
    }
    var res = only != null ? d1 : doc; res.setProducer("pptsaz.ir");
    return res.save();
  }
  $("prev").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () { var o = options(); await PT.preview(await build(o, o.from - 1), 1, $("pv")); PT.msg("پیش‌نمایش صفحه‌ی " + PT.fa(o.from) + "."); });
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var o = options(), bytes = await build(o);
      PT.done([{ blob: PT.pdfBlob(bytes), name: PT.fname(PT.base(cur.file.name), "file") + "-numbered.pdf" }], PT.fa(o.to - o.from + 1) + " صفحه شماره خورد");
    });
  });
})();
