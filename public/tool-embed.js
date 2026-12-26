/* ابزار پولی داخل صفحه‌ی خودش (مثل ابزارهای رایگان و صفحه‌ی اصلی): <div id="tool-root" data-tool="search|stt|tts|ocr|img|pdf|gamma"> + <script src="/tool-embed.js" defer>
   - مهمان هم کل ابزار را می‌بیند (کاتالوگ /api/tools برای مهمان باز است)؛ فقط با زدن دکمه‌ی اجرا (ساخت/تبدیل) به ورود هدایت می‌شود و بعد از ورود به همین صفحه و همین حالت برمی‌گردد.
   - حالت (mode) از ?mode= می‌آید؛ صفحه‌های سئوی هر ابزار با /image-to-text?mode=table#tool به همین صفحه می‌رسانند.
   - tools-ui.js (۵۷KB) بعد از بارگذاری صفحه خوانده می‌شود تا سرعت صفحه‌ی سئو کم نشود. */
(function () {
  "use strict";
  var root = document.getElementById("tool-root");
  if (!root) return;
  var tool = root.getAttribute("data-tool") || "";
  var q = new URLSearchParams(location.search);
  var mode = (q.get("mode") || "").toLowerCase();
  if (!/^[a-z]{3,12}$/.test(mode)) mode = "";
  var back = location.pathname.replace(/\.html$/, "").replace(/\/+$/, "") + (mode ? "?mode=" + mode : "");
  function req(path, init) {
    var o = Object.assign({ credentials: "same-origin" }, init || {});
    o.headers = Object.assign({ "x-pptsaz-site": "1" }, o.headers || {});
    return fetch(path, o);
  }
  function jump() { if (mode || location.hash === "#tool") setTimeout(function () { root.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150); }
  function fail(msg) { root.innerHTML = '<div class="card" style="text-align:center"><p style="margin:0">' + msg + "</p></div>"; }
  function boot() {
    var sc = document.createElement("script");
    sc.src = "/tools-ui.js";
    sc.onload = function () {
      root.textContent = "";
      window.PPTools.mount(root, {
        request: req, record: true, only: tool, tool: tool, mode: mode,
        toast: function (m) { alert(m); },
        onNeedLogin: function () { location.href = "/?login=tool&next=" + encodeURIComponent(back); },
        onNeedCredit: function () { location.href = "/#pricing"; },
      });
      jump();
    };
    sc.onerror = function () { fail("بارگذاری ابزار ناموفق بود؛ صفحه را دوباره باز کن."); };
    document.head.appendChild(sc);
  }
  if (document.readyState === "complete") boot(); else window.addEventListener("load", boot);
})();
