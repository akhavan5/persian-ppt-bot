/* ضبط ویس در مرورگر: ضبط با میکروفون (MediaRecorder)، توقف و ادامه، نشان‌گر سطح صدا، دانلود فایل اصلی و تبدیل به WAV یا MP3. صدا فقط روی دستگاه خودت می‌ماند. */
(function () {
  "use strict";
  var MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  function pickMime(supported) { for (var i = 0; i < MIMES.length; i++) if (supported(MIMES[i])) return MIMES[i]; return ""; }
  function extOf(m) { return /mp4/.test(m) ? ".m4a" : /ogg/.test(m) ? ".ogg" : ".webm"; }
  PX.logic.recorder = { pickMime: pickMime, extOf: extOf };

  if (typeof document === "undefined" || !PX.$("start")) return;
  var $ = PX.$, AX = PX.audio, rec = null, stream = null, chunks = [], ac = null, raf = 0, acc = 0, t0 = 0, state = "idle", mime = "", last = null, takes = [];
  function show() {
    var on = state === "rec", pa = state === "pause";
    $("box").className = "rec" + (on ? " live" : ""); $("start").hidden = state !== "idle"; $("pause").hidden = state === "idle"; $("stop").hidden = state === "idle";
    $("pause").textContent = pa ? "▶ ادامه" : "⏸ توقف موقت";
    $("opts").hidden = state !== "idle";
    $("status").textContent = on ? "در حال ضبط…" : pa ? "متوقف موقت" : "آماده‌ی ضبط";
  }
  function elapsed() { return acc + (state === "rec" ? Date.now() - t0 : 0); }
  function clock() { var s = Math.floor(elapsed() / 1000); $("time").textContent = PX.fa(PX.pad2(Math.floor(s / 60)) + ":" + PX.pad2(s % 60)); }
  function level(an) {
    var buf = new Uint8Array(an.fftSize);
    (function loop() { an.getByteTimeDomainData(buf); var s = 0, i; for (i = 0; i < buf.length; i++) { var x = (buf[i] - 128) / 128; s += x * x; } $("lvl").style.width = Math.min(100, Math.sqrt(s / buf.length) * 220) + "%"; clock(); raf = requestAnimationFrame(loop); })();
  }
  function cleanup() { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; if (ac) { try { ac.close(); } catch (e) {} ac = null; } $("lvl").style.width = "0"; }
  function err(e) {
    var n = e && e.name;
    PX.msg(n === "NotAllowedError" || n === "SecurityError" ? "اجازه‌ی میکروفون داده نشد؛ در نوار آدرس روی نماد قفل بزن و میکروفون را «اجازه» بده." : n === "NotFoundError" || n === "OverconstrainedError" ? "میکروفونی پیدا نشد؛ آن را وصل کن یا دستگاه دیگری را انتخاب کن." : n === "NotReadableError" ? "میکروفون را برنامه‌ی دیگری در اختیار دارد؛ آن را ببند و دوباره امتحان کن." : "ضبط شروع نشد: " + (e && e.message || e), "err");
  }
  async function devices() {
    try { var d = (await navigator.mediaDevices.enumerateDevices()).filter(function (x) { return x.kind === "audioinput"; }), sel = $("dev"), cur = sel.value; sel.textContent = "";
      sel.appendChild(PX.el("option", { value: "", text: "میکروفون پیش‌فرض" })); d.forEach(function (x, i) { if (x.deviceId && x.deviceId !== "default") sel.appendChild(PX.el("option", { value: x.deviceId, text: x.label || "میکروفون " + PX.fa(i + 1) })); }); sel.value = cur; } catch (e) {}
  }
  async function start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") return PX.msg("این مرورگر ضبط صدا را پشتیبانی نمی‌کند، یا صفحه با https باز نشده است.", "err");
    PX.msg(""); $("conv").hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: $("dev").value ? { exact: $("dev").value } : undefined, noiseSuppression: $("ns").checked, echoCancellation: $("ec").checked, autoGainControl: $("ag").checked } });
    } catch (e) { return err(e); }
    mime = pickMime(function (m) { return MediaRecorder.isTypeSupported(m); }); chunks = []; devices();
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); } catch (e) { cleanup(); return err(e); }
    mime = rec.mimeType || mime;
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = finish; rec.onerror = function (e) { err(e.error || e); };
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); var an = ac.createAnalyser(); an.fftSize = 1024; if (ac.state === "suspended") ac.resume(); ac.createMediaStreamSource(stream).connect(an); level(an); } catch (e) {}
    acc = 0; t0 = Date.now(); state = "rec"; rec.start(1000); show();
  }
  function pause() {
    if (state === "rec") { rec.pause(); acc += Date.now() - t0; state = "pause"; } else if (state === "pause") { rec.resume(); t0 = Date.now(); state = "rec"; }
    show();
  }
  function stop() { if (state === "rec") acc += Date.now() - t0; state = "idle"; try { rec.stop(); } catch (e) { finish(); } show(); }
  function finish() {
    cleanup(); clock();
    var blob = new Blob(chunks, { type: (mime || "audio/webm").split(";")[0] });
    if (!blob.size) return PX.msg("صدایی ضبط نشد؛ دوباره امتحان کن.", "err");
    last = { blob: blob, name: "voice-" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + extOf(mime) };
    takes.push(last); renderTakes(); $("conv").hidden = false; PX.msg("ضبط " + PX.fa(takes.length) + " ذخیره شد ✓ «شروع ضبط» را بزن تا بعدی را ضبط کنی.", "ok");
  }
  // هر ضبط یک «برداشت» شماره‌دار است (مثلاً یک اسلاید)؛ قابل شنیدن، حذف و دانلود یک‌جا
  function takeName(i, ext) { return "slide-" + PX.pad2(i + 1) + ext; }
  function renderTakes() {
    AX.clearUrls(); $("out").textContent = "";
    takes.forEach(function (t, i) {
      var box = $("out"); AX.result(box, { blob: t.blob, name: takeName(i, extOf(t.blob.type)), info: AX.bytes(t.blob.size) });
      var del = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", text: "✕ حذف این ضبط" });
      del.onclick = function () { takes.splice(i, 1); last = takes[takes.length - 1] || null; $("conv").hidden = !last; renderTakes(); };
      box.lastChild.appendChild(del);
    });
  }
  async function process(t) {
    var a = await AX.decode({ name: t.name, size: t.blob.size, type: t.blob.type, arrayBuffer: function () { return t.blob.arrayBuffer(); } });
    if ($("trim").checked) a.ch = AX.trimSilence(a.ch, a.sr, { min: 1, keep: 0.4 });
    if ($("norm").checked) a.ch = AX.normalize(a.ch, a.sr);
    return a;
  }
  async function all() {
    if (!takes.length) return;
    try {
      if (typeof JSZip === "undefined") await AX.loadScript("/jszip.min.js");
      var z = new JSZip();
      for (var i = 0; i < takes.length; i++) {
        PX.msg("تبدیل ضبط " + PX.fa(i + 1) + " از " + PX.fa(takes.length) + "…");
        var a = await process(takes[i]); z.file(takeName(i, ".mp3"), await AX.encodeMp3(a.ch, a.sr, +$("kb").value, AX.prog, $("mono").checked));
      }
      PX.download("slides-audio.zip", await z.generateAsync({ type: "blob" }), "application/zip"); PX.msg("ZIP آماده شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); } AX.prog(null);
  }
  async function convert(fmt) {
    if (!last) return; PX.msg("در حال تبدیل…"); AX.prog(0);
    try {
      var a = await process(last);
      var out = await AX.encode(a.ch, a.sr, fmt, +$("kb").value, $("mono").checked);
      AX.result($("out"), { blob: out, name: AX.baseName(last.name) + AX.ext(fmt), info: fmt.toUpperCase() + " · " + AX.bytes(out.size) }); PX.msg("تبدیل شد ✓", "ok");
    } catch (e) { PX.msg(e.message, "err"); } AX.prog(null);
  }
  $("start").onclick = start; $("pause").onclick = pause; $("stop").onclick = stop;
  $("towav").onclick = function () { convert("wav"); }; $("tomp3").onclick = function () { convert("mp3"); };
  $("zipall").onclick = all;
  $("script").addEventListener("input", function () { try { localStorage.setItem("rec-script", this.value); } catch (e) {} });
  try { $("script").value = localStorage.getItem("rec-script") || ""; } catch (e) {}
  $("fs").oninput = function () { $("script").style.fontSize = this.value + "px"; };
  window.addEventListener("beforeunload", function (e) { if (takes.length || state !== "idle") { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("pagehide", cleanup);
  show(); clock();
})();
