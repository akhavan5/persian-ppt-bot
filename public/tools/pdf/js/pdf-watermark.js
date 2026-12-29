/* واترمارک PDF و عکس مدرک: متن (فارسی یا لاتین) یا لوگو، وسط یا تکرارشده. گزینه‌ی «تثبیت» صفحه را به عکس تبدیل می‌کند
   تا واترمارک لایه‌ی جدا نباشد و با ویرایشگر PDF برداشته نشود. */
(function () {
  var $ = PT.$, cur = null, logo = null;
  function sync() {
    var img = $("kind").value === "image";
    $("tbox").hidden = img; $("ibox").hidden = !img;
    $("opv").textContent = PT.fa($("op").value) + "٪";
    PT.runOff(!cur);
  }
  ["kind", "op"].forEach(function (i) { $(i).addEventListener("input", sync); });
  $("preset").addEventListener("change", function () {
    var v = this.value; if (!v) return;
    var d = PT.today();
    $("text").value = v === "only" ? "فقط جهت ارائه به … — " + d : v === "copy" ? "کپی برابر اصل نیست — " + d : v;
    if (v === "only" || v === "copy") { $("layout").value = "tile"; $("size").value = "18"; $("op").value = "40"; $("color").value = "#b00020"; $("flat").checked = true; }
    sync(); $("text").focus();
    var k = $("text").value.indexOf("…"); if (k >= 0) $("text").setSelectionRange(k, k + 1);
  });
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf|image\/|\.(jpe?g|png|webp)$/i, bad: "فقط PDF یا عکس (JPG، PNG، WebP) قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib(), f = files[0];
        try {
          var image = !/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name), doc, bytes;
          if (image) {
            // عکس مدرک: صفحه‌ای هم‌اندازه‌ی خود عکس
            doc = await L.PDFDocument.create();
            var ib = await PT.imageBytes(f), im = ib.kind === "png" ? await doc.embedPng(ib.bytes) : await doc.embedJpg(ib.bytes), k = 842 / Math.max(im.width, im.height);
            doc.addPage([im.width * k, im.height * k]).drawImage(im, { x: 0, y: 0, width: im.width * k, height: im.height * k });
            bytes = await doc.save();
            cur = { file: f, image: true, px: Math.min(3000, Math.max(im.width, im.height)), bytes: bytes, n: 1 };
          } else {
            doc = await L.PDFDocument.load(await PT.readBuf(f));
            cur = { file: f, image: false, n: doc.getPageCount() };
          }
          $("fname").textContent = f.name + " — " + (image ? "عکس" : PT.fa(cur.n) + " صفحه") + " · " + PT.bytes(f.size);
          $("flatbox").hidden = image;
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
  function targetsOf() {
    var rs = cur.image ? "" : $("pages").value.trim(), targets = [], i;
    if (rs) { var r = PT.ranges(rs, cur.n); if (r.err) throw new Error(r.err); targets = r.pages; } else for (i = 0; i < cur.n; i++) targets.push(i);
    return targets;
  }
  // preview: فقط اولین صفحه‌ی هدف
  async function build(preview) {
    var L = await PT.pdfLib(), targets = targetsOf(), i, img, iw, ih;
    var doc = await L.PDFDocument.load(cur.image ? cur.bytes : await PT.readBuf(cur.file));
    if (preview) { var d1 = await L.PDFDocument.create(), cp = await d1.copyPages(doc, [targets[0]]); d1.addPage(cp[0]); doc = d1; targets = [0]; }
    var op = Math.min(1, Math.max(0.03, (+$("op").value) / 100)), theta = +$("angle").value, tile = $("layout").value === "tile", pages = doc.getPages();
    if ($("kind").value === "text") {
      var txt = $("text").value.trim(); if (!txt) throw new Error("متن واترمارک را بنویس.");
      var fs = Math.min(200, Math.max(8, PT.num("size", 56)));
      var t = await PT.textPng(txt, { size: fs, color: $("color").value, weight: 700, scale: 3 });
      img = await doc.embedPng(t.bytes); iw = t.w; ih = t.h;
    } else {
      if (!logo) throw new Error("تصویر لوگو را انتخاب کن.");
      var ib = await PT.imageBytes(logo);
      img = ib.kind === "png" ? await doc.embedPng(ib.bytes) : await doc.embedJpg(ib.bytes);
      var pct = Math.min(100, Math.max(5, PT.num("lscale", 40))) / 100;
      var k = (PT.vis(pages[targets[0]]).W * pct) / img.width;
      iw = img.width * k; ih = img.height * k;
    }
    var cs = Math.cos(theta * Math.PI / 180), sn = Math.sin(theta * Math.PI / 180);
    function put(pg, cx, cy) { // مرکز تصویر در صفحه‌ی دیده‌شده
      PT.stamp(L, pg, img, iw, ih, cx - (iw / 2 * cs - ih / 2 * sn), cy - (iw / 2 * sn + ih / 2 * cs), theta, op);
    }
    for (i = 0; i < targets.length; i++) {
      PT.progress(i, targets.length, "صفحه " + PT.fa(targets[i] + 1) + "…");
      var pg = pages[targets[i]], v = PT.vis(pg);
      if (!tile) put(pg, v.W / 2, v.H / 2);
      else {
        // گام بر اساس ابعاد متنِ چرخیده تا تکرارها روی هم نیفتند
        var bw = Math.abs(iw * cs) + Math.abs(ih * sn), bh = Math.abs(iw * sn) + Math.abs(ih * cs);
        var gx = bw + Math.max(20, ih), gy = Math.max(bh * 0.8, ih * 3), row = 0, cnt = 0;
        for (var y = gy / 2; y < v.H + gy / 2 && cnt < 300; y += gy, row++) for (var x = (row % 2 ? gx / 2 : 0); x < v.W + gx / 2 && cnt < 300; x += gx, cnt++) put(pg, x, y);
      }
      if (i % 20 === 19) { PT.tick(); await new Promise(function (r2) { setTimeout(r2, 0); }); }
    }
    doc.setProducer("pptsaz.ir");
    return { bytes: await doc.save(), count: targets.length, pages: doc.getPageCount() };
  }
  $("prev").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل را انتخاب کن.", "err");
    PT.run(async function () { var r = await build(true); await PT.preview(r.bytes, 1, $("pv")); PT.msg("پیش‌نمایش."); });
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل را انتخاب کن.", "err");
    PT.run(async function () {
      var r = await build(false), base = PT.fname(PT.base(cur.file.name), "file") + "-watermark";
      if (cur.image) {
        var js = await PT.openJs(r.bytes.slice().buffer), pg = await PT.renderPage(js, 1, { scale: cur.px / 842 });
        var blob = await PT.canvasBlob(pg.canvas, "image/jpeg", 0.88); PT.free(pg.canvas); js.destroy();
        var bx = PT.done([{ blob: blob, name: base + ".jpg" }, { blob: PT.pdfBlob(await PT.rasterPdf(await PT.openJs(r.bytes.slice().buffer), { dpi: 150, q: 0.85 })), name: base + ".pdf" }], "عکس و PDF واترمارک‌دار");
        bx.appendChild(PT.el("img", { src: PT.blobUrl(blob), alt: "پیش‌نمایش", style: "max-width:100%;max-height:420px;display:block;margin:10px auto" }));
        return;
      }
      var out = r.bytes, flat = $("flat").checked;
      if (flat) { var j2 = await PT.openJs(out.slice().buffer); out = await PT.rasterPdf(j2, { dpi: 150, q: 0.75, label: "تثبیت — " }); j2.destroy(); }
      var box = PT.done([{ blob: PT.pdfBlob(out), name: base + ".pdf" }], PT.fa(r.count) + " صفحه · " + PT.bytes(out.length) + (flat ? " · تثبیت‌شده" : ""));
      var pv = PT.el("div"); box.appendChild(pv); await PT.preview(out, targetsOf()[0] + 1, pv);
    });
  });
  sync();
})();
