/* تبدیل PDF به عکس: هر صفحه با PDF.js روی بوم رسم و به PNG یا JPG تبدیل می‌شود؛ چند صفحه در یک ZIP. */
(function () {
  var $ = PT.$, cur = null;
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        if (cur && cur.js) { try { cur.js.destroy(); } catch (e) {} }
        try {
          var buf = await PT.readBuf(files[0]), js = await PT.openJs(buf);
          cur = { file: files[0], js: js, n: js.numPages };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var n = cur.n, pages = [], i, rs = $("ranges").value.trim();
      if (rs) { var r = PT.ranges(rs, n); if (r.err) throw new Error(r.err); pages = r.pages; } else for (i = 0; i < n; i++) pages.push(i);
      if (pages.length > 300) throw new Error("حداکثر ۳۰۰ صفحه در هر بار؛ بازه‌ی کوچک‌تری بنویس.");
      var fmt = $("fmt").value, scale = +$("scale").value, ext = fmt === "png" ? "png" : "jpg", mime = fmt === "png" ? "image/png" : "image/jpeg";
      var base = PT.fname(PT.base(cur.file.name), "page"), outs = [];
      for (i = 0; i < pages.length; i++) {
        PT.progress(i, pages.length, "صفحه " + PT.fa(pages[i] + 1) + " (" + PT.fa(i + 1) + " از " + PT.fa(pages.length) + ")…");
        var r2 = await PT.renderPage(cur.js, pages[i] + 1, { scale: scale });
        var blob = await PT.canvasBlob(r2.canvas, mime, 0.92); PT.free(r2.canvas);
        outs.push({ blob: blob, name: base + "-page-" + PT.pad(pages[i] + 1, n) + "." + ext });
        PT.tick();
      }
      var list;
      if (outs.length === 1) list = outs;
      else {
        var Z = await PT.zip(), z = new Z();
        outs.forEach(function (o) { z.file(o.name, o.blob); });
        list = [{ blob: await z.generateAsync({ type: "blob", compression: "STORE" }), name: base + "-images.zip" }];
      }
      var box = PT.done(list, PT.fa(outs.length) + " تصویر");
      if (outs.length > 1) {
        var g = PT.el("div", { "class": "pgrid" });
        outs.slice(0, 24).forEach(function (o) {
          var u = PT.blobUrl(o.blob);
          g.appendChild(PT.el("a", { "class": "pcell", href: u, download: o.name, title: "دانلود " + o.name }, [PT.el("img", { src: u, alt: o.name, loading: "lazy" }), PT.el("div", { "class": "plab", text: "⬇ " + PT.fa(o.name.replace(/.*-page-0*(\d+)\..*/, "$1")) })]));
        });
        box.appendChild(g);
        if (outs.length > 24) box.appendChild(PT.el("p", { "class": "muted", text: "پیش‌نمایش ۲۴ صفحه‌ی اول؛ همه‌ی تصویرها داخل ZIP است." }));
      }
    });
  });
})();
