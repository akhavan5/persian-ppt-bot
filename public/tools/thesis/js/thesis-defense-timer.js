/* تقسیم زمان دفاع بین بخش‌ها به نسبت وزن (دقت ۱۵ ثانیه؛ جمع بخش‌ها دقیقاً برابر زمان ارائه می‌شود). */
(function () {
  "use strict";
  var DEF = [["معرفی و بیان مسئله", 15], ["اهداف و پرسش‌ها", 10], ["پیشینه‌ی پژوهش", 10], ["روش پژوهش", 20], ["یافته‌ها", 30], ["نتیجه‌گیری و پیشنهادها", 15]];
  function split(seconds, items) {
    var list = items.filter(function (x) { return x[1] > 0; });
    var total = list.reduce(function (a, x) { return a + x[1]; }, 0), units = Math.floor(seconds / 15);
    if (!list.length || units < list.length) return [];
    var raw = list.map(function (x) { return x[1] / total * units; }), got = raw.map(Math.floor);
    var rest = units - got.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (v, i) { return [v - got[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, rest).forEach(function (x) { got[x[1]]++; });
    var t = 0;
    return list.map(function (x, i) { var s = got[i] * 15, r = { name: x[0] || "بخش بی‌نام", sec: s, from: t, to: t + s }; t += s; return r; });
  }
  function clock(s) { return PX.fa(Math.floor(s / 60) + ":" + PX.pad2(s % 60)); }
  // بخشِ لحظه‌ی t (ثانیه)؛ بعد از پایان برنامه طول list
  function where(list, t) { for (var i = 0; i < list.length; i++) if (t < list[i].to) return i; return list.length; }
  PX.logic.defense = { split: split, where: where };

  if (typeof document === "undefined" || !PX.$("total")) return;
  var $ = PX.$, items = TX.load("defense-items") || DEF.map(function (x) { return x.slice(); }), rows = [], sections = [];
  function go() {
    TX.save("defense-items", items);
    rows = []; sections = []; $("plan").textContent = ""; $("stat").textContent = "";
    var total = TX.num($("total").value, 0), qa = Math.max(0, TX.num($("qa").value, 0));
    if (total <= 0 || total > 240) return PX.msg("کل زمان جلسه را بین ۱ تا ۲۴۰ دقیقه بنویس.", "err");
    if (qa >= total) return PX.msg("زمان پرسش و پاسخ باید کمتر از کل جلسه باشد.", "err");
    var talk = Math.round((total - qa) * 60), list = split(talk, items);
    if (!list.length) return PX.msg("دست‌کم یک بخش با وزن بیشتر از صفر لازم است (هر بخش حداقل ۱۵ ثانیه).", "err");
    PX.msg("");
    PX.stats("stat", [["زمان ارائه", clock(talk)], ["پرسش و پاسخ", clock(Math.round(qa * 60))], ["اسلاید پیشنهادی", "حدود " + PX.fa(Math.max(1, Math.round(talk / 60)))]]);
    var body = list.map(function (x) { return [x.name, clock(x.sec), clock(x.from), clock(x.to), PX.fa(Math.max(1, Math.round(x.sec / 60)))]; });
    sections = list;
    var head = ["بخش", "مدت", "از", "تا", "اسلاید"];
    TX.table("plan", head, body); rows = [head].concat(body);
  }
  var ed = TX.pairs("items", items, "وزن", go);
  $("add").onclick = ed.add;
  $("reset").onclick = function () { ed.set(DEF); };
  TX.persist("defense", ["total", "qa"]);
  PX.watch(["total", "qa"], go, 120);
  $("cp").onclick = function () { rows.length ? PX.copy(rows.map(function (r) { return r.join("\t"); }).join("\n")) : PX.msg("ابتدا زمان‌ها را کامل کن.", "err"); };
  $("dl").onclick = function () { if (!rows.length) return PX.msg("ابتدا زمان‌ها را کامل کن.", "err"); PX.download("defense-time.csv", TX.csv(rows), "text/csv", true); };
  // تمرین زنده: زمان از ساعت دستگاه خوانده می‌شود تا در زبانه‌ی پس‌زمینه عقب نیفتد
  var began = 0, spent = 0, tick = null, last = 0, audio = null;
  function elapsed() { return spent + (tick ? (Date.now() - began) / 1000 : 0); }
  function beep() {
    try {
      var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.25);
    } catch (e) {}
  }
  function live() {
    var t = Math.floor(elapsed()), i = where(sections, t), end = sections.length ? sections[sections.length - 1].to : 0, over = i >= sections.length;
    if (i > last && $("sound").checked) beep();
    last = i;
    $("now").textContent = !sections.length ? "" : over ? "وقت ارائه تمام شده" : sections[i].name;
    $("left").textContent = !sections.length ? "" : over ? "+" + clock(t - end) : clock(sections[i].to - t);
    $("info").textContent = !sections.length ? "" : "گذشته: " + clock(t) + " از " + clock(end) + (i + 1 < sections.length ? " — بعدی: " + sections[i + 1].name : "");
    $("stage").classList.toggle("over", over);
    $("stage").classList.toggle("soon", !over && sections.length && sections[i].to - t <= 15);
  }
  function pause() { if (!tick) return; spent = elapsed(); clearInterval(tick); tick = null; $("go").textContent = "▶ ادامه"; }
  $("go").onclick = function () {
    if (tick) return pause();
    if (!sections.length) return PX.msg("ابتدا زمان‌ها را کامل کن.", "err");
    var A = window.AudioContext || window.webkitAudioContext; if (A && !audio) audio = new A();
    if (audio) audio.resume();
    began = Date.now(); tick = setInterval(live, 250); $("go").textContent = "⏸ مکث"; live();
  };
  $("zero").onclick = function () { clearInterval(tick); tick = null; spent = 0; last = 0; $("go").textContent = "▶ شروع تمرین"; live(); };
  $("full").onclick = function () {
    var st = $("stage");
    if (document.fullscreenElement) return document.exitFullscreen();
    if (!st.requestFullscreen) return PX.msg("این مرورگر نمایش تمام‌صفحه ندارد.", "err");
    st.requestFullscreen().catch(function () { PX.msg("نمایش تمام‌صفحه ممکن نشد.", "err"); });
  };
  go(); live();
  PX.watch(["total", "qa"], live, 250);
})();
