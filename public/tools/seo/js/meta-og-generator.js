(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa, imgInfo = null;
  function v(id) { return $(id).value.trim(); }
  function build() {
    var t = v("ttl"), d = v("desc"), u = v("url") ? S.url(v("url")) : null, img = v("img") ? S.url(v("img")) : null, site = v("site"), type = v("type");
    var o = ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">'];
    function m(attr, k, val) { if (val) o.push("<meta " + attr + '="' + k + '" content="' + S.esc(val) + '">'); }
    if (t) o.push("<title>" + S.esc(t) + "</title>");
    m("name", "description", d);
    if ($("noindex").checked) m("name", "robots", "noindex, follow");
    if (u) o.push('<link rel="canonical" href="' + S.esc(u.href) + '">');
    m("property", "og:type", type); m("property", "og:locale", "fa_IR"); m("property", "og:site_name", site);
    m("property", "og:title", t); m("property", "og:description", d); m("property", "og:url", u && u.href);
    m("property", "og:image", img && img.href);
    if (img && imgInfo && imgInfo.url === img.href) { m("property", "og:image:width", String(imgInfo.w)); m("property", "og:image:height", String(imgInfo.h)); }
    m("property", "og:image:alt", img && t);
    m("name", "twitter:card", img ? "summary_large_image" : "summary");
    m("name", "twitter:title", t); m("name", "twitter:description", d); m("name", "twitter:image", img && img.href);
    $("code").value = t || d ? o.join("\n") + "\n" : "";
    $("pv-title").textContent = t || "عنوان صفحه"; $("pv-desc").textContent = d || "توضیحات صفحه"; $("pv-site").textContent = u ? u.hostname : site || "example.ir";
    var n = [];
    if (!t) n.push(["bad", "عنوان را بنویس."]); else if (t.length > 65) n.push(["warn", "عنوان بلند است و ممکن است بریده شود."]);
    if (!d) n.push(["warn", "توضیحات خالی است."]); else if (d.length > 170) n.push(["warn", "توضیحات بلند است و ممکن است بریده شود."]);
    if (v("url") && !u) n.push(["bad", "نشانی صفحه معتبر نیست."]);
    if (v("img") && !img) n.push(["bad", "نشانی تصویر معتبر نیست."]);
    if (!v("img")) n.push(["warn", "بدون og:image، پیش‌نمایش لینک معمولاً تصویر ندارد. پایین صفحه یک تصویر ۱۲۰۰×۶۳۰ بساز."]);
    S.notes("notes", n);
  }
  // ساخت تصویر ۱۲۰۰×۶۳۰
  var cv = $("og"), x = cv.getContext("2d");
  function wrap(text, max) {
    var lines = [], cur = "";
    text.split(/\s+/).forEach(function (w) { var t = cur ? cur + " " + w : w; if (x.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  function draw() {
    var bg = v("bg"), fg = v("fg"), t = v("ogt") || v("ttl") || "عنوان صفحه", sub = v("ogs") || v("site");
    x.fillStyle = bg; x.fillRect(0, 0, 1200, 630);
    x.fillStyle = fg; x.globalAlpha = 0.14; x.beginPath(); x.arc(80, 560, 260, 0, 7); x.fill(); x.globalAlpha = 1;
    x.direction = "rtl"; x.textAlign = "right"; x.textBaseline = "middle";
    var size = 72, lines;
    do { x.font = "bold " + size + "px Vazirmatn, Tahoma, sans-serif"; lines = wrap(t, 1040); size -= 4; } while (lines.length > 4 && size > 36);
    lines = lines.slice(0, 5);
    var lh = (size + 4) * 1.55, y = 290 - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) { x.fillText(l, 1120, y + i * lh, 1040); });
    x.fillRect(1020, 500, 100, 8);
    if (sub) { x.font = "34px Vazirmatn, Tahoma, sans-serif"; x.fillText(sub, 1120, 560, 1040); }
  }
  PX.watch(["ttl", "desc", "url", "img", "site", "type", "noindex"], build, 120);
  PX.watch(["ogt", "ogs", "bg", "fg", "ttl", "site"], draw, 150);
  $("imgfile").addEventListener("change", function () {
    var f = this.files[0], box = $("imgres"); box.textContent = ""; if (!f) return;
    var src = URL.createObjectURL(f), im = new Image();
    im.onload = function () {
      var r = im.width / im.height, msg = fa(im.width) + "×" + fa(im.height) + " پیکسل، " + fa(Math.round(f.size / 1024)) + " کیلوبایت";
      var ok = im.width >= 1200 && Math.abs(r - 1.91) < 0.08 && f.size < 600 * 1024;
      var tips = [];
      if (im.width < 1200) tips.push("عرض کمتر از ۱۲۰۰ است");
      if (Math.abs(r - 1.91) >= 0.08) tips.push("نسبت تصویر ۱٫۹۱ به ۱ نیست و لبه‌ها بریده می‌شوند");
      if (f.size >= 600 * 1024) tips.push("حجم بالاست؛ بعضی پیام‌رسان‌ها تصویر سنگین را نشان نمی‌دهند");
      box.appendChild(PX.el("p", { "class": "msg " + (ok ? "ok" : "err"), text: msg + (ok ? " — مناسب است ✓" : " — " + tips.join("، ")) }));
      var u = S.url(v("img")); if (u) imgInfo = { url: u.href, w: im.width, h: im.height };
      $("pv-img").src = src; $("pv-img").hidden = false; build();
    };
    im.onerror = function () { box.appendChild(PX.el("p", { "class": "msg err", text: "این فایل تصویر خوانا نیست." })); };
    im.src = src;
  });
  S.on("png", function () { draw(); cv.toBlob(function (b) { var a = PX.el("a", { href: URL.createObjectURL(b), download: "og-image.png" }); document.body.appendChild(a); a.click(); a.remove(); }, "image/png"); });
  S.on("use", function () { draw(); $("pv-img").src = cv.toDataURL(); $("pv-img").hidden = false; });
  S.copyVal("cp", "code");
  build(); draw();
  if (document.fonts && document.fonts.load) document.fonts.load("bold 72px Vazirmatn").then(draw, function () {});
})();
