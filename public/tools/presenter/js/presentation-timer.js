/* زمان‌سنج ارائه (شمارش معکوس): زمان‌بندی دقیق بر پایه‌ی ساعت دستگاه (حتی وقتی تب در پس‌زمینه است)، هشدار پایان، صدای بوق، شمارش اضافه‌زمان و نمایش تمام‌صفحه. */
(function () {
  "use strict";
  var P2 = PX.pad2;
  function fmt(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? P2(h) + ":" : "") + P2(m) + ":" + P2(s); }
  // total, elapsed: ثانیه؛ warn: ثانیه‌ی مانده تا هشدار؛ over: ادامه‌ی شمارش پس از صفر
  function state(total, elapsed, warn, over) {
    var rem = total - elapsed, done = rem <= 0;
    return { text: done ? (over && -rem >= 1 ? "+" + fmt(-rem) : "00:00") : fmt(Math.ceil(rem)), cls: done ? "over" : (warn && rem <= warn ? "warn" : ""), pct: Math.max(0, Math.min(100, elapsed / total * 100)), done: done, rem: rem };
  }
  PX.logic.timer = { fmt: fmt, state: state };

  if (typeof document === "undefined" || !PX.$("disp")) return;
  var $ = PX.$, total = 600, running = false, startAt = 0, before = 0, iv = null, warned = false, ended = false, lock = null, ac = null;
  function beep(n) {
    if (!$("snd").checked) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      for (var i = 0; i < n; i++) { var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .4; o.frequency.value = 880; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .32); }
    } catch (e) {}
  }
  function elapsed() { return before + (running ? (Date.now() - startAt) / 1000 : 0); }
  function readTotal() { var m = Math.max(0, parseInt(PX.en($("mm").value), 10) || 0), s = Math.max(0, parseInt(PX.en($("ss").value), 10) || 0); return Math.max(1, m * 60 + s); }
  function paint() {
    var st = state(total, elapsed(), (+$("warn").value) * 60, $("over").checked);
    $("disp").textContent = PX.fa(st.text); $("box").className = "clockbox " + st.cls; $("bar").value = st.pct;
    document.title = (running ? "⏱ " + PX.fa(st.text) + " | " : "") + "زمان‌سنج ارائه (شمارش معکوس)";
    if (!warned && st.cls === "warn") { warned = true; beep(1); }
    if (!ended && st.done) { ended = true; beep(3); $("lbl").textContent = "زمان تمام شد ⏰"; if (!$("over").checked) stop(); }
  }
  function stop() { if (running) { before = elapsed(); running = false; } clearInterval(iv); $("start").textContent = before ? "▶ ادامه" : "▶ شروع"; if (lock && lock.release) { lock.release(); lock = null; } paint(); }
  function start() {
    if (running) { stop(); $("lbl").textContent = "متوقف شد"; return; }
    if (!before) { total = readTotal(); warned = ended = false; }
    if (ended && !$("over").checked) return;
    running = true; startAt = Date.now(); $("start").textContent = "⏸ توقف"; $("lbl").textContent = "در حال شمارش…";
    iv = setInterval(paint, 250); paint();
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { lock = l; }, function () {}); } catch (e) {}
  }
  function reset() { stop(); before = 0; warned = ended = false; total = readTotal(); $("lbl").textContent = "آماده"; paint(); $("start").textContent = "▶ شروع"; document.title = "زمان‌سنج ارائه (شمارش معکوس)"; }
  $("start").onclick = start; $("reset").onclick = reset;
  Array.prototype.forEach.call(document.querySelectorAll("[data-m]"), function (b) { b.onclick = function () { $("mm").value = b.getAttribute("data-m"); $("ss").value = 0; reset(); }; });
  PX.watch(["mm", "ss", "warn", "over"], function () { if (!running && !before) reset(); else paint(); }, 100);
  $("fs").onclick = function () { var b = $("box"); try { (document.fullscreenElement ? document.exitFullscreen() : b.requestFullscreen()); } catch (e) { PX.msg("مرورگر نمایش تمام‌صفحه را پشتیبانی نمی‌کند.", "err"); } };
  document.addEventListener("keydown", function (e) { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === "Space") { e.preventDefault(); start(); } else if (e.key === "r" || e.key === "R") reset(); });
  reset();
})();
