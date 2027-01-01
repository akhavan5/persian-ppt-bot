/* بنر ثابت نادیکالا (۴۶۸×۶۰) وسط پایین صفحه؛ در همه‌ی صفحه‌ها با <script src="/ndk.js" defer> */
(function () {
  "use strict";
  var ID = "ndk-bar", URL_ = "https://eitaa.nadikala.com/";
  if (document.getElementById(ID)) return;
  // ایتا فعلاً استثنا: صفحه‌ی برنامک (/eitaa) یا هر صفحه‌ای که داخل مینی‌اپ ایتا باز شده باشد بنر ندارد
  var EW = window.Eitaa && window.Eitaa.WebApp;
  if (/^\/eitaa\/?$/.test(location.pathname) || (EW && EW.initData)) return;
  // اگر صفحه داخل قابِ یکی از صفحه‌های خود سایت باشد، بنرِ والد کافی است
  try { if (window.parent !== window && window.parent.document.getElementById(ID)) return; } catch (e) {}

  var h = "var(--ndk-h)";
  var css = document.createElement("style");
  css.textContent =
    ":root{--ndk-h:calc(min(60px,100vw * 60 / 468) + env(safe-area-inset-bottom,0px))}" +
    "#ndk-bar{position:fixed;left:50%;bottom:env(safe-area-inset-bottom,0px);transform:translateX(-50%);width:468px;max-width:100%;aspect-ratio:468/60;z-index:2147483000;display:block;margin:0;padding:0;line-height:0}" +
    "#ndk-bar img{display:block;width:100%;height:100%;margin:0;border:0;border-radius:0;max-width:none}" +
    // جای خالی پایین صفحه و بالا بردن عناصر چسبیده به پایین تا زیر بنر نمانند
    "html{padding-bottom:" + h + ";scroll-padding-bottom:" + h + "}" +
    "html body nav#nav{bottom:" + h + ";padding-bottom:6px}" +
    "html body #toast{bottom:calc(84px + " + h + ")}" +
    "html body #bSurvey{bottom:calc(132px + " + h + ")}" +
    "html body .modal{bottom:" + h + "}" +
    "html body .toast{bottom:calc(18px + " + h + ")}" +
    "html body .pwa-box{bottom:calc(12px + " + h + ")}" +
    "html body #ppsc{bottom:calc(16px + " + h + ")}" +
    "html body #ppsc .pps-panel{height:min(560px,calc(100dvh - 110px - " + h + "))}" +
    "html body #ppsc.pps-emb{bottom:" + h + "}" +
    "html body #ppsc.pps-emb .pps-panel{inset:0 0 " + h + " 0;height:auto}" +
    "html body #adly-container{bottom:calc(var(--adly-nav,64px) + " + h + ")!important}" +
    "@media print{#ndk-bar{display:none!important}html{padding-bottom:0}}";

  var a = document.createElement("a");
  a.id = ID; a.href = URL_; a.target = "_blank"; a.rel = "noopener";
  var img = document.createElement("img");
  img.src = "/img/nadikala-468x60.webp"; img.width = 468; img.height = 60;
  img.alt = "فروشگاه اینترنتی نادیکالا: مشاهده و مقایسه محصولات";
  a.appendChild(img);

  // داخل مینی‌اپ (تلگرام، بله) لینک بیرونی باید با openLink باز شود
  a.addEventListener("click", function (e) {
    var list = [window.Telegram, window.Bale];
    for (var i = 0; i < list.length; i++) {
      var w = list[i] && list[i].WebApp;
      if (w && w.initData && typeof w.openLink === "function") {
        e.preventDefault();
        try { w.openLink(URL_); } catch (x) { location.href = URL_; }
        return;
      }
    }
  });

  document.head.appendChild(css);
  document.body.appendChild(a);
})();
