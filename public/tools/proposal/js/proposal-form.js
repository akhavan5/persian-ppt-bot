/* فرم پروپوزال ← Word و PDF. PDF روی بوم مرورگر صفحه‌بندی می‌شود تا حروف فارسی درست و چسبیده بمانند. */
(function () {
  "use strict";
  var $ = PX.$, W = 595.28, H = 841.89, M = 57, busy = false;
  var META = [["uni", "دانشگاه و دانشکده"], ["author", "دانشجو"], ["major", "رشته و مقطع"], ["sup", "استاد راهنما"]];
  var SECTIONS = [["problem", "بیان مسئله"], ["need", "اهمیت و ضرورت پژوهش"], ["goals", "اهداف پژوهش"], ["questions", "سؤال‌های پژوهش"], ["hypo", "فرضیه‌های پژوهش"], ["method", "روش پژوهش"], ["pop", "جامعه، نمونه و روش نمونه‌گیری"], ["tools", "ابزار گردآوری و روش تحلیل داده‌ها"], ["refs", "منابع"]];
  var LISTS = { goals: 1, questions: 1, hypo: 1 };
  function v(id) { return $(id).value.trim(); }
  function blocks() {
    var out = [{ title: "پیشنهاده (پروپوزال) پژوهش" }];
    if (v("ttl")) out.push({ h: "عنوان" }, { p: v("ttl") });
    var meta = META.filter(function (m) { return v(m[0]); }).map(function (m) { return [m[1], v(m[0])]; });
    if (meta.length) out.push({ table: { head: ["مشخصه", "مقدار"], rows: meta } });
    SECTIONS.forEach(function (s) {
      var text = v(s[0]); if (!text) return;
      if (LISTS[s[0]]) text = text.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x, i) { return PX.fa(i + 1) + ". " + x.replace(/^[0-9۰-۹]+\s*[.)\-–]\s*/, ""); }).join("\n");
      out.push({ h: s[1] }, { p: text });
    });
    return out;
  }
  function filled() { return ["ttl"].concat(SECTIONS.map(function (s) { return s[0]; })).filter(function (id) { return v(id); }).length; }
  function ready() { if (filled()) return true; PX.msg("دست‌کم عنوان یا یکی از بخش‌ها را بنویس.", "err"); return false; }
  // متن را به صفحه‌ها می‌شکند؛ جدول مشخصات در PDF به شکل سطرهای «مشخصه: مقدار» می‌آید
  function pages() {
    var probe = document.createElement("canvas").getContext("2d"), list = [[]], y = M;
    probe.direction = "rtl";
    function put(text, size, bold, gap, center, keep) {
      var font = (bold ? "700 " : "400 ") + size + "px Vazirmatn,Tahoma,sans-serif", lh = size * 1.9, max = W - 2 * M;
      probe.font = font;
      y += gap;
      text.split("\n").forEach(function (par) {
        var lines = [], line = "";
        par.split(/[ \t]+/).forEach(function (w) {
          var t = line ? line + " " + w : w;
          if (line && probe.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
          while (probe.measureText(line).width > max && line.length > 1) {
            var n = line.length - 1; while (n > 1 && probe.measureText(line.slice(0, n)).width > max) n--;
            lines.push(line.slice(0, n)); line = line.slice(n);
          }
        });
        lines.push(line);
        lines.forEach(function (l) {
          if (y + lh + (keep ? 40 : 0) > H - M) { list.push([]); y = M; }
          list[list.length - 1].push({ t: l, font: font, y: y + lh / 2, center: center });
          y += lh;
        });
      });
    }
    blocks().forEach(function (b) {
      if (b.title != null) put(b.title, 17, true, 0, true);
      else if (b.h != null) put(b.h, 13.5, true, 12, false, true);
      else if (b.table) b.table.rows.forEach(function (r) { put(r[0] + ": " + r[1], 11.5, false, 0); });
      else put(b.p, 11.5, false, 0);
    });
    return list;
  }
  function render(lines, no) {
    var c = document.createElement("canvas"), k = 200 / 72;
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    var x = c.getContext("2d"); x.scale(k, k); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#111"; x.direction = "rtl"; x.textBaseline = "middle";
    lines.forEach(function (l) { x.font = l.font; x.textAlign = l.center ? "center" : "right"; x.fillText(l.t, l.center ? W / 2 : W - M, l.y); });
    x.font = "400 10px Vazirmatn,sans-serif"; x.textAlign = "center"; x.fillText(PX.fa(no), W / 2, H - 28);
    return c;
  }
  $("docx").onclick = function () { if (ready()) PR.docx("proposal.docx", blocks()); };
  $("pdf").onclick = function () {
    if (busy || !ready()) return;
    busy = true; PX.msg("در حال ساخت PDF…");
    var fonts = document.fonts ? Promise.all([document.fonts.load("400 12px Vazirmatn", "آ"), document.fonts.load("700 12px Vazirmatn", "آ")]).catch(function () {}) : Promise.resolve();
    fonts.then(PT.pdfLib).then(async function (L) {
      var doc = await L.PDFDocument.create(), list = pages();
      for (var i = 0; i < list.length; i++) {
        var c = render(list[i], i + 1), blob = await PT.canvasBlob(c, "image/jpeg", 0.92);
        var img = await doc.embedJpg(await PT.readBuf(blob)); c.width = c.height = 0;
        doc.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H });
      }
      PR.save("proposal.pdf", new Blob([await doc.save()], { type: "application/pdf" }));
      PX.msg("فایل PDF آماده‌ی دانلود شد (" + PX.fa(list.length) + " صفحه) ✓", "ok");
    }).catch(function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }).then(function () { busy = false; });
  };
  var ids = ["ttl"].concat(META.map(function (m) { return m[0]; }), SECTIONS.map(function (s) { return s[0]; }));
  TX.persist("proposal-form", ids);
  function count() { PX.stats("stat", [["بخش پرشده", PX.fa(filled()) + " از " + PX.fa(SECTIONS.length + 1)]]); }
  PX.watch(ids, count, 150);
  $("clr").onclick = function () {
    if (!window.confirm("همه‌ی کادرهای فرم پاک شود؟")) return;
    ids.forEach(function (id) { $(id).value = ""; PX.fire($(id)); });
  };
  count();
})();
