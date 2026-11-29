/* کم‌حجم کردن PDF تصویری (اسکن): هر صفحه با PDF.js رسم، با کیفیت و وضوح انتخابی JPEG می‌شود و در PDF تازه می‌نشیند.
   متن قابل‌انتخاب و لینک‌ها از بین می‌روند؛ فقط برای فایل‌هایی است که از اول عکس‌اند. */
(function () {
  var $ = PT.$, cur = null, hasText = false;
  var PRESETS = { high: [200, 0.8], balanced: [150, 0.65], small: [110, 0.5], tiny: [85, 0.4] };
  function sync() { PT.runOff(!cur || (hasText && !$("force").checked)); }
  $("force").addEventListener("change", sync);
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        if (cur && cur.js) { try { cur.js.destroy(); } catch (e) {} }
        try {
          var js = await PT.openJs(await PT.readBuf(files[0]));
          cur = { file: files[0], js: js, n: js.numPages }; hasText = false; $("force").checked = false;
          // نمونه‌گیری: اگر صفحه‌های اول متن واقعی دارند، تبدیل به عکس متن را از دسترس می‌برد
          var chars = 0, s = Math.min(3, cur.n);
          for (var i = 1; i <= s; i++) { var pg = await js.getPage(i), tc = await pg.getTextContent(); pg.cleanup(); tc.items.forEach(function (it) { chars += (it.str || "").replace(/\s/g, "").length; }); }
          hasText = chars / s > 40;
          $("textwarn").hidden = !hasText;
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false;
          if (cur.n > 200) PT.msg("فایل " + PT.fa(cur.n) + " صفحه دارد؛ پردازش روی گوشی ممکن است چند دقیقه طول بکشد.");
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
        sync();
      });
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var pr = PRESETS[$("preset").value], gray = $("gray").checked, L = await PT.pdfLib(), d = await L.PDFDocument.create();
      for (var i = 1; i <= cur.n; i++) {
        PT.progress(i - 1, cur.n, "صفحه " + PT.fa(i) + " از " + PT.fa(cur.n) + "…");
        var r = await PT.renderPage(cur.js, i, { scale: pr[0] / 72, maxPx: 12000000 }), c = r.canvas;
        if (gray) {
          var x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), a = im.data;
          for (var k = 0; k < a.length; k += 4) { var g = (a[k] * 0.299 + a[k + 1] * 0.587 + a[k + 2] * 0.114) | 0; a[k] = a[k + 1] = a[k + 2] = g; }
          x.putImageData(im, 0, 0);
        }
        var buf = await PT.readBuf(await PT.canvasBlob(c, "image/jpeg", pr[1])); PT.free(c);
        var img = await d.embedJpg(new Uint8Array(buf)), pg = d.addPage([r.w, r.h]);
        pg.drawImage(img, { x: 0, y: 0, width: r.w, height: r.h });
        PT.tick(); await new Promise(function (r2) { setTimeout(r2, 0); });
      }
      d.setProducer("pptsaz.ir");
      var out = await d.save(), before = cur.file.size, after = out.length, pct = Math.round((1 - after / before) * 100);
      var box = PT.done([{ blob: PT.pdfBlob(out), name: PT.fname(PT.base(cur.file.name), "file") + "-compressed.pdf" }], PT.bytes(before) + " ← " + PT.bytes(after));
      box.appendChild(PT.el("p", { "class": pct > 0 ? "muted" : "msg err", text: pct > 0 ? "حجم " + PT.fa(pct) + "٪ کم شد." : "فایل تازه از فایل اصلی کوچک‌تر نشد؛ فایل اصلی را نگه دار یا کیفیت را پایین‌تر بیاور." }));
    });
  });
  sync();
})();
