/* کم‌حجم کردن PDF تا سقف سامانه: اول بدون افت، بعد فشرده‌سازی عکس‌ها (متن سالم می‌ماند)، و فقط با اجازه‌ی کاربر تبدیل صفحه به عکس. */
(function () {
  "use strict";
  var $ = PT.$, cur = null;
  var IMG = [[2200, 0.8], [1700, 0.68], [1300, 0.55], [950, 0.45]], PAGE = [[140, 0.65], [110, 0.5], [85, 0.4], [70, 0.32]];
  // عکس‌های JPEG داخل PDF را کوچک می‌کند؛ CMYK و عکس‌های خاص دست‌نخورده می‌مانند
  async function shrinkImages(L, doc, maxSide, q) {
    var N = L.PDFName.of.bind(L.PDFName), ctx = doc.context, list = ctx.enumerateIndirectObjects(), changed = 0;
    for (var i = 0; i < list.length; i++) {
      var ref = list[i][0], o = list[i][1];
      if (!(o instanceof L.PDFRawStream) || String(o.dict.get(N("Subtype"))) !== "/Image") continue;
      var filter = String(o.dict.get(N("Filter"))).replace(/[\[\]\s]/g, "");
      if (filter !== "/DCTDecode" || o.dict.has(N("Decode")) || o.dict.has(N("Mask")) || o.contents.length < 30000) continue;
      var cs = ctx.lookup(o.dict.get(N("ColorSpace"))), n = 0;
      if (cs instanceof L.PDFName) n = { "/DeviceRGB": 3, "/DeviceGray": 1 }[String(cs)] || 0;
      else if (cs instanceof L.PDFArray && String(cs.get(0)) === "/ICCBased") { var icc = ctx.lookup(cs.get(1)); n = Number(String(icc.dict.get(N("N")))); }
      if (n !== 3 && n !== 1) continue;
      var bmp; try { bmp = await createImageBitmap(new Blob([o.contents], { type: "image/jpeg" })); } catch (e) { continue; }
      var s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
      var data = new Uint8Array(await PT.readBuf(await PT.canvasBlob(c, "image/jpeg", q))), w = c.width, h = c.height; PT.free(c);
      if (data.length >= o.contents.length * 0.92) continue;
      var dict = o.dict.clone(ctx);
      dict.set(N("Width"), ctx.obj(w)); dict.set(N("Height"), ctx.obj(h)); dict.set(N("ColorSpace"), N("DeviceRGB"));
      dict.set(N("BitsPerComponent"), ctx.obj(8)); dict.set(N("Filter"), N("DCTDecode")); dict.delete(N("DecodeParms")); dict.set(N("Length"), ctx.obj(data.length));
      ctx.assign(ref, L.PDFRawStream.of(dict, data)); changed++;
      PT.tick();
    }
    return changed;
  }
  async function rasterize(L, js, dpi, q) {
    var d = await L.PDFDocument.create();
    for (var i = 1; i <= js.numPages; i++) {
      PT.progress(i - 1, js.numPages, "تبدیل صفحه " + PT.fa(i) + " از " + PT.fa(js.numPages) + "…");
      var r = await PT.renderPage(js, i, { scale: dpi / 72, maxPx: 10000000 });
      var img = await d.embedJpg(new Uint8Array(await PT.readBuf(await PT.canvasBlob(r.canvas, "image/jpeg", q)))); PT.free(r.canvas);
      d.addPage([r.w, r.h]).drawImage(img, { x: 0, y: 0, width: r.w, height: r.h });
      PT.tick();
    }
    return d.save();
  }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      cur = files[0];
      $("fname").textContent = cur.name + " — " + PT.bytes(cur.size);
      $("opts").hidden = false; PT.runOff(false); $("out").textContent = "";
    },
  });
  $("target").addEventListener("change", function () { $("custombox").hidden = this.value !== "custom"; });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    var mb = parseFloat(PT.en($("target").value === "custom" ? $("custom").value : $("target").value).replace("٫", "."));
    if (!(mb > 0)) return PT.msg("سقف حجم را به مگابایت وارد کن.", "err");
    PT.run(async function () {
      var limit = mb * 1048576, buf = await PT.readBuf(cur), L = await PT.pdfLib(), best = null, how = "";
      if (cur.size <= limit) return PT.msg("فایل از همین حالا زیر سقف است (" + PT.bytes(cur.size) + ")؛ نیازی به فشرده‌سازی نیست.", "ok");
      function keep(bytes, label) { if (!best || bytes.length < best.length) { best = bytes; how = label; } return best.length <= limit; }
      PT.msg("مرحله‌ی ۱: بازنویسی بدون افت کیفیت…");
      var doc = await FL.loadPdf(buf); FL.gc(doc);
      var ok = keep(await doc.save({ useObjectStreams: true }), "بدون افت کیفیت");
      for (var i = 0; !ok && i < IMG.length; i++) {
        PT.msg("مرحله‌ی ۲: فشرده‌سازی عکس‌ها (" + PT.fa(i + 1) + " از " + PT.fa(IMG.length) + ")…");
        doc = await FL.loadPdf(buf);
        var n = await shrinkImages(L, doc, IMG[i][0], IMG[i][1]);
        if (!n) continue;
        FL.gc(doc);
        ok = keep(await doc.save({ useObjectStreams: true }), "فشرده‌سازی عکس‌ها؛ متن سالم است");
      }
      if (!ok && $("raster").checked) {
        var js = await PT.openJs(buf);
        for (var k = 0; !ok && k < PAGE.length; k++) ok = keep(await rasterize(L, js, PAGE[k][0], PAGE[k][1]), "صفحه‌ها عکس شده‌اند؛ متن دیگر قابل‌انتخاب نیست");
        js.destroy();
      }
      if (best.length >= cur.size) return PT.msg("این فایل کوچک‌تر نشد." + ($("raster").checked ? "" : " گزینه‌ی «تبدیل صفحه به عکس» را امتحان کن."), "err");
      var box = PT.done([{ blob: PT.pdfBlob(best), name: PT.fname(PT.base(cur.name), "file") + "-small.pdf" }], PT.bytes(cur.size) + " ← " + PT.bytes(best.length));
      box.appendChild(PT.el("p", { "class": "muted", text: "روش: " + how + "." }));
      if (!ok) box.appendChild(PT.el("p", { "class": "msg err", text: "هنوز بالاتر از سقف است." + ($("raster").checked ? " فایل را با ابزار تقسیم PDF چند بخش کن." : " می‌توانی «تبدیل صفحه به عکس» را هم فعال کنی یا فایل را تقسیم کنی.") }));
    });
  });
  PT.runOff(true);
})();
