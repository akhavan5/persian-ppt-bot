/* کم‌حجم کردن عکس: کیفیت، حداکثر ابعاد و «حجم هدف» (جست‌وجوی دودویی روی کیفیت و در صورت نیاز کوچک‌کردن ابعاد). همه‌چیز در مرورگر. */
(function () {
  var $ = PT.$;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس" });
  IT.slider("q", "qv", "٪");
  [].forEach.call(document.querySelectorAll("[data-kb]"), function (b) { b.addEventListener("click", function () { $("target").value = b.getAttribute("data-kb"); }); });
  function srcFmt(f) { return /png/i.test(f.type) || /\.png$/i.test(f.name) ? "png" : /webp/i.test(f.type) || /\.webp$/i.test(f.name) ? "webp" : /jpe?g/i.test(f.type) || /\.jpe?g$/i.test(f.name) ? "jpg" : "other"; }
  async function one(file, o) {
    var im = await IT.load(file), w = im.w, h = im.h, sf = srcFmt(file), notes = [];
    if (o.target && file.size <= o.target * 1024 && !o.maxd && sf !== "other") { IT.release(im); return { blob: file, fmt: sf, dim: PT.fa(w) + "×" + PT.fa(h), notes: ["از قبل کوچک‌تر از حجم هدف بود؛ همان اصل نگه داشته شد"] }; }
    var fmt = o.fmt === "same" ? (sf === "other" ? "jpg" : sf) : o.fmt;
    if (fmt === "webp" && !IT.webpOk()) { fmt = "jpg"; notes.push("WebP پشتیبانی نشد؛ JPG ساخته شد"); }
    if (o.target && fmt === "png") { fmt = "jpg"; notes.push("برای رسیدن به حجم هدف به JPG تبدیل شد"); }
    var k = o.maxd ? Math.min(1, o.maxd / Math.max(w, h)) : 1, bg = fmt === "jpg" ? "#ffffff" : null;
    function make(s) { return IT.resample(im.img, w, h, w * s, h * s, bg); }
    var s = k, c = make(s), blob, q = o.q;
    if (!o.target) { blob = await IT.encode(c, fmt, q); }
    else {
      var T = o.target * 1024, tries = 0;
      for (;;) {
        var hi = await IT.encode(c, fmt, 0.95);
        if (hi.size <= T) { blob = hi; break; }
        var lo = await IT.encode(c, fmt, 0.05);
        if (lo.size <= T) {
          var a = 0.05, b = 0.95; blob = lo;
          for (var i = 0; i < 7; i++) { var m = (a + b) / 2, t = await IT.encode(c, fmt, m); if (t.size <= T) { blob = t; a = m; } else b = m; }
          break;
        }
        if (++tries > 14 || Math.min(c.width, c.height) < 80) { blob = lo; notes.push("به حجم هدف نرسید؛ کوچک‌ترین نتیجه‌ی ممکن ساخته شد"); break; }
        PT.free(c); s *= 0.82; c = make(s); PT.tick(); await IT.sleep();
      }
      if (s < k) notes.push("ابعاد به " + PT.fa(c.width) + "×" + PT.fa(c.height) + " کاهش یافت");
    }
    var dim = c.width + "×" + c.height; PT.free(c); IT.release(im);
    var keep = false;
    if (!o.target && blob.size >= file.size && fmt === sf && k === 1) { keep = true; blob = file; notes.push("از فایل اصلی کوچک‌تر نشد؛ همان اصل نگه داشته شد"); }
    return { blob: blob, fmt: keep ? sf : fmt, dim: dim, notes: notes };
  }
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var t = IT.num("target", 0, 0, 100000), o = { fmt: $("fmt").value, q: +$("q").value / 100, maxd: +$("maxd").value, target: t || 0 };
      var out = [], rows = [], used = {}, tb = 0, ta = 0;
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "عکس " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var f = items[i].file, r;
        try { r = await one(f, o); } catch (e) { if (e && e.cancel) throw e; rows.push([f.name, PT.bytes(f.size), "—", e.message || "خطا"]); continue; }
        var nm = IT.uniq(IT.base(f.name) + "-compressed." + IT.ext(r.fmt), used);
        out.push({ blob: r.blob, name: nm }); tb += f.size; ta += r.blob.size;
        rows.push([f.name, PT.bytes(f.size), PT.bytes(r.blob.size), IT.pct(f.size, r.blob.size) + (r.notes.length ? " — " + r.notes.join("؛ ") : "")]);
        PT.tick(); await IT.sleep();
      }
      if (!out.length) { PT.msg("هیچ عکسی پردازش نشد.", "err"); return; }
      var box = await IT.deliver(out, out.length > 1 ? PT.fa(out.length) + " عکس · " + IT.pct(tb, ta) : IT.pct(tb, ta), "compressed-images");
      IT.table(box, ["فایل", "حجم قبل", "حجم بعد", "نتیجه"], rows);
    });
  });
  $("clear").addEventListener("click", L.clear);
})();
