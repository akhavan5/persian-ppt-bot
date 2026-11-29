/* استخراج یا حذف صفحه‌های PDF: صفحه‌های انتخابی، فقط فردها/زوج‌ها یا حذف بازه؛ ترتیب نوشته‌شده حفظ می‌شود. */
(function () {
  var $ = PT.$, cur = null;
  function mode() { $("rbox").hidden = /odd|even/.test($("mode").value); }
  $("mode").addEventListener("change", mode); mode();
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
      var n = cur.n, m = $("mode").value, keep = [], i;
      if (m === "odd") { for (i = 0; i < n; i += 2) keep.push(i); }
      else if (m === "even") { for (i = 1; i < n; i += 2) keep.push(i); }
      else {
        var r = PT.ranges($("ranges").value, n); if (r.err) throw new Error(r.err);
        if (m === "extract") keep = r.pages;
        else { var gone = {}; r.pages.forEach(function (p) { gone[p] = 1; }); for (i = 0; i < n; i++) if (!gone[i]) keep.push(i); }
      }
      if (!keep.length) throw new Error("با این انتخاب هیچ صفحه‌ای نمی‌ماند.");
      var L = await PT.pdfLib(), d = await L.PDFDocument.create();
      PT.progress(30, 100, "در حال ساخت فایل…");
      var pg = await d.copyPages(cur.doc, keep);
      pg.forEach(function (p) { d.addPage(p); });
      d.setProducer("pptsaz.ir");
      var suffix = m === "delete" ? "-edited" : "-extract";
      PT.done([{ blob: PT.pdfBlob(await d.save()), name: PT.fname(PT.base(cur.file.name), "file") + suffix + ".pdf" }], PT.fa(keep.length) + " صفحه از " + PT.fa(n));
    });
  });
})();
