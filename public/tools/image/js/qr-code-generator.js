/* ساخت QR کد: لینک/متن، Wi-Fi، تلفن، پیامک، ایمیل، واتساپ و کارت ویزیت؛ رنگ، اندازه، لوگو، خروجی PNG و SVG. کتابخانه‌ی qrcode-generator (MIT) از همین سایت بارگذاری می‌شود. */
(function () {
  var $ = PT.$, logo = null, last = null;
  var TYPES = { text: "g-text", wifi: "g-wifi", tel: "g-tel", sms: "g-sms", mail: "g-mail", wa: "g-wa", vcard: "g-vcard" };
  var v = function (id) { return ($(id).value || "").trim(); };
  function esc(s) { return String(s).replace(/([\\;,:"])/g, "\\$1"); }
  function digits(s) { return PT.en(s).replace(/[^\d+]/g, ""); }
  function intl(s) { var d = digits(s); if (/^\+/.test(d)) return d; if (/^00/.test(d)) return "+" + d.slice(2); if (/^0/.test(d)) return "+98" + d.slice(1); return d ? "+" + d : ""; }
  function payload() {
    switch ($("type").value) {
      case "wifi": var t = $("wenc").value; if (!v("ssid")) return ""; return "WIFI:T:" + (t === "nopass" ? "nopass" : t) + ";S:" + esc(v("ssid")) + ";" + (t === "nopass" ? "" : "P:" + esc($("wpass").value) + ";") + ($("whid").checked ? "H:true;" : "") + ";";
      case "tel": return v("tel") ? "tel:" + intl(v("tel")) : "";
      case "sms": return v("sms") ? "SMSTO:" + intl(v("sms")) + ":" + $("smsb").value : "";
      case "mail": return v("mail") ? "mailto:" + v("mail") + (v("msub") || $("mbody").value ? "?subject=" + encodeURIComponent(v("msub")) + "&body=" + encodeURIComponent($("mbody").value) : "") : "";
      case "wa": var n = intl(v("wa")).replace("+", ""); return n ? "https://wa.me/" + n + ($("wat").value ? "?text=" + encodeURIComponent($("wat").value) : "") : "";
      case "vcard": if (!v("vn") && !v("vf")) return "";
        return ["BEGIN:VCARD", "VERSION:3.0", "N:" + v("vf") + ";" + v("vn") + ";;;", "FN:" + (v("vn") + " " + v("vf")).trim(), v("vo") ? "ORG:" + v("vo") : "", v("vt") ? "TEL;TYPE=CELL:" + intl(v("vt")) : "", v("ve") ? "EMAIL:" + v("ve") : "", v("vu") ? "URL:" + v("vu") : "", "END:VCARD"].filter(Boolean).join("\n");
      default: return $("txt").value.trim();
    }
  }
  function ui() { var t = $("type").value; Object.keys(TYPES).forEach(function (k) { $(TYPES[k]).hidden = k !== t; }); $("g-wpass").hidden = $("wenc").value === "nopass"; make(); }
  function lib() { return window.qrcode ? Promise.resolve() : PT.script("/vendor/qrcode-generator-2.0.4.min.js"); }
  function build(text, ecc) { var q = window.qrcode(0, ecc); q.addData(text); q.make(); return q; }
  function view() {
    return { size: IT.num("size", 1024, 128, 4000), q: Math.round(IT.num("quiet", 4, 0, 12)), fg: $("fg").value, bg: $("bg").value, transp: $("transp").checked, ecc: logo ? "H" : $("ecc").value, lp: IT.num("lsize", 22, 10, 30) / 100 };
  }
  function drawQr(q, o, size) {
    var n = q.getModuleCount(), tot = n + 2 * o.q, cell = size / tot, c = IT.canvas(size, size), x = c.getContext("2d");
    if (!o.transp) { x.fillStyle = o.bg; x.fillRect(0, 0, size, size); }
    x.fillStyle = o.fg;
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) {
      var x0 = Math.round((k + o.q) * cell), y0 = Math.round((r + o.q) * cell); x.fillRect(x0, y0, Math.round((k + o.q + 1) * cell) - x0, Math.round((r + o.q + 1) * cell) - y0);
    }
    if (logo) {
      var ls = size * o.lp, pad = ls * 0.12, lx = (size - ls) / 2, ratio = logo.w / logo.h, w = ratio >= 1 ? ls : ls * ratio, h = ratio >= 1 ? ls / ratio : ls;
      x.fillStyle = o.transp ? "#ffffff" : o.bg; IT.rr(x, c, lx - pad, lx - pad, ls + 2 * pad, ls + 2 * pad, ls * 0.15); x.fill();
      x.drawImage(logo.img, (size - w) / 2, (size - h) / 2, w, h);
    }
    return c;
  }
  // متن زیر کد برای برگه‌ی چاپی («برای اتصال اسکن کنید»)
  function withCaption(c, o) {
    var t = v("cap"); if (!t) return c;
    var w = c.width, fs = w * 0.065, n = IT.canvas(w, w + Math.round(fs * 2.2)), x = n.getContext("2d");
    if (!o.transp) { x.fillStyle = o.bg; x.fillRect(0, 0, n.width, n.height); }
    x.drawImage(c, 0, 0); x.fillStyle = o.fg; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "rtl";
    x.font = "700 " + fs + "px Vazirmatn,Tahoma,Arial,sans-serif";
    var tw = x.measureText(t).width; if (tw > w * 0.94) x.font = "700 " + fs * w * 0.94 / tw + "px Vazirmatn,Tahoma,Arial,sans-serif";
    x.fillText(t, w / 2, w + fs * 0.9); PT.free(c); return n;
  }
  async function make() {
    var text = payload(), m = PT.$("msg"), pv = $("pv"), o = view();
    PT.msg(""); $("dls").hidden = !text; $("warn").textContent = "";
    if (!text) { pv.getContext("2d").clearRect(0, 0, pv.width, pv.height); last = null; $("dls").hidden = true; return; }
    try { await lib(); } catch (e) { PT.msg(e.message, "err"); return; }
    var q; try { q = build(text, o.ecc); } catch (e) { PT.msg("متن برای یک QR خیلی بلند است؛ آن را کوتاه کن یا سطح تصحیح خطا را پایین بیاور.", "err"); last = null; $("dls").hidden = true; return; }
    var a = IT.rgb(o.fg), b = IT.rgb(o.bg), la = IT.lum(a), lb = IT.lum(b), cr = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    if (!o.transp && cr < 3) $("warn").textContent = "⚠ تضاد رنگ کم است و ممکن است اسکن نشود.";
    else if (!o.transp && la > lb) $("warn").textContent = "⚠ رنگ QR روشن‌تر از زمینه است؛ بعضی اسکنرها آن را نمی‌خوانند.";
    if (v("cap") && document.fonts) { try { await document.fonts.load("700 24px Vazirmatn", v("cap")); } catch (e) {} }
    var c = withCaption(drawQr(q, o, 360), o); pv.width = c.width; pv.height = c.height; pv.getContext("2d").drawImage(c, 0, 0); PT.free(c);
    $("pv").className = "pv" + (o.transp ? " checker" : "");
    last = { q: q, o: o, text: text };
    $("qinfo").textContent = "نسخه‌ی " + PT.fa(q.getModuleCount() ? (q.getModuleCount() - 17) / 4 : 1) + " · " + PT.fa(q.getModuleCount()) + "×" + PT.fa(q.getModuleCount()) + " ماژول" + (logo ? " · تصحیح خطای H (به‌خاطر لوگو)" : "");
  }
  function svg(L) {
    var q = L.q, o = L.o, n = q.getModuleCount(), tot = n + 2 * o.q, d = "";
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) d += "M" + (k + o.q) + " " + (r + o.q) + "h1v1h-1z";
    var s = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + tot + " " + tot + '" width="' + o.size + '" height="' + o.size + '" shape-rendering="crispEdges">';
    if (!o.transp) s += '<rect width="100%" height="100%" fill="' + o.bg + '"/>';
    s += '<path fill="' + o.fg + '" d="' + d + '"/>';
    if (logo) {
      var ls = tot * o.lp, lx = (tot - ls) / 2, p = ls * 0.12, ratio = logo.w / logo.h, w = ratio >= 1 ? ls : ls * ratio, h = ratio >= 1 ? ls / ratio : ls, cv = IT.canvas(256, Math.round(256 / ratio)), cx = cv.getContext("2d");
      cx.drawImage(logo.img, 0, 0, cv.width, cv.height);
      s += '<rect x="' + (lx - p) + '" y="' + (lx - p) + '" width="' + (ls + 2 * p) + '" height="' + (ls + 2 * p) + '" rx="' + ls * 0.15 + '" fill="' + (o.transp ? "#ffffff" : o.bg) + '"/><image x="' + (tot - w) / 2 + '" y="' + (tot - h) / 2 + '" width="' + w + '" height="' + h + '" href="' + cv.toDataURL("image/png") + '"/>';
    }
    var cap = v("cap");
    if (cap) {
      var H = tot * 1.143, fsz = tot * 0.065, esc2 = cap.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      s = s.replace('viewBox="0 0 ' + tot + " " + tot + '"', 'viewBox="0 0 ' + tot + " " + H + '"').replace('height="' + o.size + '"', 'height="' + Math.round(o.size * 1.143) + '"').replace('<rect width="100%" height="100%"', '<rect width="100%" height="100%"');
      s += '<text x="' + tot / 2 + '" y="' + (tot + fsz * 1.2) + '" text-anchor="middle" direction="rtl" font-family="Vazirmatn,Tahoma,sans-serif" font-weight="700" font-size="' + Math.min(fsz, tot * 1.6 / cap.length) + '" fill="' + o.fg + '">' + esc2 + "</text>";
    }
    return s + "</svg>";
  }
  $("type").addEventListener("change", ui);
  $("box").addEventListener("input", function (e) { if (e.target.id !== "logo") make(); });
  $("box").addEventListener("change", function (e) { if (e.target.id !== "logo") make(); });
  $("logo").addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = ""; if (!f) return;
    if (!IT.types.test(f.name) && !IT.types.test(f.type)) { PT.msg(IT.bad, "err"); return; }
    IT.load(f).then(function (o) { if (logo) IT.release(logo); logo = o; $("lname").textContent = f.name; $("lclear").hidden = false; make(); }, function (e) { PT.msg(e.message, "err"); });
  });
  $("lclear").addEventListener("click", function () { if (logo) IT.release(logo); logo = null; $("lname").textContent = ""; this.hidden = true; make(); });
  $("dl-png").addEventListener("click", async function () {
    if (!last) return; var c = withCaption(drawQr(last.q, last.o, last.o.size), last.o), b = await IT.encode(c, "png"); PT.free(c); IT.save(b, "qr-code.png");
  });
  $("dl-jpg").addEventListener("click", async function () {
    if (!last) return; var c = IT.flat(withCaption(drawQr(last.q, last.o, last.o.size), last.o), last.o.bg), b = await IT.encode(c, "jpg", 0.95); PT.free(c); IT.save(b, "qr-code.jpg");
  });
  $("dl-svg").addEventListener("click", function () { if (last) IT.save(new Blob([svg(last)], { type: "image/svg+xml" }), "qr-code.svg"); });
  ui();
})();
