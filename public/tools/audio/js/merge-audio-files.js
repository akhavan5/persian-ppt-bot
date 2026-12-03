/* چسباندن چند فایل صوتی به‌ترتیب دلخواه: تنظیم مکث بین فایل‌ها، یکسان‌سازی نرخ نمونه و کانال، خروجی WAV یا MP3؛ همه در مرورگر. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("pick")) return;
  var $ = PX.$, AX = PX.audio, items = [], busy = false;
  function sync() { AX.fileList($("list"), items, { move: true, onChange: sync }); $("go").disabled = items.length < 2 || busy; $("count").textContent = items.length ? PX.fa(items.length) + " فایل؛ ترتیب فهرست همان ترتیب چسباندن است." : ""; }
  AX.drop({ multiple: true, onFiles: function (f) { f.forEach(function (x) { items.push({ file: x }); }); sync(); } });
  $("fmt").onchange = function () { $("kbw").hidden = $("fmt").value !== "mp3"; };
  async function go() {
    if (busy || items.length < 2) return; busy = true; sync(); AX.clearUrls(); $("out").textContent = "";
    try {
      var list = [], i, fmt = $("fmt").value, gap = Math.max(0, Math.min(30, AX.parseTime($("gap").value) || 0));
      for (i = 0; i < items.length; i++) { PX.msg("در حال خواندن " + PX.fa(i + 1) + " از " + PX.fa(items.length) + ": " + items[i].file.name); AX.prog(i / items.length / 2); list.push(await AX.decode(items[i].file)); }
      PX.msg("در حال چسباندن…"); var m = AX.concat(list, gap); list = null;
      var blob = await AX.encode(m.ch, m.sr, fmt, +$("kb").value, false), dur = AX.dur(m.ch, m.sr);
      AX.result($("out"), { blob: blob, name: "merged" + AX.ext(fmt), info: "مدت " + AX.fmt(dur) + " · " + AX.bytes(blob.size) + " · " + PX.fa(m.sr) + " هرتز" });
      PX.msg("چسباندن تمام شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); }
    AX.prog(null); busy = false; sync();
  }
  $("go").onclick = go;
  $("clear").onclick = function () { items = []; AX.clearUrls(); $("out").textContent = ""; PX.msg(""); sync(); };
  sync();
})();
