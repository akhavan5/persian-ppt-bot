/* هسته‌ی مشترک ابزارهای PDF (/tools/pdf/*).
   همه‌چیز در مرورگر کاربر اجرا می‌شود و فایل به هیچ سروری فرستاده نمی‌شود (بار پردازشی سمت سرور صفر است).
   کتابخانه‌ها فقط وقتی لازم شوند بارگذاری می‌شوند: pdf-lib (ساخت/ویرایش)، PDF.js (نمایش و متن)، JSZip (بسته‌ی چندفایلی).
   قفل ورود را tools.js می‌گذارد (ToolGate)؛ اینجا فقط برای رهاکردن فایل (drag & drop) لازم است. */
(function () {
  "use strict";
  var PT = (window.PT = {});
  var VENDOR = {
    pdflib: "/vendor/pdf-lib-1.17.1.min.js",
    pdfjs: "/vendor/pdfjs-3.11.174/pdf.min.js",
    worker: "/vendor/pdfjs-3.11.174/pdf.worker.min.js",
    fonts: "/vendor/pdfjs-3.11.174/standard_fonts/",
    jszip: "/jszip.min.js",
  };
  var MAX_MB = 150;
  var loaded = {};

  /* ---------- ابزارک‌های کوچک ---------- */
  PT.$ = function (id) { return document.getElementById(id); };
  PT.el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  };
  PT.fa = function (n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); };
  PT.en = function (s) {
    return String(s).replace(/[۰-۹]/g, function (c) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(c); }).replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); });
  };
  PT.bytes = function (n) {
    if (n < 1024) return PT.fa(n) + " بایت";
    if (n < 1048576) return PT.fa(Math.round(n / 1024)) + " کیلوبایت";
    return PT.fa((n / 1048576).toFixed(1)).replace(".", "٫") + " مگابایت";
  };
  PT.pad = function (i, n) { var s = String(i); while (s.length < String(n).length) s = "0" + s; return s; };
  PT.base = function (name) { return String(name || "file").replace(/\.[^.]+$/, "") || "file"; };
  PT.fname = function (v, def) {
    var s = String(v || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\.(pdf|zip|txt|png|jpe?g)$/i, "").trim();
    return s || def;
  };

  /* ---------- بارگذاری تنبل کتابخانه‌ها ---------- */
  PT.script = function (src) {
    return loaded[src] || (loaded[src] = new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = src; s.async = true; s.onload = ok;
      s.onerror = function () { delete loaded[src]; no(new Error("بارگذاری کتابخانه ناموفق بود؛ اینترنت را بررسی کن و دوباره تلاش کن.")); };
      document.head.appendChild(s);
    }));
  };
  PT.pdfLib = function () { return PT.script(VENDOR.pdflib).then(function () { return window.PDFLib; }); };
  PT.pdfJs = function () {
    return PT.script(VENDOR.pdfjs).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = VENDOR.worker;
      return window.pdfjsLib;
    });
  };
  PT.zip = function () { return window.JSZip ? Promise.resolve(window.JSZip) : PT.script(VENDOR.jszip).then(function () { return window.JSZip; }); };
  // PDF.js بافر را به worker منتقل (و از دست) می‌دهد؛ پس یک کپی می‌دهیم تا بافر اصلی برای pdf-lib بماند
  PT.openJs = function (buf) {
    return PT.pdfJs().then(function (lib) {
      return lib.getDocument({ data: new Uint8Array(buf.slice(0)), standardFontDataUrl: VENDOR.fonts, isEvalSupported: false }).promise;
    });
  };

  /* ---------- خطا و وضعیت ---------- */
  PT.err = function (e) {
    var m = String((e && (e.message || e.name)) || e || "");
    if (/password|encrypt/i.test(m) || (e && e.name === "PasswordException")) return "این فایل رمزدار است؛ ابتدا رمز آن را بردار (مثلاً با «ذخیره به‌عنوان» در مرورگر) و دوباره امتحان کن.";
    if (/invalid pdf|no pdf header|failed to parse|InvalidPDF|Missing PDF|bad XRef|Unexpected|FormatError/i.test(m)) return "این فایل PDF معتبر نیست یا خراب است.";
    if (/memory|allocation|array buffer/i.test(m)) return "حافظه‌ی مرورگر کم آمد؛ فایل کوچک‌تری امتحان کن یا از رایانه استفاده کن.";
    return m || "خطای ناشناخته؛ دوباره تلاش کن.";
  };
  PT.msg = function (t, kind) {
    var e = PT.$("msg"); if (!e) return;
    e.textContent = t || ""; e.className = "msg" + (kind ? " " + kind : "");
  };
  PT.progress = function (i, n, label) {
    var p = PT.$("prog");
    if (p) { if (i == null) { p.hidden = true; } else { p.hidden = false; p.max = n || 100; p.value = i; } }
    if (label) PT.msg(label, "busy");
  };
  PT.tick = function () { if (PT.stop) { var c = new Error("cancel"); c.cancel = true; throw c; } };
  // هر پردازش با PT.run اجرا شود تا دکمه‌ها قفل شوند، خطا نشان داده شود و «لغو» کار کند
  PT.run = function (fn) {
    if (PT.working) return Promise.resolve();
    PT.working = true; PT.stop = false;
    var runs = [].slice.call(document.querySelectorAll("[data-run]"));
    runs.forEach(function (b) { b.dataset.prev = b.disabled ? "1" : ""; b.disabled = true; });
    var c = PT.$("cancel"); if (c) c.hidden = false;
    PT.msg(""); var o = PT.$("out"); if (o) o.textContent = "";
    return Promise.resolve().then(fn).catch(function (e) {
      if (e && e.cancel) { PT.msg("لغو شد."); return; }
      if (window.console) console.error(e);
      PT.msg(PT.err(e), "err");
    }).then(function () {
      PT.working = false; PT.progress(null);
      var me = PT.$("msg"); if (me && /\bbusy\b/.test(me.className)) PT.msg(""); // پیام پیشرفت بعد از پایان نماند
      runs.forEach(function (b) { b.disabled = !!b.dataset.prev; });
      if (c) c.hidden = true;
    });
  };

  // فعال/غیرفعال‌کردن دکمه‌ی اجرا؛ وسط پردازش فقط وضعیت بعدی ثبت می‌شود تا PT.run آن را در پایان اعمال کند
  PT.runOff = function (off) {
    var b = PT.$("run"); if (!b) return;
    if (PT.working) b.dataset.prev = off ? "1" : ""; else b.disabled = !!off;
  };

  /* ---------- ورود (ToolGate در tools.js) ---------- */
  PT.auth = function (fn) {
    var G = window.ToolGate;
    // ابزارها دیگر ورود نمی‌خواهند؛ فقط اگر صفحه‌ای دوباره قفل ورود (data-login) داشت، ToolGate بررسی می‌کند
    if (!document.querySelector(".maker[data-login]")) return fn();
    if (G && G.me && G.me.user) return fn();
    var t = 0;
    (function wait() {
      if (G && G.me && G.me.user) return fn();
      if ((G && G.done) || ++t > 40) { if (G) G.need(0); return; }
      setTimeout(wait, 100);
    })();
  };

  /* ---------- انتخاب و رهاکردن فایل ---------- */
  PT.readBuf = function (f) {
    if (f.arrayBuffer) return f.arrayBuffer();
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsArrayBuffer(f); });
  };
  // opt: {zone, input, pick, accept: RegExp روی نام یا نوع، multiple, bad: پیام نوع نادرست, onFiles}
  PT.drop = function (opt) {
    var z = PT.$(opt.zone), inp = PT.$(opt.input), pk = PT.$(opt.pick);
    function handle(list) {
      var ok = [], bad = 0, big = 0;
      list.forEach(function (f) {
        if (!(opt.accept.test(f.name) || opt.accept.test(f.type))) bad++;
        else if (f.size > MAX_MB * 1048576) big++;
        else ok.push(f);
      });
      if (!opt.multiple) ok = ok.slice(0, 1);
      if (bad) PT.msg(opt.bad || "نوع فایل پشتیبانی نمی‌شود.", "err");
      else if (big) PT.msg("فایل بزرگ‌تر از " + PT.fa(MAX_MB) + " مگابایت است؛ مرورگر آن را به‌سختی پردازش می‌کند.", "err");
      else PT.msg("");
      if (ok.length) opt.onFiles(ok);
    }
    if (pk) pk.addEventListener("click", function () { inp.click(); });
    inp.addEventListener("change", function () { var f = [].slice.call(inp.files || []); inp.value = ""; if (f.length) handle(f); });
    ["dragenter", "dragover"].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.remove("on"); }); });
    z.addEventListener("drop", function (e) {
      var f = [].slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (f.length) PT.auth(function () { handle(f); });
    });
  };

  /* ---------- نتیجه و دانلود ---------- */
  var urls = [];
  PT.done = function (files, note) {
    urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = [];
    var o = PT.$("out"); o.textContent = "";
    var box = PT.el("div", { "class": "result", role: "status" }, [PT.el("strong", { text: "✅ آماده شد" + (note ? " — " + note : "") })]);
    files.forEach(function (f, i) {
      var u = URL.createObjectURL(f.blob); urls.push(u);
      box.appendChild(PT.el("div", { "class": "dl" }, [
        PT.el("a", { "class": i ? "btn sm ghost" : "btn", href: u, download: f.name, text: "⬇ دانلود " + f.name }),
        PT.el("span", { "class": "muted", text: " " + PT.bytes(f.blob.size) }),
      ]));
    });
    o.appendChild(box);
    try { box.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
    return box;
  };
  PT.blobUrl = function (b) { var u = URL.createObjectURL(b); urls.push(u); return u; };
  PT.pdfBlob = function (bytes) { return new Blob([bytes], { type: "application/pdf" }); };
  PT.canvasBlob = function (c, type, q) { return new Promise(function (ok) { c.toBlob(ok, type, q); }); };

  /* ---------- بازه‌ی صفحه: «1-3, 5, 8-» ← فهرست ---------- */
  PT.ranges = function (str, n) {
    var s = PT.en(str || "").replace(/[–—−ـ]/g, "-").replace(/[،؛;\s]+/g, ",").replace(/^,+|,+$/g, "");
    if (!s) return { err: "بازه‌ی صفحه را بنویس؛ مثل ۱-۳، ۵، ۸-" };
    var list = [], pages = [], parts = s.split(",").filter(Boolean);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], m = /^(\d*)-(\d*)$/.exec(p), a, b;
      if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      else if (/^\d+$/.test(p)) { a = b = +p; }
      else return { err: "«" + p + "» بازه‌ی درستی نیست؛ فقط عدد، خط تیره و ویرگول بنویس." };
      if (a < 1 || b > n) return { err: "«" + PT.fa(p) + "» از " + PT.fa(n) + " صفحه‌ی فایل بیرون است." };
      if (a > b) return { err: "در «" + PT.fa(p) + "» ابتدای بازه باید از انتهای آن کوچک‌تر باشد." };
      list.push([a, b]);
      for (var k = a; k <= b; k++) pages.push(k - 1);
    }
    return { list: list, pages: pages };
  };

  /* ---------- رندر صفحه با PDF.js ---------- */
  // opt: {scale | width, maxPx}؛ خروجی: {canvas, w, h} که w,h اندازه‌ی صفحه به پوینت (با درنظرگرفتن چرخش) است
  PT.renderPage = function (pdf, no, opt) {
    return pdf.getPage(no).then(function (p) {
      var v1 = p.getViewport({ scale: 1 });
      var s = opt.scale || (opt.width / v1.width);
      var cap = opt.maxPx || 16000000; // سقف پیکسل بوم (iOS حدود ۱۶٫۷ میلیون)
      s = Math.min(s, Math.sqrt(cap / (v1.width * v1.height)));
      var v = p.getViewport({ scale: s });
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.floor(v.width)); c.height = Math.max(1, Math.floor(v.height));
      var ctx = c.getContext("2d", { alpha: false });
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      return p.render({ canvasContext: ctx, viewport: v }).promise.then(function () {
        p.cleanup();
        return { canvas: c, w: v1.width, h: v1.height };
      });
    });
  };
  PT.free = function (c) { try { c.width = c.height = 0; } catch (e) {} };

  /* ---------- متن ← تصویر PNG (حروف فارسی درست و چسبیده؛ pdf-lib خودش شکل‌دهی حروف عربی ندارد) ---------- */
  // o: {size: اندازه‌ی قلم به پوینت، color, weight, scale: پیکسل به‌ازای هر پوینت}
  PT.textPng = function (text, o) {
    var S = o.scale || 4, fs = o.size, wt = o.weight || 700;
    var spec = wt + " " + fs * S + "px Vazirmatn";
    var ready = document.fonts && document.fonts.load ? document.fonts.load(spec, text).catch(function () {}) : Promise.resolve();
    return ready.then(function () {
      var c = document.createElement("canvas"), x = c.getContext("2d");
      var font = wt + " " + fs * S + "px Vazirmatn,Tahoma,Arial,sans-serif";
      x.font = font; x.direction = "rtl";
      var pad = Math.ceil(fs * S * 0.35);
      var tw = Math.ceil(x.measureText(text).width);
      var maxW = 8000; if (tw + 2 * pad > maxW) { S = S * (maxW - 2 * pad) / tw; font = wt + " " + fs * S + "px Vazirmatn,Tahoma,Arial,sans-serif"; x.font = font; tw = Math.ceil(x.measureText(text).width); pad = Math.ceil(fs * S * 0.35); }
      c.width = tw + 2 * pad; c.height = Math.ceil(fs * S * 1.7);
      x = c.getContext("2d"); x.font = font; x.direction = "rtl"; x.textAlign = "left"; x.textBaseline = "middle";
      x.fillStyle = o.color || "#000"; x.fillText(text, pad, c.height / 2);
      return PT.canvasBlob(c, "image/png").then(function (b) { return PT.readBuf(b); }).then(function (buf) {
        var r = { bytes: new Uint8Array(buf), w: c.width / S, h: c.height / S };
        PT.free(c); return r;
      });
    });
  };

  /* ---------- جای‌گذاری تصویر روی صفحه با درنظرگرفتن چرخش و CropBox ---------- */
  // مختصات (vx, vy) گوشه‌ی پایین‌چپِ تصویر در صفحه‌ی «دیده‌شده» (بعد از چرخش) است؛ theta چرخش اضافه‌ی خلاف‌ساعت‌گرد
  PT.vis = function (page) {
    var b = page.getCropBox ? page.getCropBox() : page.getMediaBox();
    var a = ((page.getRotation().angle % 360) + 360) % 360;
    return { bx: b.x, by: b.y, w: b.width, h: b.height, a: a, W: a % 180 ? b.height : b.width, H: a % 180 ? b.width : b.height };
  };
  PT.stamp = function (L, page, img, iw, ih, vx, vy, theta, opacity) {
    var v = PT.vis(page), ux, uy;
    switch (v.a) {
      case 90: ux = v.w - vy; uy = vx; break;
      case 180: ux = v.w - vx; uy = v.h - vy; break;
      case 270: ux = vy; uy = v.h - vx; break;
      default: ux = vx; uy = vy;
    }
    page.drawImage(img, { x: v.bx + ux, y: v.by + uy, width: iw, height: ih, rotate: L.degrees((theta || 0) + v.a), opacity: opacity == null ? 1 : opacity });
  };

  /* ---------- عکس ← بایت‌های قابل‌درج در PDF ---------- */
  PT.jpegOrient = function (u) {
    if (u[0] !== 0xff || u[1] !== 0xd8) return 1;
    var i = 2;
    while (i + 4 < u.length && u[i] === 0xff) {
      var m = u[i + 1], len = (u[i + 2] << 8) | u[i + 3];
      if (m === 0xda) break;
      if (m === 0xe1 && u[i + 4] === 0x45 && u[i + 5] === 0x78 && u[i + 6] === 0x69 && u[i + 7] === 0x66) {
        var t = i + 10, le = u[t] === 0x49;
        var r16 = function (o) { return le ? u[o] | (u[o + 1] << 8) : (u[o] << 8) | u[o + 1]; };
        var r32 = function (o) { return le ? (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0 : ((u[o] << 24) | (u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]) >>> 0; };
        var ifd = t + r32(t + 4), n = r16(ifd);
        for (var k = 0; k < n; k++) { var e = ifd + 2 + k * 12; if (e + 10 > u.length) break; if (r16(e) === 0x0112) return r16(e + 8); }
        return 1;
      }
      i += 2 + len;
    }
    return 1;
  };
  // خروجی: {bytes, kind: "jpg"|"png"}؛ JPEGِ بی‌چرخش و PNG همان‌طور که هست می‌آیند، بقیه (WebP, GIF, BMP, JPEGِ چرخیده) با بوم تبدیل می‌شوند
  PT.imageBytes = function (file) {
    return PT.readBuf(file).then(function (buf) {
      var u = new Uint8Array(buf);
      var isJpg = u[0] === 0xff && u[1] === 0xd8, isPng = u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47;
      if (isPng) return { bytes: u, kind: "png" };
      if (isJpg && PT.jpegOrient(u) <= 1) return { bytes: u, kind: "jpg" };
      return new Promise(function (ok, no) {
        var url = URL.createObjectURL(new Blob([u])), img = new Image();
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 6000 / Math.max(w, h));
          var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          PT.canvasBlob(c, "image/jpeg", 0.92).then(function (b) { PT.free(c); return PT.readBuf(b); }).then(function (bb) { ok({ bytes: new Uint8Array(bb), kind: "jpg" }); });
        };
        img.onerror = function () { URL.revokeObjectURL(url); no(new Error("«" + file.name + "» را نتوانستم به‌عنوان تصویر باز کنم.")); };
        img.src = url;
      });
    });
  };

  /* ---------- حجم هدف، پیش‌نمایش و تاریخ ---------- */
  PT.num = function (id, def) { var e = PT.$(id), v = e ? parseFloat(PT.en(e.value).replace("٫", ".")) : NaN; return isNaN(v) ? def : v; };
  PT.today = function () {
    try { return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) { return ""; }
  };
  PT.gray = function (c) {
    var x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), a = im.data;
    for (var k = 0; k < a.length; k += 4) a[k] = a[k + 1] = a[k + 2] = (a[k] * 0.299 + a[k + 1] * 0.587 + a[k + 2] * 0.114) | 0;
    x.putImageData(im, 0, 0);
  };
  PT.jpegBytes = function (c, q) {
    return PT.canvasBlob(c, "image/jpeg", q).then(function (b) { return PT.readBuf(b); }).then(function (b) { return new Uint8Array(b); });
  };
  // سطح‌های کیفیت از خوب به کم‌حجم: [DPI, کیفیت JPEG]
  PT.LEVELS = [[170, 0.75], [150, 0.65], [135, 0.55], [120, 0.5], [105, 0.45], [95, 0.4], [85, 0.35], [72, 0.3], [60, 0.28], [50, 0.25]];
  // صفحه‌های یک سند PDF.js را عکس می‌کند و PDF تازه می‌سازد. o: {dpi, q, gray, label}
  PT.rasterPdf = async function (js, o) {
    var L = await PT.pdfLib(), d = await L.PDFDocument.create();
    for (var i = 1; i <= js.numPages; i++) {
      PT.progress(i - 1, js.numPages, (o.label || "") + "صفحه " + PT.fa(i) + " از " + PT.fa(js.numPages) + "…");
      var r = await PT.renderPage(js, i, { scale: o.dpi / 72, maxPx: 12000000 });
      if (o.gray) PT.gray(r.canvas);
      var img = await d.embedJpg(await PT.jpegBytes(r.canvas, o.q)); PT.free(r.canvas);
      d.addPage([r.w, r.h]).drawImage(img, { x: 0, y: 0, width: r.w, height: r.h });
      PT.tick(); await new Promise(function (ok) { setTimeout(ok, 0); });
    }
    d.setProducer("pptsaz.ir");
    return d.save();
  };
  // build(level) بایت‌های خروجی را می‌سازد؛ اولین سطحی که زیر max بایت شود برگردانده می‌شود
  PT.fit = async function (build, max) {
    // جست‌وجوی دودویی: باکیفیت‌ترین سطحی که زیر سقف بماند
    var lo = 0, hi = PT.LEVELS.length - 1, best = null, small = null, i = 2;
    while (lo <= hi) {
      var out = await build(PT.LEVELS[i], i);
      if (!small || out.length < small.bytes.length) small = { bytes: out, level: i, ok: false };
      if (out.length <= max) { best = { bytes: out, level: i, ok: true }; hi = i - 1; } else lo = i + 1;
      i = (lo + hi) >> 1;
    }
    return best || small;
  };
  // پیش‌نمایش یک صفحه از فایل ساخته‌شده داخل عنصر box
  PT.preview = async function (bytes, no, box) {
    var js = await PT.openJs(bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : bytes);
    try {
      var r = await PT.renderPage(js, no, { width: 640, maxPx: 2000000 });
      r.canvas.style.cssText = "max-width:100%;height:auto;display:block;margin:10px auto;box-shadow:0 1px 8px rgba(15,27,51,.3)";
      box.textContent = ""; box.appendChild(r.canvas);
    } finally { js.destroy(); }
  };
  // صفحه‌ای تازه A4 که عکس در آن جا می‌گیرد (برای پذیرفتن عکس کنار PDF)
  PT.addImagePage = async function (doc, file, margin) {
    var ib = await PT.imageBytes(file), img = ib.kind === "png" ? await doc.embedPng(ib.bytes) : await doc.embedJpg(ib.bytes);
    var land = img.width > img.height, W = land ? 841.89 : 595.28, H = land ? 595.28 : 841.89, m = margin == null ? 20 : margin;
    var k = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height), w = img.width * k, h = img.height * k;
    doc.addPage([W, H]).drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
  };

  document.addEventListener("DOMContentLoaded", function () {
    var c = PT.$("cancel"); if (c) c.addEventListener("click", function () { PT.stop = true; });
  });
})();
