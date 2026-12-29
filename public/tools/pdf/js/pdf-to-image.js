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
      var maxKb = PT.num("maxkb", 0), long = $("long").checked && pages.length > 1, sheets = [], over = 0;
      if (long && pages.length > 40) throw new Error("برای عکس بلند حداکثر ۴۰ صفحه انتخاب کن.");
      var fmt = maxKb ? "jpg" : $("fmt").value, scale = +$("scale").value, ext = fmt === "png" ? "png" : "jpg", mime = fmt === "png" ? "image/png" : "image/jpeg";
      var base = PT.fname(PT.base(cur.file.name), "page"), outs = [];
      for (i = 0; i < pages.length; i++) {
        PT.progress(i, pages.length, "صفحه " + PT.fa(pages[i] + 1) + " (" + PT.fa(i + 1) + " از " + PT.fa(pages.length) + ")…");
        var r2 = await PT.renderPage(cur.js, pages[i] + 1, { scale: scale });
        var cv = r2.canvas, blob = await PT.canvasBlob(cv, mime, 0.92);
        // سقف حجم هر عکس: اول کیفیت و بعد ابعاد کم می‌شود (فقط JPG)
        for (var q = 0.8, tries = 0; maxKb && blob.size > maxKb * 1024 && tries < 14; tries++) {
          if (q >= 0.4) { blob = await PT.canvasBlob(cv, mime, q); q -= 0.15; }
          else {
            var sm = document.createElement("canvas"); sm.width = Math.round(cv.width * 0.82); sm.height = Math.round(cv.height * 0.82);
            sm.getContext("2d").drawImage(cv, 0, 0, sm.width, sm.height); PT.free(cv); cv = sm; blob = await PT.canvasBlob(cv, mime, 0.6);
          }
        }
        if (maxKb && blob.size > maxKb * 1024) over++;
        if (long) sheets.push(await createImageBitmap(blob));
        PT.free(cv);
        outs.push({ blob: blob, name: base + "-page-" + PT.pad(pages[i] + 1, n) + "." + ext });
        PT.tick();
      }
      if (long) {
        var W = Math.max.apply(null, sheets.map(function (b) { return b.width; })), H = sheets.reduce(function (a, b) { return a + Math.round(b.height * W / b.width) + 8; }, -8);
        var k = Math.min(1, 30000 / H, Math.sqrt(16000000 / (W * H))), c = document.createElement("canvas"), y = 0;
        c.width = Math.round(W * k); c.height = Math.round(H * k);
        var x = c.getContext("2d"); x.fillStyle = "#999"; x.fillRect(0, 0, c.width, c.height);
        sheets.forEach(function (b) { var h = Math.round(b.height * W / b.width); x.drawImage(b, 0, y * k, W * k, h * k); y += h + 8; b.close(); });
        var lb = await PT.canvasBlob(c, mime, 0.88); PT.free(c);
        var one = PT.done([{ blob: lb, name: base + "-long." + ext }], "یک عکس بلند از " + PT.fa(pages.length) + " صفحه · " + PT.bytes(lb.size));
        one.appendChild(PT.el("img", { src: PT.blobUrl(lb), alt: "پیش‌نمایش عکس بلند", style: "max-width:100%;max-height:420px;display:block;margin:10px auto" }));
        return;
      }
      var list;
      if (outs.length === 1) list = outs;
      else {
        var Z = await PT.zip(), z = new Z();
        outs.forEach(function (o) { z.file(o.name, o.blob); });
        list = [{ blob: await z.generateAsync({ type: "blob", compression: "STORE" }), name: base + "-images.zip" }];
      }
      var box = PT.done(list, PT.fa(outs.length) + " تصویر" + (outs.length === 1 ? " · " + PT.bytes(outs[0].blob.size) : ""));
      if (over) box.appendChild(PT.el("p", { "class": "msg err", text: PT.fa(over) + " عکس از سقف حجم بزرگ‌تر ماند؛ وضوح را پایین‌تر بیاور." }));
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
