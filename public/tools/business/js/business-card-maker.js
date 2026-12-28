/* کارت ویزیت: رسم روی canvas با وضوح ۳۰۰ نقطه در اینچ؛ PNG، PDF تک‌کارت (با حاشیه‌ی برش اختیاری) و برگه‌ی A4. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("card")) return;
  var $ = PX.$, v = BZ.val, DPI = 300, BLEED = 3, logo = null, fonts = {};
  var FIELDS = ["name", "role", "company", "phone", "email", "web", "address", "template", "color", "font", "size", "qr", "bleed", "back"];
  TX.persist("bizcard", FIELDS);
  function px(mm) { return Math.round(mm / 25.4 * DPI); }
  function size() { var s = $("size").value.split("x"); return { w: +s[0], h: +s[1] }; }
  function font() {
    if ($("font").value === "Vazirmatn") return (document.fonts ? Promise.all([document.fonts.load("400 40px Vazirmatn", "نام"), document.fonts.load("700 40px Vazirmatn", "نام")]).catch(function () {}) : Promise.resolve()).then(function () { return "Vazirmatn"; });
    return fonts.naz || (fonts.naz = Promise.all([["/fonts/BNazanin.ttf", "400"], ["/fonts/BNazanin-Bold.ttf", "700"]].map(function (p) {
      return new FontFace("CardNazanin", "url(" + p[0] + ")", { weight: p[1] }).load().then(function (f) { document.fonts.add(f); });
    })).then(function () { return "CardNazanin"; }, function () { delete fonts.naz; return "Vazirmatn"; }));
  }
  function contacts() {
    return [["📞", v("phone")], ["✉", v("email")], ["🌐", v("web")], ["📍", v("address")]].filter(function (c) { return c[1]; });
  }
  function vcard() {
    var clean = function (s) { return s.replace(/[\\;,]/g, "\\$&"); };
    var o = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + clean(v("name") || v("company"))];
    if (v("company")) o.push("ORG:" + clean(v("company")));
    if (v("role")) o.push("TITLE:" + clean(v("role")));
    if (v("phone")) o.push("TEL:" + PX.en(v("phone")).replace(/[^\d+]/g, ""));
    if (v("email")) o.push("EMAIL:" + v("email"));
    if (v("web")) o.push("URL:" + v("web"));
    return o.concat("END:VCARD").join("\n");
  }
  function qr(x, text, left, top, side) {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
    var q = qrcode(0, "M"); q.addData(text); q.make();
    var n = q.getModuleCount(), cell = Math.floor(side / (n + 4)), box = cell * (n + 4);
    x.fillStyle = "#fff"; x.fillRect(left, top, box, box); x.fillStyle = "#000";
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(left + (c + 2) * cell, top + (r + 2) * cell, cell, cell);
  }
  // bleed: میلی‌متر اضافه دور کارت؛ محتوا همیشه داخل محدوده‌ی امن می‌ماند
  function render(c, fam, side, bleed) {
    var s = size(), W = px(s.w), H = px(s.h), B = px(bleed), color = $("color").value, t = $("template").value;
    c.width = W + 2 * B; c.height = H + 2 * B;
    var x = c.getContext("2d");
    x.direction = "rtl"; x.textBaseline = "middle";
    function text(str, tx, ty, sz, bold, fill, max, align) {
      x.font = (bold ? "700 " : "400 ") + sz + "px " + fam + ",Tahoma,sans-serif"; x.fillStyle = fill; x.textAlign = align || "right"; x.fillText(str, tx, ty, max);
    }
    function mark(cx, cy, mw, mh) { var k = Math.min(mw / logo.width, mh / logo.height); x.drawImage(logo, cx - logo.width * k / 2, cy - logo.height * k / 2, logo.width * k, logo.height * k); }
    if (side === "back") {
      x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      var mx = c.width / 2, cy = c.height / 2;
      if (logo) { x.fillStyle = "#fff"; x.fillRect(mx - px(17), cy - px(16), px(34), px(20)); mark(mx, cy - px(6), px(30), px(16)); cy += px(9); }
      text(v("company") || v("name"), mx, cy, px(5.4), true, "#fff", W - px(12), "center");
      if (v("web")) text(v("web"), mx, cy + px(8), px(3), false, "#fff", W - px(12), "center");
      return;
    }
    var dark = t === "solid", ink = dark ? "#fff" : "#1f2937", accent = dark ? "#fff" : color;
    x.fillStyle = dark ? color : "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = color;
    if (t === "stripe") x.fillRect(c.width - B - px(4), 0, B + px(4), c.height);
    if (t === "band") x.fillRect(0, c.height - B - px(7), c.width, B + px(7));
    var right = B + W - px(t === "stripe" ? 9 : 6), left = B + px(6), wide = right - left;
    var foot = B + H - px(t === "band" ? 11 : 5);
    var qs = $("qr").checked ? px(17) : 0;
    if (qs) qr(x, vcard(), left, foot - qs, qs);
    if (logo) {
      if (dark) { x.fillStyle = "#fff"; x.fillRect(left, B + px(5), px(18), px(13)); }
      mark(left + px(9), B + px(11.5), px(16), px(11));
    }
    var head = wide - (logo ? px(20) : 0);
    text(v("name") || "نام و نام خانوادگی", right, B + px(9), px(5), true, accent, head);
    if (v("role")) text(v("role"), right, B + px(15.5), px(3), false, ink, head);
    if (v("company")) text(v("company"), right, B + px(20.5), px(3.2), true, ink, head);
    var list = contacts(), step = Math.min(px(5.2), (foot - B - px(25)) / Math.max(1, list.length));
    var max = wide - (qs ? qs + px(2) : 0) - px(5);
    list.forEach(function (it, i) {
      var y = foot - (list.length - 1 - i) * step - step / 2;
      text(it[0], right, y, px(2.6), false, accent);
      x.direction = it[0] === "📍" ? "rtl" : "ltr";
      text(it[0] === "📞" ? PX.fa(it[1]) : it[1], right - px(4.5), y, px(2.7), false, ink, max);
      x.direction = "rtl";
    });
  }
  var seq = 0;
  function preview() {
    var mine = ++seq;
    font().then(function (fam) {
      if (mine !== seq) return;
      try { render($("card"), fam, "front", 0); $("cardback").hidden = !$("back").checked; if ($("back").checked) render($("cardback"), fam, "back", 0); PX.msg(""); }
      catch (e) { PX.msg("متن برای کد QR بیش از حد بلند است؛ نشانی یا نام را کوتاه کن.", "err"); }
    });
  }
  function sides() { return $("back").checked ? ["front", "back"] : ["front"]; }
  async function canvases(bleed) {
    var fam = await font();
    return sides().map(function (s) { var c = document.createElement("canvas"); render(c, fam, s, bleed); return c; });
  }
  function fail(e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }
  $("png").onclick = async function () {
    try {
      var list = await canvases($("bleed").checked ? BLEED : 0);
      // دو رو در یک ZIP، تا مرورگر جلوی دانلود دوم را نگیرد
      if (list.length === 1) TE.save("business-card.png", await PT.canvasBlob(list[0], "image/png"));
      else {
        var Z = await PT.zip(), zip = new Z();
        for (var i = 0; i < list.length; i++) zip.file((i ? "card-back" : "card-front") + ".png", await PT.canvasBlob(list[i], "image/png"));
        TE.save("business-card.zip", await zip.generateAsync({ type: "blob" }));
      }
      PX.msg("تصویر کارت آماده شد ✓", "ok");
    } catch (e) { fail(e); }
  };
  var PT_MM = 72 / 25.4;
  async function embed(doc, c) { return doc.embedPng(new Uint8Array(await PT.readBuf(await PT.canvasBlob(c, "image/png")))); }
  $("pdf").onclick = async function () {
    try {
      var bleed = $("bleed").checked ? BLEED : 0, s = size(), L = await PT.pdfLib(), doc = await L.PDFDocument.create();
      var list = await canvases(bleed), W = (s.w + 2 * bleed) * PT_MM, H = (s.h + 2 * bleed) * PT_MM;
      for (var i = 0; i < list.length; i++) doc.addPage([W, H]).drawImage(await embed(doc, list[i]), { x: 0, y: 0, width: W, height: H });
      TE.save("business-card.pdf", PT.pdfBlob(await doc.save())); PX.msg("PDF کارت آماده شد ✓", "ok");
    } catch (e) { fail(e); }
  };
  // برگه‌ی A4: دو ستون و پنج ردیف با خط‌های برش؛ صفحه‌ی پشت برای چاپ دورو
  $("sheet").onclick = async function () {
    try {
      var s = size(), L = await PT.pdfLib(), doc = await L.PDFDocument.create(), list = await canvases(0);
      var PW = 210, PH = 297, gx = (PW - 2 * s.w) / 2, gy = (PH - 5 * s.h) / 2;
      for (var p = 0; p < list.length; p++) {
        var page = doc.addPage([PW * PT_MM, PH * PT_MM]), img = await embed(doc, list[p]);
        for (var r = 0; r < 5; r++) for (var k = 0; k < 2; k++) page.drawImage(img, { x: (gx + k * s.w) * PT_MM, y: (gy + r * s.h) * PT_MM, width: s.w * PT_MM, height: s.h * PT_MM });
        var line = function (x1, y1, x2, y2) { page.drawLine({ start: { x: x1 * PT_MM, y: y1 * PT_MM }, end: { x: x2 * PT_MM, y: y2 * PT_MM }, thickness: 0.4 }); };
        for (var i = 0; i <= 2; i++) { var lx = gx + i * s.w; line(lx, gy - 6, lx, gy - 1); line(lx, PH - gy + 1, lx, PH - gy + 6); }
        for (var j = 0; j <= 5; j++) { var ly = gy + j * s.h; line(gx - 8, ly, gx - 1, ly); line(PW - gx + 1, ly, PW - gx + 8, ly); }
      }
      TE.save("business-cards-a4.pdf", PT.pdfBlob(await doc.save())); PX.msg("برگه‌ی ۱۰تایی آماده شد ✓", "ok");
    } catch (e) { fail(e); }
  };
  BZ.image("logo", function (img) { logo = img; preview(); });
  $("smp").onclick = function () {
    var S = { name: "مریم رضایی", role: "مدیر فروش", company: "شرکت نمونه", phone: "09120000000", email: "info@example.com", web: "www.example.com", address: "تهران، خیابان نمونه، پلاک ۱" };
    Object.keys(S).forEach(function (k) { $(k).value = S[k]; PX.fire($(k)); });
    preview();
  };
  $("clr").onclick = function () { ["name", "role", "company", "phone", "email", "web", "address"].forEach(function (k) { $(k).value = ""; PX.fire($(k)); }); $("logo").value = ""; logo = null; preview(); };
  PX.watch(FIELDS, preview, 250);
  preview();
})();
