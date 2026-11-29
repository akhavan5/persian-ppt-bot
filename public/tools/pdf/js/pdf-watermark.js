/* واترمارک PDF: متن (فارسی یا لاتین) یا تصویر لوگو؛ وسط صفحه یا تکرارشده، با شفافیت و زاویه‌ی دلخواه.
   فقط یک تصویر ساخته و برای همه‌ی صفحه‌ها بازاستفاده می‌شود، پس حجم فایل کم زیاد می‌شود. */
(function () {
  var $ = PT.$, cur = null, logo = null;
  function sync() {
    var img = $("kind").value === "image";
    $("tbox").hidden = img; $("ibox").hidden = !img;
    $("opv").textContent = PT.fa($("op").value) + "٪";
    PT.runOff(!cur);
  }
  ["kind", "op"].forEach(function (i) { $(i).addEventListener("input", sync); });
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        try {
          var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
          cur = { file: files[0], doc: doc, n: doc.getPageCount() };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; sync();
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  $("logo").addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = "";
    if (!f) return;
    PT.auth(function () { logo = f; $("logoname").textContent = f.name; });
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var L = await PT.pdfLib(), n = cur.n, targets = [], i, img, iw, ih;
      var rs = $("pages").value.trim();
      if (rs) { var r = PT.ranges(rs, n); if (r.err) throw new Error(r.err); targets = r.pages; } else for (i = 0; i < n; i++) targets.push(i);
      var op = Math.min(1, Math.max(0.03, (+$("op").value) / 100)), theta = +$("angle").value, tile = $("layout").value === "tile";
      if ($("kind").value === "text") {
        var txt = $("text").value.trim(); if (!txt) throw new Error("متن واترمارک را بنویس.");
        var fs = Math.min(200, Math.max(8, parseFloat(PT.en($("size").value)) || 56));
        var t = await PT.textPng(txt, { size: fs, color: $("color").value, weight: 700, scale: 3 });
        img = await cur.doc.embedPng(t.bytes); iw = t.w; ih = t.h;
      } else {
        if (!logo) throw new Error("تصویر لوگو را انتخاب کن.");
        var ib = await PT.imageBytes(logo);
        img = ib.kind === "png" ? await cur.doc.embedPng(ib.bytes) : await cur.doc.embedJpg(ib.bytes);
        var pct = Math.min(100, Math.max(5, parseFloat(PT.en($("lscale").value)) || 40)) / 100;
        var v0 = PT.vis(cur.doc.getPages()[targets[0]]), k = (v0.W * pct) / img.width;
        iw = img.width * k; ih = img.height * k;
      }
      var cs = Math.cos(theta * Math.PI / 180), sn = Math.sin(theta * Math.PI / 180), pages = cur.doc.getPages();
      function put(pg, cx, cy) { // مرکز تصویر در صفحه‌ی دیده‌شده
        PT.stamp(L, pg, img, iw, ih, cx - (iw / 2 * cs - ih / 2 * sn), cy - (iw / 2 * sn + ih / 2 * cs), theta, op);
      }
      for (i = 0; i < targets.length; i++) {
        PT.progress(i, targets.length, "صفحه " + PT.fa(targets[i] + 1) + "…");
        var pg = pages[targets[i]], v = PT.vis(pg);
        if (!tile) put(pg, v.W / 2, v.H / 2);
        else {
          var gx = Math.max(iw, ih) * 1.5, gy = Math.max(iw, ih) * 1.1, row = 0, cnt = 0;
          for (var y = gy / 2; y < v.H + gy / 2 && cnt < 300; y += gy, row++) for (var x = (row % 2 ? gx / 2 : 0) + gx / 2; x < v.W + gx / 2 && cnt < 300; x += gx, cnt++) put(pg, x, y);
        }
        if (i % 20 === 19) { PT.tick(); await new Promise(function (r2) { setTimeout(r2, 0); }); }
      }
      cur.doc.setProducer("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await cur.doc.save()), name: PT.fname(PT.base(cur.file.name), "file") + "-watermark.pdf" }], PT.fa(targets.length) + " صفحه");
      cur.doc = await L.PDFDocument.load(await PT.readBuf(cur.file));
    });
  });
  sync();
})();
