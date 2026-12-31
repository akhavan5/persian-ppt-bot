(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa, stage = $("stage"), scroller = $("scroller"), textEl = $("ptext");
  var playing = false, raf = 0, last = 0, pos = 0, speed = 1, lock = null, countdown = 0, KEY = "pptsaz-teleprompter";
  function words() { return ($("text").value.match(/\S+/g) || []).length; }
  function mmss(s) { s = Math.max(0, Math.round(s)); return fa(Math.floor(s / 60) + ":" + PX.pad2(s % 60)); }
  function update() {
    textEl.textContent = $("text").value || "متن خودت را در کادر بالا بنویس.";
    textEl.style.fontSize = $("fs").value + "px";
    scroller.classList.toggle("mirror", $("mirror").checked);
    stage.classList.toggle("light", $("light").checked);
    var w = words(), wpm = +$("wpm").value;
    $("wpmv").textContent = fa(wpm); $("fsv").textContent = fa($("fs").value);
    M.note("state", w ? fa(w) + " کلمه — با این سرعت حدود " + mmss(w / wpm * 60) + " دقیقه" : "");
  }
  function frame(t) {
    if (!playing) return;
    var max = scroller.scrollHeight - scroller.clientHeight, total = words() / +$("wpm").value * 60;
    // فاصله‌ای که باید پیموده شود: ارتفاع خود متن
    var cs = getComputedStyle(textEl), px = total > 0 ? (textEl.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / total : 0;
    if (last) pos += px * Math.min(0.1, (t - last) / 1000);
    last = t; scroller.scrollTop = pos;
    if (pos >= max) return pause();
    raf = requestAnimationFrame(frame);
  }
  function label() { $("play").textContent = playing || countdown ? "⏸ توقف" : "▶ پخش"; }
  function pause() { playing = false; cancelAnimationFrame(raf); clearInterval(countdown); countdown = 0; $("cd").textContent = ""; if (lock) { lock.release().catch(function () {}); lock = null; } label(); }
  function run() {
    playing = true; last = 0; pos = scroller.scrollTop; raf = requestAnimationFrame(frame); label();
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { if (playing) lock = l; else l.release(); }, function () {});
  }
  function play() {
    if (!$("text").value.trim()) return PX.msg("اول متن را بنویس.", "err");
    if (playing || countdown) return pause();
    if (scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 2) scroller.scrollTop = 0;
    if (scroller.scrollTop > 5) return run();
    var n = 3; $("cd").textContent = fa(n);
    countdown = setInterval(function () { if (--n <= 0) { clearInterval(countdown); countdown = 0; $("cd").textContent = ""; run(); } else $("cd").textContent = fa(n); }, 1000);
    label();
  }
  function bump(id, d) { var e = $(id); e.value = +e.value + d; update(); }
  M.on("play", play); M.on("splay", play);
  M.on("restart", function () { pause(); scroller.scrollTop = 0; });
  M.on("full", function () { if (document.fullscreenElement) document.exitFullscreen(); else if (stage.requestFullscreen) stage.requestFullscreen(); else PX.msg("مرورگر این دستگاه تمام‌صفحه ندارد.", "err"); });
  M.on("slow", function () { bump("wpm", -10); }); M.on("fast", function () { bump("wpm", 10); });
  scroller.addEventListener("click", play);
  scroller.addEventListener("wheel", function () { setTimeout(function () { pos = scroller.scrollTop; }, 0); });
  scroller.addEventListener("touchmove", function () { pos = scroller.scrollTop; });
  document.addEventListener("keydown", function (e) {
    var t = e.target.tagName;
    if (!document.fullscreenElement && (t === "TEXTAREA" || t === "INPUT" || t === "BUTTON" || t === "SELECT")) return;
    if (e.code === "Space") { e.preventDefault(); play(); }
    else if (document.fullscreenElement && e.code === "ArrowUp") { e.preventDefault(); bump("wpm", 10); }
    else if (document.fullscreenElement && e.code === "ArrowDown") { e.preventDefault(); bump("wpm", -10); }
  });
  PX.watch(["text", "wpm", "fs", "mirror", "light"], function () { update(); try { localStorage.setItem(KEY, $("text").value); } catch (e) {} }, 100);
  M.on("clr", function () { pause(); $("text").value = ""; try { localStorage.removeItem(KEY); } catch (e) {} update(); });
  try { $("text").value = localStorage.getItem(KEY) || ""; } catch (e) {}
  update();
})();
