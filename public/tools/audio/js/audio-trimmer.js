/* برش صدا: شکل موج با دو دستگیره‌ی کشیدنی، ورود دقیق زمان شروع و پایان، پیش‌شنود، نگه‌داشتن یا حذف بازه، محو شدن آغاز و پایان و خروجی WAV یا MP3؛ همه در مرورگر. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("pick")) return;
  var $ = PX.$, AX = PX.audio, au = null, name = "audio", peaks = null, sel = [0, 1], drag = -1, src = null, t0 = 0, raf = 0, head = null, busy = false;
  function dur() { return au ? au.ch[0].length / au.sr : 0; }
  function draw() { try { AX.draw($("wave"), peaks, sel, head); } catch (e) {} }
  function fields() { $("ts").value = (sel[0] * dur()).toFixed(2); $("te").value = (sel[1] * dur()).toFixed(2); $("sd").textContent = "مدت بازه: " + AX.fmt((sel[1] - sel[0]) * dur()) + " از " + AX.fmt(dur()); }
  function stopPlay() { if (src) { try { src.onended = null; src.stop(); } catch (e) {} src = null; } cancelAnimationFrame(raf); head = null; $("play").textContent = "▶ پیش‌شنود بازه"; draw(); }
  function play() {
    if (src) return stopPlay();
    var c = AX.ctx(), n = au.ch[0].length, b = c.createBuffer(au.ch.length, n, au.sr), i; for (i = 0; i < au.ch.length; i++) b.copyToChannel(au.ch[i], i);
    if (c.state === "suspended") c.resume();
    var a = sel[0] * dur(), l = (sel[1] - sel[0]) * dur(); src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.onended = stopPlay; src.start(0, a, l); t0 = c.currentTime; $("play").textContent = "⏹ توقف";
    (function loop() { head = sel[0] + (c.currentTime - t0) / dur(); if (head > sel[1]) head = sel[1]; draw(); raf = requestAnimationFrame(loop); })();
  }
  function load(files) {
    var f = files[0]; if (!f) return; PX.msg("در حال خواندن «" + f.name + "»…"); AX.prog(0.2); stopPlay();
    AX.decode(f).then(function (a) { au = a; name = AX.baseName(f.name); peaks = AX.peaks(a.ch, 800); sel = [0, 1]; $("ed").hidden = false; $("fn").textContent = f.name + " · " + AX.bytes(f.size); $("orig").src = AX.url(f); fields(); draw(); PX.msg(""); $("out").textContent = ""; })
      .catch(function (e) { PX.msg(e.message, "err"); }).then(function () { AX.prog(null); });
  }
  AX.drop({ multiple: false, onFiles: load });
  function setFromInputs() { var d = dur(), a = AX.parseTime($("ts").value), b = AX.parseTime($("te").value); if (isNaN(a) || isNaN(b) || !d) return; a = Math.max(0, Math.min(d, a)); b = Math.max(0, Math.min(d, b)); if (b - a < 0.01) return; sel = [a / d, b / d]; $("sd").textContent = "مدت بازه: " + AX.fmt(b - a) + " از " + AX.fmt(d); draw(); }
  PX.watch(["ts", "te"], setFromInputs, 250);
  var cv = $("wave");
  function frac(e) { var r = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / (r.width || 1))); }
  cv.addEventListener("pointerdown", function (e) { if (!au) return; var f = frac(e); drag = Math.abs(f - sel[0]) <= Math.abs(f - sel[1]) ? 0 : 1; try { cv.setPointerCapture(e.pointerId); } catch (x) {} move(e); });
  cv.addEventListener("pointermove", function (e) { if (drag >= 0) move(e); });
  cv.addEventListener("pointerup", function () { drag = -1; }); cv.addEventListener("pointercancel", function () { drag = -1; });
  function move(e) { var f = frac(e), gap = 0.01 / Math.max(1, dur()) * 10; if (drag === 0) sel[0] = Math.min(f, sel[1] - gap); else sel[1] = Math.max(f, sel[0] + gap); fields(); draw(); }
  window.addEventListener("resize", draw);
  $("play").onclick = function () { if (au) play(); };
  $("fmt").onchange = function () { $("kbw").hidden = $("fmt").value !== "mp3"; };
  function modeUi() { var m = $("mode").value; $("sil").hidden = m !== "silence"; $("spl").hidden = m !== "split"; }
  $("mode").onchange = modeUi; modeUi();
  function num(id, def) { var v = parseFloat(PX.en($(id).value).replace("٫", ".")); return isNaN(v) ? def : v; }
  $("go").onclick = async function () {
    if (!au || busy) return; busy = true; stopPlay(); $("go").disabled = true; $("out").textContent = ""; PX.msg("در حال پردازش…"); AX.prog(0);
    try {
      var a = sel[0] * dur(), b = sel[1] * dur(), mode = $("mode").value, fmt = $("fmt").value, keep = mode !== "cut";
      // حذف مکث و تقسیم روی بازه‌ی انتخابی کار می‌کنند (به‌طور پیش‌فرض کل فایل)
      var ch = keep ? AX.slice(au.ch, au.sr, a, b) : AX.cutOut(au.ch, au.sr, a, b), before = ch[0].length / au.sr, note = "";
      if (mode === "silence") { ch = AX.trimSilence(ch, au.sr, { min: Math.max(0.3, num("smin", 0.8)), keep: 0.3 }); note = " · " + AX.fmt(before - ch[0].length / au.sr) + " مکث حذف شد"; }
      if ($("norm").checked) ch = AX.normalize(ch, au.sr);
      if (mode === "split") {
        var sec = num("mins", 10) * 60; if (!(sec >= 6)) throw new Error("طول هر قطعه را دست‌کم ۰٫۱ دقیقه بنویس.");
        var n = Math.ceil(ch[0].length / au.sr / sec - 1e-6); if (n > 200) throw new Error("بیش از ۲۰۰ قطعه می‌شود؛ طول قطعه را بیشتر کن.");
        if (typeof JSZip === "undefined") await AX.loadScript("/jszip.min.js");
        var z = new JSZip();
        for (var i = 0; i < n; i++) {
          PX.msg("قطعه‌ی " + PX.fa(i + 1) + " از " + PX.fa(n) + "…");
          var part = AX.slice(ch, au.sr, i * sec, (i + 1) * sec), pb = await AX.encode(part, au.sr, fmt, +$("kb").value, false);
          z.file(name + "-" + String(i + 1).padStart(String(n).length, "0") + AX.ext(fmt), pb);
        }
        var zb = await z.generateAsync({ type: "blob" }), zu = AX.url(zb);
        $("out").appendChild(PX.el("p", {}, [PX.el("a", { "class": "btn", href: zu, download: name + "-parts.zip", text: "⬇ دانلود " + PX.fa(n) + " قطعه (ZIP · " + AX.bytes(zb.size) + ")" })]));
        PX.msg("آماده شد ✓", "ok"); AX.prog(null); busy = false; $("go").disabled = false; return;
      }
      if (!ch[0].length) throw new Error("بازه‌ی انتخابی خالی است.");
      ch = AX.fade(ch, au.sr, Math.max(0, +PX.en($("fi").value) || 0), Math.max(0, +PX.en($("fo").value) || 0));
      var out = await AX.encode(ch, au.sr, fmt, +$("kb").value, false);
      AX.result($("out"), { blob: out, name: name + (mode === "silence" ? "-nosilence" : keep ? "-cut" : "-removed") + AX.ext(fmt), info: "مدت " + AX.fmt(ch[0].length / au.sr) + " · " + AX.bytes(out.size) + note }); PX.msg("آماده شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); }
    AX.prog(null); busy = false; $("go").disabled = false;
  };
  $("reset").onclick = function () { sel = [0, 1]; if (au) { fields(); draw(); } };
})();
