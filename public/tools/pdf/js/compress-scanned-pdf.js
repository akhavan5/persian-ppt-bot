/* کم‌حجم کردن PDF تصویری (اسکن): هر صفحه با PDF.js رسم، با کیفیت و وضوح انتخابی JPEG می‌شود و در PDF تازه می‌نشیند.
   متن قابل‌انتخاب و لینک‌ها از بین می‌روند؛ فقط برای فایل‌هایی است که از اول عکس‌اند. */
(function () {
  var $ = PT.$, cur = null, hasText = false;
  var PRESETS = { high: [200, 0.8], balanced: [150, 0.65], small: [110, 0.5], tiny: [85, 0.4] };
  function sync() { PT.runOff(!cur || (hasText && !$("force").checked)); }
  $("force").addEventListener("change", sync);
  function mode() { $("tbox").hidden = $("preset").value !== "target"; }
  $("preset").addEventListener("change", mode); mode();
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
      var mode = $("preset").value, gray = $("gray").checked, before = cur.file.size, out, note = "";
      if (mode === "target") {
        var max = PT.num("target", 0) * ($("unit").value === "mb" ? 1048576 : 1024);
        if (!(max >= 20 * 1024)) throw new Error("حجم هدف را بنویس (دست‌کم ۲۰ کیلوبایت).");
        if (before <= max) throw new Error("فایل همین حالا " + PT.bytes(before) + " است و از حجم هدف کوچک‌تر است؛ نیازی به کم‌حجم کردن نیست.");
        var r = await PT.fit(function (l, i) { return PT.rasterPdf(cur.js, { dpi: l[0], q: l[1], gray: gray, label: "تلاش با وضوح " + PT.fa(l[0]) + " — " }); }, max);
        out = r.bytes;
        note = r.ok ? "✅ زیر حجم هدف (" + PT.bytes(max) + ") شد؛ وضوح حدود " + PT.fa(PT.LEVELS[r.level][0]) + " DPI. پیش از ارسال، خوانا بودن را در پیش‌نمایش ببین."
          : "⚠ با این تعداد صفحه زیر " + PT.bytes(max) + " نشد؛ کوچک‌ترین حالت ساخته شد. گزینه‌ی سیاه‌وسفید را بزن یا فایل را با «جدا کردن بر اساس حجم» چند تکه کن.";
      } else {
        var pr = PRESETS[mode];
        out = await PT.rasterPdf(cur.js, { dpi: pr[0], q: pr[1], gray: gray });
      }
      var after = out.length, pct = Math.round((1 - after / before) * 100);
      var box = PT.done([{ blob: PT.pdfBlob(out), name: PT.fname(PT.base(cur.file.name), "file") + "-compressed.pdf" }], PT.bytes(before) + " ← " + PT.bytes(after));
      box.appendChild(PT.el("p", { "class": pct > 0 ? "muted" : "msg err", text: pct > 0 ? "حجم " + PT.fa(pct) + "٪ کم شد." : "فایل تازه از فایل اصلی کوچک‌تر نشد؛ فایل اصلی را نگه دار یا کیفیت را پایین‌تر بیاور." }));
      if (note) box.appendChild(PT.el("p", { "class": "muted", text: note }));
      var pv = PT.el("div"); box.appendChild(pv); await PT.preview(out, 1, pv);
    });
  });
  sync();
})();
