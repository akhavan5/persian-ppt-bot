/* ساخت فاوآیکون: از عکس یا یک حرف/ایموجی؛ خروجی ZIP شامل favicon.ico (۱۶، ۳۲، ۴۸)، PNGهای ۱۶/۳۲/۴۸/۱۸۰/۱۹۲/۵۱۲، نسخه‌ی maskable، site.webmanifest و کد HTML آماده. */
(function () {
  var $ = PT.$, src = null, base = "favicon";
  var L = IT.files({ list: "list", info: "info", multiple: false, onChange: function (it) { src ? (IT.release(src), src = null) : 0; if (it.length) IT.load(it[0].file).then(function (o) { src = o; refresh(); }, function (e) { PT.msg(e.message, "err"); }); else refresh(); } });
  function mode() { return $("mode").value; }
  function ui() { var t = mode() === "text"; $("g-img").hidden = t; $("g-txt").hidden = !t; $("g-fit").hidden = t; refresh(); }
  function ready() { return mode() === "text" ? !!$("txt").value.trim() : !!src; }
  // یک آیکون مربعی به اندازه‌ی size
  function icon(size, o) {
    o = o || {}; var c = IT.canvas(size, size), x = c.getContext("2d"), shape = o.shape || $("shape").value, bg = $("transp").checked && !o.solid ? null : $("bg").value;
    var pad = (o.pad != null ? o.pad : IT.num("pad", 8, 0, 35) / 100) * size;
    x.save();
    if (shape === "circle") { x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.closePath(); } else IT.rr(x, c, 0, 0, size, size, shape === "round" ? size * 0.22 : 0);
    x.clip(); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, size, size); }
    var inner = size - 2 * pad;
    if (mode() === "text") {
      var t = $("txt").value.trim().slice(0, 3), fs = inner, font = function (s) { return "700 " + s + "px Vazirmatn,Tahoma,\"Segoe UI Emoji\",\"Apple Color Emoji\",Arial,sans-serif"; };
      x.font = font(fs); var w = x.measureText(t).width; if (w > inner) { fs = fs * inner / w; x.font = font(fs); }
      x.fillStyle = $("fc").value; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, size / 2, size / 2 + fs * 0.06);
    } else if (src) {
      var cover = $("fit").value === "cover", k = (cover ? Math.max : Math.min)(inner / src.w, inner / src.h), dw = src.w * k, dh = src.h * k;
      if (cover) { x.beginPath(); x.rect(pad, pad, inner, inner); x.clip(); }
      var part = IT.resample(src.img, src.w, src.h, dw, dh); x.drawImage(part, (size - dw) / 2, (size - dh) / 2, dw, dh); PT.free(part);
    }
    x.restore(); return c;
  }
  async function refresh() {
    var f = $("favs"); f.textContent = ""; $("dlbox").hidden = !ready(); PT.runOff(!ready()); if (!ready()) return;
    if (mode() === "text" && document.fonts && document.fonts.load) { try { await document.fonts.load("700 32px Vazirmatn", $("txt").value); } catch (e) {} }
    [16, 32, 48, 180].forEach(function (s) {
      var c = icon(s), fig = PT.el("figure", {}, [PT.el("span", { text: PT.fa(s) + "×" + PT.fa(s) })]); c.className = "checker"; c.style.width = c.style.height = Math.max(32, s) + "px"; fig.insertBefore(c, fig.firstChild); f.appendChild(fig);
    });
  }
  ["mode"].forEach(function (id) { $(id).addEventListener("change", ui); });
  $("box").addEventListener("input", function () { refresh(); }); $("box").addEventListener("change", function () { refresh(); });
  function pngBytes(c) { return IT.encode(c, "png").then(function (b) { return PT.readBuf(b); }).then(function (r) { return new Uint8Array(r); }); }
  function ico(list) { // list: [{s, bytes}] ← فایل ICO با تصویرهای PNG
    var n = list.length, head = 6 + 16 * n, tot = head; list.forEach(function (e) { tot += e.bytes.length; });
    var out = new Uint8Array(tot), dv = new DataView(out.buffer), off = head; dv.setUint16(2, 1, true); dv.setUint16(4, n, true);
    list.forEach(function (e, i) { var p = 6 + 16 * i; out[p] = e.s >= 256 ? 0 : e.s; out[p + 1] = e.s >= 256 ? 0 : e.s; dv.setUint16(p + 4, 1, true); dv.setUint16(p + 6, 32, true); dv.setUint32(p + 8, e.bytes.length, true); dv.setUint32(p + 12, off, true); out.set(e.bytes, off); off += e.bytes.length; });
    return out;
  }
  function snippet() {
    return '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="' + $("bg").value + '">';
  }
  $("cp-html").addEventListener("click", function () { IT.copy(snippet()).then(function () { PT.msg("✅ کد HTML کپی شد.", "ok"); }); });
  $("run").addEventListener("click", function () {
    if (!ready()) return;
    PT.run(async function () {
      var Z = await PT.zip(), z = new Z(), name = IT.fname($("appname").value, "My Site"), files = {};
      var sizes = [16, 32, 48]; PT.progress(0, 8, "ساخت آیکون‌ها…");
      var bytes = {}; for (var i = 0; i < sizes.length; i++) bytes[sizes[i]] = await pngBytes(icon(sizes[i]));
      z.file("favicon.ico", ico(sizes.map(function (s) { return { s: s, bytes: bytes[s] }; })));
      z.file("favicon-16x16.png", bytes[16]); z.file("favicon-32x32.png", bytes[32]); z.file("favicon-48x48.png", bytes[48]); PT.tick();
      PT.progress(4, 8, "ساخت آیکون‌های بزرگ‌تر…");
      z.file("apple-touch-icon.png", await pngBytes(icon(180, { shape: "square", solid: true, pad: IT.num("pad", 8, 0, 35) / 100 })));
      z.file("icon-192.png", await pngBytes(icon(192))); z.file("icon-512.png", await pngBytes(icon(512)));
      z.file("icon-maskable-512.png", await pngBytes(icon(512, { shape: "square", solid: true, pad: Math.max(0.12, IT.num("pad", 8, 0, 35) / 100) })));
      z.file("site.webmanifest", JSON.stringify({ name: name, short_name: name.slice(0, 12), icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }], theme_color: $("bg").value, background_color: $("bg").value, display: "standalone" }, null, 2));
      z.file("favicon-html.txt", snippet() + "\n");
      var b = await z.generateAsync({ type: "blob", compression: "DEFLATE" });
      PT.done([{ blob: b, name: "favicon-package.zip" }], "۹ فایل: ICO، PNGها و manifest");
    });
  });
  ui();
})();
