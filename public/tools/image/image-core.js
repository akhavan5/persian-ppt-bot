/* هسته‌ی مشترک ابزارهای عکس (/tools/image/*).
   روی pdf-core.js (شیء PT) سوار است: رهاکردن فایل، پیشرفت، لغو، پیام و دانلود از آنجا می‌آید؛ اینجا فقط کارهای ویژه‌ی عکس اضافه می‌شود.
   همه‌چیز در مرورگر کاربر اجرا می‌شود و عکس به هیچ سروری فرستاده نمی‌شود (بار پردازشی سمت سرور صفر). */
(function () {
  "use strict";
  var PT = window.PT, IT = (window.IT = {});
  var MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
  IT.MAXPX = 16000000; // سقف پیکسل بوم (iOS حدود ۱۶٫۷ میلیون)
  IT.types = /image\/(png|jpe?g|webp|gif|bmp|avif|svg\+xml)|\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;
  IT.bad = "فقط عکس (JPG، PNG، WebP، GIF، BMP، AVIF، SVG) قابل‌قبول است.";
  IT.$ = PT.$;
  IT.sleep = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  /* ---------- نام و اندازه ---------- */
  IT.base = function (name) { return String(name || "image").replace(/\.[^.]+$/, "") || "image"; };
  IT.fname = function (v, def) {
    var s = String(v || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\.(png|jpe?g|webp|svg|ico|zip|css|txt)$/i, "").trim();
    return s || def;
  };
  IT.ext = function (fmt) { return fmt === "jpg" ? "jpg" : fmt; };
  IT.uniq = function (name, used) {
    var n = name, i = 2, dot = name.lastIndexOf("."), b = dot > 0 ? name.slice(0, dot) : name, e = dot > 0 ? name.slice(dot) : "";
    while (used[n.toLowerCase()]) n = b + "-" + (i++) + e;
    used[n.toLowerCase()] = 1; return n;
  };
  IT.pct = function (before, after) {
    if (!before) return "";
    var p = Math.round((1 - after / before) * 100);
    return p > 0 ? PT.fa(p) + "٪ کمتر" : p < 0 ? PT.fa(-p) + "٪ بیشتر" : "بدون تغییر";
  };
  // خواندن عدد از input با ارقام فارسی؛ خالی یا نامعتبر ← def
  IT.num = function (id, def, min, max) {
    var el = PT.$(id); if (!el) return def;
    var v = parseFloat(PT.en(el.value).replace("٫", ".").replace(/[^\d.\-]/g, ""));
    if (!isFinite(v)) return def;
    if (min != null && v < min) v = min;
    if (max != null && v > max) v = max;
    return v;
  };
  // لیبل زنده‌ی نوار لغزنده
  IT.slider = function (id, outId, suffix, fn) {
    var r = PT.$(id), o = PT.$(outId); if (!r || !o) return;
    function up() { o.textContent = PT.fa(r.value) + (suffix || ""); if (fn) fn(); }
    r.addEventListener("input", up); up();
  };

  /* ---------- بوم و کدگذاری ---------- */
  IT.canvas = function (w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (w * h > IT.MAXPX) throw new Error("اندازه‌ی خروجی (" + PT.fa(w) + "×" + PT.fa(h) + ") از توان مرورگر بیشتر است؛ اندازه‌ی کوچک‌تری انتخاب کن.");
    var c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  };
  IT.webpOk = function () {
    if (IT._webp == null) { try { IT._webp = document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0; } catch (e) { IT._webp = false; } }
    return IT._webp;
  };
  IT.encode = function (c, fmt, q) {
    if (fmt === "webp" && !IT.webpOk()) return Promise.reject(new Error("مرورگر تو ذخیره‌ی WebP را پشتیبانی نمی‌کند؛ JPG یا PNG را انتخاب کن."));
    return PT.canvasBlob(c, MIME[fmt], fmt === "png" ? undefined : q).then(function (b) {
      if (!b) throw new Error("ساخت خروجی ناموفق بود؛ عکس بزرگ‌تر از توان مرورگر است.");
      return b;
    });
  };
  // رنگ زمینه برای فرمت‌های بدون شفافیت (JPG)
  IT.flat = function (src, bg) {
    var c = IT.canvas(src.width, src.height), x = c.getContext("2d");
    x.fillStyle = bg || "#ffffff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0);
    return c;
  };
  // کوچک‌کردن باکیفیت: نصف‌کردن مرحله‌ای تا دو برابر هدف، بعد یک رسم نهایی (از دندانه‌دارشدن جلوگیری می‌کند)
  // src: <img> یا <canvas> با اندازه‌ی sw×sh؛ خروجی بوم dw×dh
  IT.resample = function (src, sw, sh, dw, dh, bg) {
    dw = Math.max(1, Math.round(dw)); dh = Math.max(1, Math.round(dh));
    var cur = src, cw = sw, ch = sh, tmp = [];
    while (cw / 2 >= dw && ch / 2 >= dh) {
      var nw = Math.max(dw, Math.ceil(cw / 2)), nh = Math.max(dh, Math.ceil(ch / 2));
      var n = IT.canvas(nw, nh), nx = n.getContext("2d"); nx.imageSmoothingQuality = "high"; nx.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
      tmp.push(n); cur = n; cw = nw; ch = nh;
    }
    var out = IT.canvas(dw, dh), x = out.getContext("2d");
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, dw, dh); }
    x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, cw, ch, 0, 0, dw, dh);
    tmp.forEach(function (t) { if (t !== src) PT.free(t); });
    return out;
  };

  /* ---------- باز کردن عکس ---------- */
  IT.load = function (file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { w = h = 1024; } // SVG بدون اندازه
        ok({ img: img, w: w, h: h, url: url, file: file });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        no(new Error(/hei[cf]/i.test(file.name + file.type) ? "«" + file.name + "» با فرمت HEIC است و این مرورگر آن را نمی‌خواند؛ عکس را به JPG تبدیل کن (در آیفون: تنظیمات ← دوربین ← فرمت ← سازگارترین)." : "«" + file.name + "» را نتوانستم به‌عنوان عکس باز کنم."));
      };
      img.src = url;
    });
  };
  IT.release = function (o) { if (o && o.url) URL.revokeObjectURL(o.url); };
  // عکس را در بوم هم‌اندازه می‌ریزد (چرخش EXIF را مرورگر اعمال می‌کند)
  IT.toCanvas = function (o, maxPx) {
    var w = o.w, h = o.h, lim = maxPx || IT.MAXPX, k = Math.min(1, Math.sqrt(lim / (w * h)));
    if (k < 1) return IT.resample(o.img, w, h, w * k, h * k);
    var c = IT.canvas(w, h); c.getContext("2d").drawImage(o.img, 0, 0, w, h); return c;
  };

  /* ---------- فهرست فایل‌ها (چندتایی) ---------- */
  // o: {list, info, multiple, max, reorder, noun, onChange(items), onAdd(item)}
  IT.files = function (o) {
    var items = [], max = o.max || 60;
    function sync() {
      var ul = PT.$(o.list); ul.textContent = "";
      items.forEach(function (it, i) {
        var btn = function (txt, label, fn, off) { var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": label, text: txt }); x.disabled = !!off; x.onclick = fn; return x; };
        var kids = [PT.el("span", { "class": "num", text: PT.fa(i + 1) }), PT.el("img", { src: it.url, alt: "", width: "48", height: "48" }),
          PT.el("span", { "class": "fmain" }, [PT.el("span", { "class": "nm", text: it.file.name, title: it.file.name }), it.note ? PT.el("span", { "class": "fnote", text: it.note }) : null]),
          PT.el("span", { "class": "muted", text: PT.bytes(it.file.size) + (it.dim ? " · " + it.dim : "") })];
        if (o.reorder) { kids.push(btn("↑", "بالاتر", function () { mv(i, -1); }, i === 0)); kids.push(btn("↓", "پایین‌تر", function () { mv(i, 1); }, i === items.length - 1)); }
        kids.push(btn("✕", "حذف", function () { URL.revokeObjectURL(it.url); items.splice(i, 1); sync(); if (o.onChange) o.onChange(items); }));
        var li = PT.el("li", { "class": "fitem" }, kids); ul.appendChild(li);
      });
      PT.runOff(!items.length);
      if (o.info) PT.$(o.info).textContent = items.length ? PT.fa(items.length) + " " + (o.noun || "عکس") + " انتخاب شده است." : "";
    }
    function mv(i, d) { var j = i + d; if (j < 0 || j >= items.length) return; var t = items[i]; items[i] = items[j]; items[j] = t; sync(); if (o.onChange) o.onChange(items); }
    var opts;
    // چسباندن عکس (مثلاً اسکرین‌شات) با Ctrl+V
    document.addEventListener("paste", function (e) {
      var fs = [].slice.call((e.clipboardData && e.clipboardData.files) || []).filter(function (f) { return /^image\//.test(f.type); });
      if (fs.length && !PT.working) { e.preventDefault(); opts.onFiles(fs); }
    });
    PT.drop(opts = {
      zone: "drop", input: "file", pick: "pick", multiple: !!o.multiple, accept: IT.types, bad: IT.bad,
      onFiles: function (files) {
        if (!o.multiple) { items.forEach(function (it) { URL.revokeObjectURL(it.url); }); items = []; }
        if (items.length + files.length > max) { PT.msg("حداکثر " + PT.fa(max) + " عکس را می‌توانی همزمان بدهی.", "err"); files = files.slice(0, Math.max(0, max - items.length)); }
        files.forEach(function (f) {
          var it = { file: f, url: URL.createObjectURL(f) }; items.push(it);
          var im = new Image(); im.onload = function () { it.dim = PT.fa(im.naturalWidth) + "×" + PT.fa(im.naturalHeight); sync(); }; im.src = it.url;
          if (o.onAdd) o.onAdd(it, sync);
        });
        sync(); if (o.onChange) o.onChange(items);
      },
    });
    return {
      items: function () { return items; }, sync: sync,
      clear: function () { items.forEach(function (it) { URL.revokeObjectURL(it.url); }); items = []; sync(); PT.msg(""); var out = PT.$("out"); if (out) out.textContent = ""; if (o.onChange) o.onChange(items); },
    };
  };

  /* ---------- تحویل نتیجه ---------- */
  // files: [{blob, name}] ← یک فایل مستقیم، چند فایل در یک ZIP
  IT.deliver = function (files, note, zipName) {
    if (files.length === 1) return Promise.resolve(PT.done(files, note));
    return PT.zip().then(function (Z) {
      var z = new Z(); files.forEach(function (f) { z.file(f.name, f.blob); });
      return z.generateAsync({ type: "blob", compression: "STORE" });
    }).then(function (b) { return PT.done([{ blob: b, name: zipName + ".zip" }], note); });
  };
  // جدول نتیجه زیر کادر سبز؛ rows: آرایه‌ی آرایه‌ی متن
  IT.table = function (box, head, rows) {
    var t = PT.el("table", {}, [PT.el("thead", {}, [PT.el("tr", {}, head.map(function (h) { return PT.el("th", { text: h }); }))]),
      PT.el("tbody", {}, rows.map(function (r) { return PT.el("tr", {}, r.map(function (c) { return PT.el("td", { text: c }); })); }))]);
    var w = PT.el("div", { "class": "tablewrap", style: "margin-top:12px" }, [t]); box.appendChild(w); return w;
  };
  IT.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
    function fallback() {
      var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} document.body.removeChild(t); return ok;
    }
  };
  // دانلود مستقیم یک Blob
  IT.save = function (blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  };

  /* ---------- سقف حجم و وضوح چاپ ---------- */
  // کیفیت (و در صورت لزوم ابعاد) را کم می‌کند تا JPG/WebP از max بایت نگذرد
  IT.under = async function (c, fmt, q, max) {
    var b = await IT.encode(c, fmt, q), cur = c, k = q;
    for (var i = 0; max && b.size > max && i < 24; i++) {
      if (fmt !== "png" && k > 0.35) k -= 0.1;
      else { var n = IT.resample(cur, cur.width, cur.height, cur.width * 0.88, cur.height * 0.88); if (cur !== c) PT.free(cur); cur = n; k = 0.6; }
      b = await IT.encode(cur, fmt, k);
    }
    var r = { blob: b, w: cur.width, h: cur.height, ok: !max || b.size <= max };
    if (cur !== c) PT.free(cur);
    return r;
  };
  // عدد DPI را در سرآیند JFIF می‌نویسد تا برنامه‌ی چاپ اندازه‌ی سانتی‌متری درست را ببیند
  IT.dpi = async function (blob, dpi) {
    var u = new Uint8Array(await PT.readBuf(blob));
    if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff && u[3] === 0xe0) { u[13] = 1; u[14] = dpi >> 8; u[15] = dpi & 255; u[16] = dpi >> 8; u[17] = dpi & 255; }
    return new Blob([u], { type: "image/jpeg" });
  };

  /* ---------- رنگ ---------- */
  IT.hex = function (r, g, b) { return "#" + [r, g, b].map(function (v) { return ("0" + Math.round(v).toString(16)).slice(-2); }).join("").toUpperCase(); };
  IT.rgb = function (hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  IT.lum = function (c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  // مسیر مستطیل گوشه‌گرد (با arcTo تا در همه‌ی مرورگرها کار کند)
  IT.rr = function (x, c, px, py, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  };
})();
