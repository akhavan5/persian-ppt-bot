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
  // خط «عنوان | دقیقه» (یا : یا -)؛ دقیقه می‌تواند اعشاری باشد
  function parsePlan(text) {
    return PX.lines(text).map(function (l) {
      var m = /^(.*?)\s*(?:[|:：\-–—]|\s)\s*([\d.٫]+)\s*(?:دقیقه)?\s*$/.exec(PX.en(l.trim()).replace(/٫/g, "."));
      if (!m || !(+m[2] > 0)) return null;
      return { name: l.trim().replace(/\s*[|:：\-–—]?\s*[\d۰-۹٠-٩.٫]+\s*(?:دقیقه)?\s*$/, "") || "بخش", sec: Math.round(+m[2] * 60) };
    }).filter(Boolean);
  }
  // marks: زمان سپری‌شده هنگام پایان هر بخش
  function sections(plan, marks, elapsed) {
    var i = Math.min(marks.length, plan.length - 1), from = i ? marks[i - 1] : 0, planned = 0;
    for (var k = 0; k < i; k++) planned += plan[k].sec;
    var inSec = elapsed - from;
    return { i: i, left: plan[i].sec - inSec, drift: from - planned + Math.max(0, inSec - plan[i].sec) };
  }
  PX.logic.timer = { fmt: fmt, state: state, parsePlan: parsePlan, sections: sections };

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
  var plan = [], marks = [];
  function readPlan() { plan = parsePlan($("plan").value); }
  function paintSec() {
    var box = $("secbox"); box.hidden = !plan.length; $("next").hidden = !plan.length; if (!plan.length) return;
    var s = sections(plan, marks, elapsed()), d = Math.round(s.drift);
    $("secname").textContent = PX.fa(s.i + 1) + " از " + PX.fa(plan.length) + " · " + plan[s.i].name;
    $("secleft").textContent = (s.left < 0 ? "+" : "") + PX.fa(fmt(Math.abs(s.left < 0 ? s.left : Math.ceil(s.left))));
    $("secleft").className = "secleft" + (s.left < 0 ? " late" : "");
    $("drift").textContent = d >= 5 ? PX.fa(fmt(d)) + " عقب هستی" : d <= -5 ? PX.fa(fmt(-d)) + " جلو هستی" : "طبق برنامه";
    $("nextname").textContent = plan[s.i + 1] ? "بعدی: " + plan[s.i + 1].name : "بخش آخر";
    $("next").textContent = plan[s.i + 1] ? "بخش بعد ⏭" : "پایان و گزارش ✓";
  }
  function report() {
    var t = $("rep"); t.textContent = ""; var all = marks.slice(), prev = 0, lines = ["بخش\tبرنامه\tواقعی\tاختلاف"];
    if (all.length < plan.length) all.push(elapsed());
    var rows = plan.slice(0, all.length).map(function (p, i) { var real = Math.round(all[i] - prev); prev = all[i]; var d = real - p.sec; return [p.name, fmt(p.sec), fmt(real), (d > 0 ? "+" : d < 0 ? "−" : "") + fmt(Math.abs(d))]; });
    rows.forEach(function (r) { lines.push(r.join("\t")); t.appendChild(PX.el("tr", {}, r.map(function (c, i) { return PX.el("td", { "class": i ? "n" : "", text: i ? PX.fa(c) : c }); }))); });
    $("repbox").hidden = !rows.length; $("repcp").onclick = function () { PX.copy(lines.join("\n")); };
  }
  function next() {
    if (!plan.length || !running) return;
    if (marks.length >= plan.length - 1) { stop(); report(); $("lbl").textContent = "پایان تمرین"; return; }
    marks.push(elapsed()); paint();
  }
  function save() { try { localStorage.setItem("ptimer", JSON.stringify({ plan: $("plan").value, mm: $("mm").value, ss: $("ss").value, warn: $("warn").value })); } catch (e) {} }
  function readTotal() { if (plan.length) return plan.reduce(function (a, p) { return a + p.sec; }, 0); var m = Math.max(0, parseInt(PX.en($("mm").value), 10) || 0), s = Math.max(0, parseInt(PX.en($("ss").value), 10) || 0); return Math.max(1, m * 60 + s); }
  function paint() {
    paintSec();
    var st = state(total, elapsed(), (+$("warn").value) * 60, $("over").checked);
    $("disp").textContent = PX.fa(st.text); $("box").className = "clockbox " + st.cls; $("bar").value = st.pct;
    document.title = (running ? "⏱ " + PX.fa(st.text) + " | " : "") + "زمان‌سنج ارائه (شمارش معکوس)";
    if (!warned && st.cls === "warn") { warned = true; beep(1); }
    if (!ended && st.done) { ended = true; beep(3); $("lbl").textContent = "زمان تمام شد ⏰"; if (!$("over").checked) { stop(); if (plan.length) report(); } }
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
  function reset() { stop(); before = 0; warned = ended = false; marks = []; readPlan(); $("repbox").hidden = true; total = readTotal(); $("lbl").textContent = "آماده"; paint(); $("start").textContent = "▶ شروع"; document.title = "زمان‌سنج ارائه (شمارش معکوس)"; }
  try { var sv = JSON.parse(localStorage.getItem("ptimer") || "null"); if (sv) ["plan", "mm", "ss", "warn"].forEach(function (k) { if (sv[k] !== undefined) $(k).value = sv[k]; }); } catch (e) {}
  PX.watch(["plan", "mm", "ss", "warn"], function () { save(); }, 200);
  PX.watch(["plan"], function () { if (!running && !before) reset(); }, 200);
  $("next").onclick = next;
  $("start").onclick = start; $("reset").onclick = reset;
  Array.prototype.forEach.call(document.querySelectorAll("[data-m]"), function (b) { b.onclick = function () { $("mm").value = b.getAttribute("data-m"); $("ss").value = 0; $("plan").value = ""; reset(); save(); }; });
  PX.watch(["mm", "ss", "warn", "over"], function () { if (!running && !before) reset(); else paint(); }, 100);
  $("fs").onclick = function () { var b = $("box"); try { (document.fullscreenElement ? document.exitFullscreen() : b.requestFullscreen()); } catch (e) { PX.msg("مرورگر نمایش تمام‌صفحه را پشتیبانی نمی‌کند.", "err"); } };
  document.addEventListener("keydown", function (e) { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === "Space") { e.preventDefault(); start(); } else if (e.key === "PageDown" && plan.length && running) { e.preventDefault(); next(); } else if (e.key === "r" || e.key === "R") reset(); });
  reset();
})();
