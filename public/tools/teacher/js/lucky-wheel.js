/* چرخ شانس و قرعه‌کشی. برنده پیش از چرخش با مولد امن مرورگر انتخاب می‌شود و چرخ روی او می‌ایستد. */
(function () {
  "use strict";
  var COLORS = ["#2563eb", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
  // زاویه‌ی نهایی چرخ (رادیان) تا میانه‌ی قطاع i زیر نشانگرِ بالا بیاید
  function target(i, n, from, turns, jitter) {
    var seg = 2 * Math.PI / n, want = -Math.PI / 2 - (i + 0.5 + (jitter || 0)) * seg, full = 2 * Math.PI;
    return from + turns * full + (((want - from) % full) + full) % full;
  }
  function at(angle, n) { var full = 2 * Math.PI, a = (((-Math.PI / 2 - angle) % full) + full) % full; return Math.floor(a / (full / n)); }
  PX.logic.wheel = { target: target, at: at };

  if (typeof document === "undefined" || !PX.$("wheel")) return;
  var $ = PX.$, c = $("wheel"), x = c.getContext("2d"), angle = 0, spinning = false, history = [];
  function names() { return TE.names($("src").value).slice(0, 200); }
  function paint(list) {
    var R = c.width / 2, n = list.length;
    x.clearRect(0, 0, c.width, c.height);
    if (!n) { x.beginPath(); x.arc(R, R, R - 6, 0, 7); x.fillStyle = "#e5e7eb"; x.fill(); return; }
    var seg = 2 * Math.PI / n;
    list.forEach(function (name, i) {
      var a = angle + i * seg;
      x.beginPath(); x.moveTo(R, R); x.arc(R, R, R - 6, a, a + seg); x.closePath();
      x.fillStyle = COLORS[(i === n - 1 && n % COLORS.length === 1 ? 3 : i) % COLORS.length]; x.fill();
      x.strokeStyle = "#fff"; x.lineWidth = n > 60 ? 1 : 3; x.stroke();
      if (n <= 80) {
        x.save(); x.translate(R, R); x.rotate(a + seg / 2);
        x.fillStyle = "#fff"; x.direction = "rtl"; x.textAlign = "left"; x.textBaseline = "middle";
        x.font = "700 " + Math.max(11, Math.min(34, (R * seg) * 0.45)) + "px Vazirmatn,Tahoma,sans-serif";
        var t = name.length > 18 ? name.slice(0, 17) + "…" : name;
        x.textAlign = "center"; x.fillText(t, R * 0.62, 0, R * 0.62); x.restore();
      }
    });
    x.beginPath(); x.arc(R, R, R * 0.12, 0, 7); x.fillStyle = "#fff"; x.fill();
  }
  function log() {
    var ol = $("hist"); ol.textContent = "";
    history.forEach(function (h) { ol.appendChild(PX.el("li", { text: h })); });
  }
  function spin() {
    if (spinning) return;
    var list = names();
    if (list.length < 2) return PX.msg("دست‌کم دو مورد (هر خط یکی) وارد کن.", "err");
    PX.msg(""); $("winner").textContent = "";
    var win = TE.rand(list.length), from = angle, to = target(win, list.length, from, 5, (TE.rand(1000) / 1000 - 0.5) * 0.8);
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, dur = still ? 0 : 4200, start = null;
    spinning = true; $("spin").disabled = $("draw").disabled = true;
    function frame(ts) {
      if (start === null) start = ts;
      var k = dur ? Math.min(1, (ts - start) / dur) : 1;
      angle = from + (to - from) * (1 - Math.pow(1 - k, 4)); paint(list);
      if (k < 1) return requestAnimationFrame(frame);
      spinning = false; $("spin").disabled = $("draw").disabled = false;
      $("winner").textContent = "🎉 " + list[win];
      history.push(list[win]); log();
      if ($("remove").checked) {
        setTimeout(function () {
          var all = names(), i = all.indexOf(list[win]); if (i >= 0) all.splice(i, 1);
          $("src").value = all.join("\n"); PX.fire($("src"));
        }, 1200);
      }
    }
    requestAnimationFrame(frame);
  }
  $("spin").onclick = spin;
  $("draw").onclick = function () {
    var list = names(), k = Math.floor(TX.num($("k").value, 1));
    if (!(k >= 1 && k <= list.length)) return PX.msg("تعداد برنده باید بین ۱ و تعداد نام‌ها باشد.", "err");
    PX.msg("");
    var won = TE.shuffle(list).slice(0, k);
    $("winner").textContent = "🎉 " + won.join("، ");
    history = history.concat(won); log();
    if ($("remove").checked) { var rest = list.slice(); won.forEach(function (w) { rest.splice(rest.indexOf(w), 1); }); $("src").value = rest.join("\n"); PX.fire($("src")); }
  };
  $("cp").onclick = function () { history.length ? PX.copy(history.join("\n")) : PX.msg("هنوز برنده‌ای نیست.", "err"); };
  $("reset").onclick = function () { history = []; log(); $("winner").textContent = ""; };
  TE.classes("src");
  $("full").onclick = function () {
    var s = $("stage");
    if (document.fullscreenElement) return document.exitFullscreen();
    if (!s.requestFullscreen) return PX.msg("این مرورگر نمایش تمام‌صفحه ندارد.", "err");
    s.requestFullscreen().catch(function () { PX.msg("نمایش تمام‌صفحه ممکن نشد.", "err"); });
  };
  // در تمام‌صفحه با کلیک روی چرخ یا کلید فاصله بچرخان
  c.addEventListener("click", spin);
  document.addEventListener("keydown", function (e) { if (document.fullscreenElement && (e.key === " " || e.key === "Enter")) { e.preventDefault(); spin(); } });
  TX.persist("wheel", ["src", "remove"]);
  if (!$("src").value) $("src").value = "آرمان\nبهار\nپریا\nحسین\nزهرا\nعلی";
  PX.watch(["src"], function () { if (!spinning) paint(names()); }, 150);
  paint(names());
  if (document.fonts) document.fonts.ready.then(function () { paint(names()); });
})();
