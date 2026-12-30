/* تند و کند کردن صدا: دو روش؛ «بدون تغییر زیروبمی» (WSOLA) برای گفتار و پادکست، و «با تغییر زیروبمی» مثل نوار. ضریب ۰٫۵ تا ۲ برابر؛ خروجی WAV یا MP3. همه در مرورگر. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("pick")) return;
  var $ = PX.$, AX = PX.audio, au = null, name = "audio", busy = false;
  function rate() { var r = parseFloat(PX.en($("rate").value).replace("٫", ".")); return isNaN(r) ? NaN : Math.max(0.25, Math.min(4, r)); }
  function info() { var r = rate(); if (!au || isNaN(r)) { $("nd").textContent = ""; return; } $("nd").textContent = "مدت جدید: " + AX.fmt(au.ch[0].length / au.sr / r) + " (از " + AX.fmt(au.ch[0].length / au.sr) + ")"; }
  AX.drop({ multiple: false, onFiles: function (files) {
    var f = files[0]; if (!f) return; PX.msg("در حال خواندن «" + f.name + "»…"); AX.prog(0.2);
    AX.decode(f).then(function (a) { au = a; name = AX.baseName(f.name); $("ed").hidden = false; $("fn").textContent = f.name + " · " + AX.bytes(f.size); $("orig").src = AX.url(f); $("out").textContent = ""; info(); PX.msg(""); })
      .catch(function (e) { PX.msg(e.message, "err"); }).then(function () { AX.prog(null); });
  } });
  PX.watch(["rate"], info, 100);
  Array.prototype.forEach.call(document.querySelectorAll("[data-r]"), function (b) { b.onclick = function () { $("rate").value = b.getAttribute("data-r"); info(); }; });
  $("fmt").onchange = function () { $("kbw").hidden = $("fmt").value !== "mp3"; };
  $("go").onclick = async function () {
    if (!au || busy) return; var r = rate(); if (isNaN(r)) return PX.msg("ضریب سرعت را به شکل عدد (مثل ۱٫۲۵) بنویس.", "err");
    busy = true; $("go").disabled = true; $("out").textContent = ""; PX.msg("در حال پردازش…"); AX.prog(0);
    try {
      var keep = $("mode").value === "keep", ch = keep ? await AX.speedKeepPitch(au.ch, au.sr, r, function (p) { AX.prog(p * 0.7); }) : AX.speedTape(au.ch, r), fmt = $("fmt").value;
      if ($("norm").checked) ch = AX.normalize(ch, au.sr);
      var out = await AX.encode(ch, au.sr, fmt, +$("kb").value, false);
      AX.result($("out"), { blob: out, name: name + "-x" + String(r).replace(".", "_") + AX.ext(fmt), info: "مدت " + AX.fmt(ch[0].length / au.sr) + " · " + AX.bytes(out.size) }); PX.msg("آماده شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); }
    AX.prog(null); busy = false; $("go").disabled = false;
  };
})();
