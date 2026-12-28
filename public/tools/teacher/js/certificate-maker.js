/* گواهی‌نامه‌ساز: سه قالب، نام‌های گروهی، خروجی PNG، PDF و ZIP. متن روی canvas رسم می‌شود تا فارسی درست دیده شود. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("cert")) return;
  var $ = PX.$, W = 2480, H = 1754, images = {}, busy = false;
  var FIELDS = ["org", "heading", "body", "date", "signer", "role", "template", "color", "font", "names", "serial"];
  var fontsReady = {};
  function font() {
    var f = $("font").value;
    if (f === "Vazirmatn") return (document.fonts ? Promise.all([document.fonts.load("400 40px Vazirmatn", "نام"), document.fonts.load("700 40px Vazirmatn", "نام")]).catch(function () {}) : Promise.resolve()).then(function () { return "Vazirmatn"; });
    return fontsReady[f] || (fontsReady[f] = Promise.all([["/fonts/BNazanin.ttf", "400"], ["/fonts/BNazanin-Bold.ttf", "700"]].map(function (p) {
      return new FontFace("CertNazanin", "url(" + p[0] + ")", { weight: p[1] }).load().then(function (x) { document.fonts.add(x); });
    })).then(function () { return "CertNazanin"; }, function () { delete fontsReady[f]; return "Vazirmatn"; }));
  }
  function wrap(x, text, max) {
    var out = [];
    text.split("\n").forEach(function (p) {
      var line = "";
      p.split(/\s+/).forEach(function (w) { var t = line ? line + " " + w : w; if (line && x.measureText(t).width > max) { out.push(line); line = w; } else line = t; });
      out.push(line);
    });
    return out;
  }
  function frame(x, kind, color) {
    x.fillStyle = kind === "classic" ? "#fffdf6" : "#ffffff"; x.fillRect(0, 0, W, H);
    x.strokeStyle = color; x.fillStyle = color;
    if (kind === "classic") {
      x.lineWidth = 26; x.strokeRect(70, 70, W - 140, H - 140); x.lineWidth = 6; x.strokeRect(120, 120, W - 240, H - 240);
      [[120, 120], [W - 120, 120], [120, H - 120], [W - 120, H - 120]].forEach(function (p) { x.save(); x.translate(p[0], p[1]); x.rotate(Math.PI / 4); x.fillRect(-34, -34, 68, 68); x.restore(); });
    } else if (kind === "modern") {
      x.fillRect(W - 150, 0, 150, H); x.globalAlpha = 0.35; x.fillRect(W - 210, 0, 40, H); x.globalAlpha = 1; x.fillRect(0, H - 40, W, 40);
    } else {
      var dots = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"], k = 0;
      for (var i = 90; i < W; i += 115) { [60, H - 60].forEach(function (y) { x.fillStyle = dots[k++ % 5]; x.beginPath(); x.arc(i, y, 26, 0, 7); x.fill(); }); }
      for (var j = 175; j < H - 100; j += 115) { [60, W - 60].forEach(function (y) { x.fillStyle = dots[k++ % 5]; x.beginPath(); x.arc(y, j, 26, 0, 7); x.fill(); }); }
      x.lineWidth = 8; x.setLineDash([30, 22]); x.strokeRect(130, 130, W - 260, H - 260); x.setLineDash([]);
    }
  }
  function render(c, person, fam, index) {
    var name = person ? person.name : "";
    c.width = W; c.height = H;
    var x = c.getContext("2d"), color = $("color").value, mid = W / 2 - ($("template").value === "modern" ? 90 : 0);
    frame(x, $("template").value, color);
    x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
    function line(text, y, size, bold, fill, max) { x.font = (bold ? "700 " : "400 ") + size + "px " + fam + ",Tahoma,sans-serif"; x.fillStyle = fill || "#1f2937"; x.fillText(text, mid, y, max || W - 500); }
    var y = 250;
    if (images.logo) { var l = images.logo, s = Math.min(230 / l.height, 500 / l.width); x.drawImage(l, mid - l.width * s / 2, 170, l.width * s, l.height * s); y = 470; }
    line($("org").value.trim(), y, 58);
    line($("heading").value.trim() || "گواهی‌نامه", y + 170, 150, true, color);
    var rest = y + 360;
    if (name) { line(name, rest, 110, true); x.fillStyle = color; x.fillRect(mid - 420, rest + 90, 840, 5); }
    x.font = "400 62px " + fam + ",Tahoma,sans-serif";
    var body = $("body").value.replace(/\{نام\}/g, name).replace(/\{دلیل\}/g, person && person.why ? person.why : ""), lines = wrap(x, body, W - 640);
    var size = lines.length > 5 ? 50 : 62;
    x.font = "400 " + size + "px " + fam + ",Tahoma,sans-serif"; lines = wrap(x, body, W - 640).slice(0, 8);
    lines.forEach(function (t, i) { line(t, rest + 200 + i * size * 1.75, size); });
    var serial = Math.floor(TX.num($("serial").value, 0));
    if (serial > 0) { x.font = "400 40px " + fam + ",Tahoma,sans-serif"; x.fillStyle = "#1f2937"; x.fillText("شماره: " + PX.fa(serial + (index || 0)), mid - 800, 210, 400); }
    var by = H - 320, right = mid + 620, left = mid - 620;
    x.font = "400 52px " + fam + ",Tahoma,sans-serif"; x.fillStyle = "#1f2937";
    if ($("date").value.trim()) x.fillText("تاریخ: " + PX.fa($("date").value.trim()), right, by + 60, 600);
    if (images.sign) { var g = images.sign, k = Math.min(170 / g.height, 420 / g.width); x.drawImage(g, left - g.width * k / 2, by - 180, g.width * k, g.height * k); }
    x.fillText($("signer").value.trim(), left, by + 30, 600); x.fillText($("role").value.trim(), left, by + 110, 600);
  }
  // هر خط: «نام» یا «نام | دلیل» (ستون‌های کپی‌شده از Excel هم خوانده می‌شوند)
  function people() { return TE.names($("names").value).slice(0, 200).map(function (l) { var a = l.split(/\s*[|\t]\s*/); return { name: a[0], why: a.slice(1).join(" ").trim() }; }); }
  var PRESETS = {
    thanks: ["لوح تقدیر", "بدین‌وسیله از تلاش و پشتکار ارزشمند شما در سال تحصیلی جاری قدردانی می‌شود. برایتان آرزوی موفقیت روزافزون داریم."],
    top: ["لوح تقدیر", "کسب رتبه‌ی برتر {دلیل} را به شما تبریک می‌گوییم و برایتان موفقیت‌های بیشتر آرزو داریم."],
    course: ["گواهی پایان دوره", "گواهی می‌شود {نام} دوره‌ی «{دلیل}» را با موفقیت به پایان رسانده است."],
    join: ["گواهی شرکت", "از حضور و مشارکت فعال شما در {دلیل} سپاسگزاریم."],
    teacher: ["لوح سپاس", "معلم گرامی، از زحمت‌های دلسوزانه‌ی شما صمیمانه سپاسگزاریم."],
  };
  var seq = 0;
  function preview() { var mine = ++seq; font().then(function (fam) { if (mine === seq && !busy) render($("cert"), people()[0], fam, 0); }); }
  function file(id) {
    $(id).addEventListener("change", function () {
      var f = this.files[0]; if (!f) { delete images[id]; return preview(); }
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { images[id] = img; URL.revokeObjectURL(url); preview(); };
      img.onerror = function () { PX.msg("این تصویر خوانده نشد.", "err"); };
      img.src = url;
    });
  }
  file("logo"); file("sign");
  function safe(s, i) { return PT.fname(s, "certificate") + (i == null ? "" : "-" + (i + 1)); }
  async function batch(each) {
    if (busy) return;
    busy = true; ["png", "pdf", "zip"].forEach(function (b) { $(b).disabled = true; });
    try {
      var fam = await font(), list = people(), c = document.createElement("canvas");
      if (!list.length) list = [{ name: "", why: "" }];
      for (var i = 0; i < list.length; i++) {
        PX.msg("ساخت " + PX.fa(i + 1) + " از " + PX.fa(list.length) + "…");
        render(c, list[i], fam, i); await each(c, list[i].name, i, list.length);
        await new Promise(function (r) { setTimeout(r, 0); });
      }
      return list.length;
    } finally { busy = false; ["png", "pdf", "zip"].forEach(function (b) { $(b).disabled = false; }); }
  }
  function fail(e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }
  $("png").onclick = async function () {
    var fam = await font(), c = document.createElement("canvas"), first = people()[0], name = first ? first.name : "";
    render(c, first, fam, 0); TE.save(safe(name || "certificate") + ".png", await PT.canvasBlob(c, "image/png")); PX.msg("تصویر PNG آماده شد ✓", "ok");
  };
  $("pdf").onclick = async function () {
    try {
      var L = await PT.pdfLib(), doc = await L.PDFDocument.create();
      var n = await batch(async function (c) {
        var img = await doc.embedJpg(new Uint8Array(await PT.readBuf(await PT.canvasBlob(c, "image/jpeg", 0.9))));
        doc.addPage([841.89, 595.28]).drawImage(img, { x: 0, y: 0, width: 841.89, height: 595.28 });
      });
      if (n) { TE.save("certificates.pdf", PT.pdfBlob(await doc.save())); PX.msg(PX.fa(n) + " گواهی در یک PDF آماده شد ✓", "ok"); }
    } catch (e) { fail(e); }
  };
  $("zip").onclick = async function () {
    try {
      var Z = await PT.zip(), zip = new Z();
      var n = await batch(async function (c, name, i) { zip.file(safe(name || "certificate", i) + ".png", await PT.canvasBlob(c, "image/png")); });
      if (n) { TE.save("certificates.zip", await zip.generateAsync({ type: "blob" })); PX.msg(PX.fa(n) + " تصویر در فایل ZIP آماده شد ✓", "ok"); }
    } catch (e) { fail(e); }
  };
  $("preset").addEventListener("change", function () {
    var p = PRESETS[$("preset").value]; if (!p) return;
    $("heading").value = p[0]; $("body").value = p[1]; PX.fire($("heading")); PX.fire($("body"));
  });
  TE.classes("names");
  TX.persist("certificate", FIELDS);
  PX.watch(FIELDS, preview, 300);
  preview();
})();
