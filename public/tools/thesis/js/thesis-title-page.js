/* صفحه‌ی عنوان و جلد پایان‌نامه: صفحه‌ی A4 روی بوم مرورگر رسم می‌شود (حروف فارسی درست و چسبیده) و همان تصویر PNG یا PDF می‌شود. */
(function () {
  "use strict";
  var $ = PX.$, W = 595.28, H = 841.89, logo = null, busy = false;
  var IDS = ["uni", "fac", "dep", "deg", "major", "branch", "ttl", "sup", "adv", "author", "date", "kind", "font", "color", "frame", "bism", "enTitle", "enAuthor", "enSup", "enUni", "enFac", "enMajor", "enDate", "mt", "mr", "mb", "ml"];
  var FONTS = { nazanin: ["ThNazanin", "ThTitr"], vazir: ["Vazirmatn", "Vazirmatn"] };
  var loading = null;
  function loadFonts() {
    if (loading) return loading;
    var list = [["ThNazanin", "BNazanin.ttf", "400"], ["ThNazanin", "BNazanin-Bold.ttf", "700"], ["ThTitr", "BTitr-Bold.ttf", "700"], ["Vazirmatn", "Vazirmatn-Regular.woff2", "400"], ["Vazirmatn", "Vazirmatn-Bold.woff2", "700"]];
    loading = Promise.all(list.map(function (f) {
      return new FontFace(f[0], "url(/fonts/" + f[1] + ")", { weight: f[2] }).load().then(function (x) { document.fonts.add(x); });
    })).catch(function () { loading = null; PX.msg("فونت بارگذاری نشد؛ اینترنت را بررسی کن.", "err"); });
    return loading;
  }
  function val(id) { return $(id).value.trim(); }
  function names(id) { return $(id).value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean); }
  function wrap(x, text, max) {
    var out = [];
    text.split("\n").forEach(function (par) {
      var line = "";
      par.split(/\s+/).filter(Boolean).forEach(function (w) {
        var t = line ? line + " " + w : w;
        if (line && x.measureText(t).width > max) { out.push(line); line = w; } else line = t;
      });
      if (line) out.push(line);
    });
    return out;
  }
  // بلوک‌های متن صفحه: {t متن، s اندازه، f قلم، w وزن، gap فاصله‌ی قبل}
  function blocks() {
    var f = FONTS[$("font").value] || FONTS.nazanin, b = [];
    function add(t, s, gap, o) { if (t) b.push({ t: t, s: s, gap: gap || 0, f: (o && o.head) ? f[1] : f[0], w: (o && (o.bold || o.head)) ? 700 : 400 }); }
    if ($("bism").checked) add("بسم الله الرحمن الرحیم", 14, 0);
    if (logo) b.push({ img: logo, s: 90, gap: 8 });
    add(val("uni"), 20, 10, { bold: true });
    add(val("fac"), 16, 0, { bold: true });
    add(val("dep"), 14, 0);
    var line = "پایان‌نامه برای دریافت درجه‌ی " + (val("deg") || "کارشناسی ارشد");
    if (val("major")) line += " در رشته‌ی " + val("major");
    if (val("branch")) line += " گرایش " + val("branch");
    if ($("deg").value === "دکتری تخصصی") line = line.replace("پایان‌نامه", "رساله");
    add(line, 14, 28);
    add("عنوان:", 14, 26);
    add(val("ttl") || "عنوان پایان‌نامه", 24, 6, { head: true });
    var sup = names("sup"), adv = names("adv");
    if (sup.length) { add(sup.length > 1 ? "استادان راهنما:" : "استاد راهنما:", 14, 34, { bold: true }); sup.forEach(function (n) { add(n, 16); }); }
    if (adv.length) { add(adv.length > 1 ? "استادان مشاور:" : "استاد مشاور:", 14, 16, { bold: true }); adv.forEach(function (n) { add(n, 16); }); }
    add("نگارش:", 14, 24, { bold: true });
    add(val("author") || "نام و نام خانوادگی", 18, 0, { bold: true });
    return b;
  }
  function draw(canvas, scale, kind) {
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    var x = canvas.getContext("2d"), cover = kind === "cover", bg = cover ? $("color").value : "#ffffff", fg = cover ? "#f6e7b0" : "#111111";
    x.setTransform(scale, 0, 0, scale, 0, 0);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    if ($("frame").checked) { x.strokeStyle = fg; x.lineWidth = 2; x.strokeRect(28, 28, W - 56, H - 56); x.lineWidth = 0.7; x.strokeRect(34, 34, W - 68, H - 68); }
    x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "rtl";
    var list = blocks(), max = W - 150, date = val("date"), room = H - 70 - (date ? 100 : 60);
    function layout(k) {
      var total = 0;
      list.forEach(function (b) {
        total += b.gap * k;
        if (b.img) { b.h = b.s * k; total += b.h; return; }
        b.font = b.w + " " + (b.s * k) + "px " + b.f + ",Vazirmatn,Tahoma,sans-serif";
        x.font = b.font; b.lines = wrap(x, b.t, max); b.lh = b.s * k * 1.75; total += b.lh * b.lines.length;
      });
      return total;
    }
    var k = 1; while (layout(k) > room && k > 0.4) k -= 0.04;
    var y = 62;
    list.forEach(function (b) {
      y += b.gap * k;
      if (b.img) { var iw = b.img.width, ih = b.img.height, r = Math.min(b.h / ih, max / iw); x.drawImage(b.img, (W - iw * r) / 2, y, iw * r, ih * r); y += b.h; return; }
      x.font = b.font;
      b.lines.forEach(function (l) { x.fillText(l, W / 2, y + b.lh / 2); y += b.lh; });
    });
    if (date) { x.font = "700 14px " + (FONTS[$("font").value] || FONTS.nazanin)[0] + ",Vazirmatn,sans-serif"; x.fillText(date, W / 2, H - 70); }
  }
  var preview = PX.debounce(function () { loadFonts().then(function () { draw($("pv"), 1.5, $("kind").value); }); }, 150);
  function blob(c, type, q) { return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error("ساخت تصویر ناموفق بود.")); }, type, q); }); }
  function save(name, b) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function run(fn) {
    if (busy) return; busy = true; PX.msg("در حال ساخت…");
    loadFonts().then(fn).then(function () { PX.msg("فایل آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }).then(function () { busy = false; });
  }
  function fileName(kind) { return kind === "cover" ? "thesis-cover" : "thesis-title-page"; }
  $("png").onclick = function () {
    run(function () {
      var c = document.createElement("canvas"), kind = $("kind").value; draw(c, 300 / 72, kind);
      return blob(c, "image/png").then(function (b) { save(fileName(kind) + ".png", b); c.width = c.height = 0; });
    });
  };
  function pdf(kinds, name) {
    run(function () {
      return PT.pdfLib().then(function (L) {
        return L.PDFDocument.create().then(function (doc) {
          return kinds.reduce(function (p, kind) {
            return p.then(function () {
              var c = document.createElement("canvas"); draw(c, 300 / 72, kind);
              return blob(c, "image/png").then(PT.readBuf).then(function (buf) { c.width = c.height = 0; return doc.embedPng(buf); })
                .then(function (img) { doc.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H }); });
            });
          }, Promise.resolve()).then(function () { return doc.save(); }).then(function (bytes) { save(name + ".pdf", new Blob([bytes], { type: "application/pdf" })); });
        });
      });
    });
  }
  $("pdf").onclick = function () { pdf([$("kind").value], fileName($("kind").value)); };
  $("both").onclick = function () { pdf(["cover", "title"], "thesis-cover-and-title"); };
  $("word").onclick = function () {
    if (busy) return;
    var m = {}, bad = false;
    [["top", "mt", 3], ["right", "mr", 3.5], ["bottom", "mb", 2.5], ["left", "ml", 2.5]].forEach(function (x) { m[x[0]] = TX.num(val(x[1]), x[2]); if (!(m[x[0]] >= 0.5 && m[x[0]] <= 7)) bad = true; });
    if (bad) return PX.msg("حاشیه‌ها را به سانتی‌متر (بین ۰٫۵ تا ۷) بنویس.", "err");
    var info = { uni: val("uni"), fac: val("fac"), dep: val("dep"), deg: $("deg").value, major: val("major"), branch: val("branch"), title: val("ttl"), sup: names("sup"), adv: names("adv"), author: val("author"), date: val("date"), m: m,
      en: { title: val("enTitle"), author: val("enAuthor"), sup: val("enSup"), uni: val("enUni"), fac: val("enFac"), major: val("enMajor"), date: val("enDate") } };
    busy = true; PX.msg("در حال ساخت…");
    PT.zip().then(function (Z) { return TD.fill(new Z(), info).generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }); })
      .then(function (b) { save("thesis-template.docx", b); PX.msg("قالب Word آماده شد ✓ در Word پیام به‌روزرسانی فیلدها را «Yes» بزن تا فهرست‌ها ساخته شوند.", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); })
      .then(function () { busy = false; });
  };
  $("logo").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    var img = new Image(), u = URL.createObjectURL(f);
    img.onload = function () { logo = img; URL.revokeObjectURL(u); preview(); };
    img.onerror = function () { URL.revokeObjectURL(u); PX.msg("این فایل تصویر معتبری نیست.", "err"); };
    img.src = u;
  });
  $("nologo").onclick = function () { logo = null; $("logo").value = ""; preview(); };
  TX.persist("title", IDS);
  PX.watch(IDS, preview, 0);
  preview();
})();
