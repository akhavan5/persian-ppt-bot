/* تبدیل WAV به MP3 (و سایر فرمت‌های صوتی به MP3) با lame، همه در مرورگر: انتخاب بیت‌ریت، تک‌کاناله کردن و دانلود تکی یا ZIP. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("pick")) return;
  var $ = PX.$, AX = PX.audio, items = [], busy = false, done = [];
  function sync() { AX.fileList($("list"), items, { onChange: sync }); $("go").disabled = !items.length || busy; $("count").textContent = items.length > 1 ? PX.fa(items.length) + " فایل انتخاب شده است." : ""; }
  AX.drop({ multiple: true, onFiles: function (f) { f.forEach(function (x) { items.push({ file: x }); }); sync(); } });
  async function go() {
    if (busy || !items.length) return; busy = true; sync(); AX.clearUrls(); $("out").textContent = ""; done = []; $("zip").hidden = true;
    var kb = +$("kb").value, mono = $("mono").checked;
    for (var i = 0; i < items.length; i++) {
      var f = items[i].file; PX.msg("در حال تبدیل " + PX.fa(i + 1) + " از " + PX.fa(items.length) + ": " + f.name);
      try {
        var a = await AX.decode(f), blob = await AX.encodeMp3(a.ch, a.sr, kb, function (p) { AX.prog((i + p) / items.length); }, mono), name = AX.baseName(f.name) + ".mp3";
        done.push({ name: name, blob: blob }); AX.result($("out"), { blob: blob, name: name, info: AX.bytes(f.size) + " ← " + AX.bytes(blob.size) + " · " + PX.fa(kb) + " kbps" });
      } catch (e) { PX.msg(e.message, "err"); }
    }
    AX.prog(null); busy = false; sync();
    if (done.length) { PX.msg(PX.fa(done.length) + " فایل به MP3 تبدیل شد ✓", "ok"); $("zip").hidden = done.length < 2; }
  }
  $("go").onclick = go;
  $("zip").onclick = async function () {
    try { if (typeof JSZip === "undefined") await AX.loadScript("/jszip.min.js"); var z = new JSZip(), used = {}; done.forEach(function (d) { var n = d.name; while (used[n]) n = "1-" + n; used[n] = 1; z.file(n, d.blob); });
      var b = await z.generateAsync({ type: "blob" }); PX.download("mp3-files.zip", b, "application/zip"); } catch (e) { PX.msg(e.message, "err"); }
  };
  $("clear").onclick = function () { items = []; done = []; AX.clearUrls(); $("out").textContent = ""; PX.msg(""); sync(); };
  sync();
})();
