(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa, target = null, title = "", timer = 0;
  function tick() {
    if (target === null) return;
    var left = target - Date.now(), past = left < 0, s = Math.floor(Math.abs(left) / 1000);
    var parts = [[Math.floor(s / 86400), "روز"], [Math.floor(s / 3600) % 24, "ساعت"], [Math.floor(s / 60) % 60, "دقیقه"], [s % 60, "ثانیه"]];
    var box = $("cells"); box.textContent = "";
    parts.forEach(function (p) { box.appendChild(PX.el("div", {}, [PX.el("b", { text: fa(p[0]) }), PX.el("span", { text: p[1] })])); });
    $("state").textContent = past ? "از زمان موعد گذشته است" : "باقی مانده";
  }
  function show() {
    var d = new Date(target), c = D.convert({ type: "g", y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
    $("stage").hidden = false; $("ttl").textContent = title || "شمارش معکوس";
    $("when").textContent = C.long(c) + " ساعت " + fa(PX.pad2(d.getHours()) + ":" + PX.pad2(d.getMinutes()));
    clearInterval(timer); tick(); timer = setInterval(tick, 1000);
  }
  function fromForm() {
    var r = C.read($("date").value);
    $("err").textContent = "";
    if (!r) return;
    if (r.error) { $("err").textContent = r.error; return; }
    var m = PX.en($("time").value || "00:00").match(/^(\d{1,2})(?::(\d{1,2}))?$/);
    if (!m || +m[1] > 23 || +(m[2] || 0) > 59) { $("err").textContent = "ساعت را مثل ۰۸:۳۰ بنویس."; return; }
    target = new Date(r.c.g.gy, r.c.g.gm - 1, r.c.g.gd, +m[1], +(m[2] || 0)).getTime();
    title = $("name").value.trim().slice(0, 80);
    history.replaceState(null, "", "#t=" + target / 1000 + (title ? "&n=" + encodeURIComponent(title) : ""));
    show();
  }
  function preset(name, jm, jd) {
    var t = C.today(), y = t.j.jy, c = D.convert({ type: "j", y: y, m: jm, d: jd });
    if (c.num <= t.num) c = D.convert({ type: "j", y: y + 1, m: jm, d: jd });
    $("name").value = name.replace("{y}", fa(c.j.jy)); $("date").value = C.fj(c); $("time").value = jm === 9 ? "18:00" : "00:00"; fromForm();
  }
  function fromHash() {
    var t = /[#&]t=(\d{1,11})(?:&|$)/.exec(location.hash), n = /[#&]n=([^&]*)/.exec(location.hash);
    if (!t) return false;
    target = +t[1] * 1000;
    try { title = n ? decodeURIComponent(n[1]).slice(0, 80) : ""; } catch (e) { title = ""; }
    var d = new Date(target);
    if (isNaN(d.getTime())) { target = null; return false; }
    var c = D.convert({ type: "g", y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() });
    $("name").value = title; $("date").value = C.fj(c); $("time").value = PX.pad2(d.getHours()) + ":" + PX.pad2(d.getMinutes());
    show(); return true;
  }
  PX.watch(["name", "date", "time"], fromForm, 300);
  C.on("p1", function () { preset("نوروز {y}", 1, 1); });
  C.on("p2", function () { preset("شب یلدا", 9, 30); });
  C.on("p3", function () { preset("اول مهر {y}", 7, 1); });
  C.on("link", function () { target === null ? PX.msg("اول تاریخ را بنویس.", "err") : PX.copy(location.href, "پیوند کپی شد ✓"); });
  C.on("ics", function () { target === null ? PX.msg("اول تاریخ را بنویس.", "err") : PX.download("event.ics", C.ics([{ title: title || "موعد", at: target }], 1), "text/calendar"); });
  C.on("full", function () {
    var s = $("stage");
    if (target === null) return PX.msg("اول تاریخ را بنویس.", "err");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (s.requestFullscreen) s.requestFullscreen();
    else PX.msg("مرورگر این دستگاه تمام‌صفحه را پشتیبانی نمی‌کند.", "err");
  });
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
