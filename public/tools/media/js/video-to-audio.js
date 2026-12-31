(function () {
  "use strict";
  var M = PX.media, AX = PX.audio, $ = PX.$, fa = PX.fa, audio = null, name = "", url = null, busy = false, token = 0;
  async function load(f) {
    var my = ++token; audio = null; $("result").textContent = ""; name = AX.baseName(f.name);
    M.note("state", "در حال خواندن «" + f.name + "»…");
    try {
      var a = await AX.decode(f);
      if (my !== token) return;
      audio = a; $("from").value = "0:00.0"; $("to").value = AX.fmt(AX.dur(a.ch, a.sr));
      M.note("state", "صدا آماده است — مدت " + AX.fmt(AX.dur(a.ch, a.sr)) + "، " + (a.ch.length > 1 ? "استریو" : "تک‌کاناله"), "good");
    } catch (e) { if (my === token) M.note("state", e.message + " اگر ویدیو صدا ندارد یا قالبش در این مرورگر پشتیبانی نمی‌شود (مثل MKV یا AVI)، مرورگر دیگری را امتحان کن.", "bad"); }
  }
  AX.drop({ video: true, onFiles: function (f) { if (f[0]) load(f[0]); } });
  $("go").addEventListener("click", async function () {
    if (busy) return;
    if (!audio) return PX.msg("اول ویدیو را انتخاب کن.", "err");
    var dur = AX.dur(audio.ch, audio.sr), a = AX.parseTime($("from").value), b = AX.parseTime($("to").value);
    if (!(a >= 0 && b > a && a < dur)) return PX.msg("بازه‌ی زمانی درست نیست (مثل ۱:۰۵ تا ۲:۳۰).", "err");
    busy = true; this.disabled = true; PX.msg("در حال ساخت فایل…");
    try {
      var ch = AX.slice(audio.ch, audio.sr, a, Math.min(b, dur)), fmt = $("fmt").value;
      if ($("norm").checked) ch = AX.normalize(ch, audio.sr);
      var blob = await AX.encode(ch, audio.sr, fmt, +$("kb").value, $("mono").checked);
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
      var box = $("result"); box.textContent = "";
      var out = name + AX.ext(fmt);
      box.appendChild(PX.el("audio", { controls: "", src: url, "class": "preview" }));
      var bt = PX.el("button", { type: "button", "data-nogate": "", text: "⬇ دانلود " + out + " (" + AX.bytes(blob.size) + ")" }); bt.onclick = function () { M.save(blob, out); };
      box.appendChild(PX.el("div", { "class": "btns" }, [bt]));
      PX.msg("فایل صدا آماده شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); }
    AX.prog(null); busy = false; this.disabled = false;
  });
})();
