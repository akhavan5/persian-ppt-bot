/* چسباندن چند فایل صوتی به‌ترتیب دلخواه: تنظیم مکث بین فایل‌ها، یکسان‌سازی نرخ نمونه و کانال، خروجی WAV یا MP3؛ همه در مرورگر. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("pick")) return;
  var $ = PX.$, AX = PX.audio, items = [], busy = false;
  function sync() { AX.fileList($("list"), items, { move: true, onChange: sync }); $("go").disabled = items.length < (bg ? 1 : 2) || busy; $("count").textContent = items.length ? PX.fa(items.length) + " فایل؛ ترتیب فهرست همان ترتیب چسباندن است." : ""; }
  AX.drop({ multiple: true, video: true, onFiles: function (f) { f.forEach(function (x) { items.push({ file: x }); }); sync(); } });
  var bg = null;
  $("bgm").onchange = function () { bg = this.files[0] || null; $("bgo").hidden = !bg; sync(); };
  $("bgx").onclick = function () { bg = null; $("bgm").value = ""; $("bgo").hidden = true; sync(); };
  $("vol").oninput = function () { $("volv").textContent = PX.fa(this.value) + "٪"; }; $("vol").oninput();
  // موسیقی زمینه زیر کل صدا تکرار می‌شود و در آغاز و پایان محو می‌شود
  function under(m, music, vol) {
    var sr = m.sr, len = m.ch[0].length, src = music.ch.map(function (c) { return AX.resampleLinear(c, music.sr, sr); }), L = src[0].length, fin = sr, fout = Math.min(len, sr * 3);
    while (m.ch.length < src.length) m.ch.push(m.ch[0].slice());
    m.ch.forEach(function (c, k) {
      var s = src[Math.min(k, src.length - 1)];
      for (var i = 0; i < len; i++) { var g = vol * Math.min(1, i / fin, (len - i) / fout), x = c[i] + s[i % L] * g; c[i] = x > 1 ? 1 : x < -1 ? -1 : x; }
    });
    return m;
  }
  $("fmt").onchange = function () { $("kbw").hidden = $("fmt").value !== "mp3"; };
  async function go() {
    if (busy || items.length < (bg ? 1 : 2)) return; busy = true; sync(); AX.clearUrls(); $("out").textContent = "";
    try {
      var list = [], i, fmt = $("fmt").value, gap = Math.max(0, Math.min(30, AX.parseTime($("gap").value) || 0));
      for (i = 0; i < items.length; i++) { PX.msg("در حال خواندن " + PX.fa(i + 1) + " از " + PX.fa(items.length) + ": " + items[i].file.name); AX.prog(i / items.length / 2); var d = await AX.decode(items[i].file); if ($("norm").checked) d.ch = AX.normalize(d.ch, d.sr); list.push(d); }
      PX.msg("در حال چسباندن…"); var m = AX.concat(list, gap); list = null;
      if (bg) { PX.msg("افزودن موسیقی زمینه…"); under(m, await AX.decode(bg), +$("vol").value / 100); }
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
