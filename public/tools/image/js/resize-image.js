/* تغییر اندازه‌ی عکس: پیکسلی (با قفل نسبت)، درصدی یا اندازه‌ی آماده؛ حالت‌های کشیدن، حاشیه‌دار و برش وسط. */
(function () {
  var $ = PT.$;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس", onChange: show });
  IT.slider("q", "qv", "٪");
  function mode() { return $("mode").value; }
  function ui() {
    var m = mode();
    $("g-px").hidden = m !== "px"; $("g-px2").hidden = m !== "px"; $("g-lock").hidden = m !== "px"; $("g-pct").hidden = m !== "pct"; $("g-pre").hidden = m !== "pre"; $("g-cm").hidden = m !== "cm";
    $("g-fit").hidden = !(m === "cm" || m === "pre" || (m === "px" && !$("lock").checked));
    $("g-bg").hidden = $("g-fit").hidden || $("fit").value !== "contain"; show();
  }
  function target(w, h) {
    var m = mode(), tw, th;
    if (m === "pct") { var p = IT.num("pct", 50, 1, 1000) / 100; return { w: Math.round(w * p), h: Math.round(h * p), fit: "stretch" }; }
    if (m === "pre") { var a = $("pre").value.split("x"); return { w: +a[0], h: +a[1], fit: $("fit").value }; }
    if (m === "cm") {
      var dpi = +$("dpi").value, cw = IT.num("cmw", 0, 0, 200), ch = IT.num("cmh", 0, 0, 200);
      if (!cw && !ch) return null;
      var pw = Math.round(cw / 2.54 * dpi), ph = Math.round(ch / 2.54 * dpi);
      return { w: pw || Math.round(w * ph / h), h: ph || Math.round(h * pw / w), fit: cw && ch ? $("fit").value : "stretch", dpi: dpi };
    }
    tw = IT.num("w", 0, 0, 20000); th = IT.num("h", 0, 0, 20000);
    if (!tw && !th) return null;
    if ($("lock").checked) {
      var k = Math.min(tw ? tw / w : Infinity, th ? th / h : Infinity);
      return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), fit: "stretch" };
    }
    return { w: tw || Math.round(w * th / h), h: th || Math.round(h * tw / w), fit: $("fit").value };
  }
  function show() {
    var it = L.items()[0], e = $("calc"); if (!e) return;
    if (!it || !it.dim) { e.textContent = ""; return; }
    var im = new Image(); im.onload = function () {
      var t = target(im.naturalWidth, im.naturalHeight);
      e.textContent = "اندازه‌ی اصلی: " + PT.fa(im.naturalWidth) + "×" + PT.fa(im.naturalHeight) + (t ? " ← خروجی: " + PT.fa(t.w) + "×" + PT.fa(t.h) : "");
    }; im.src = it.url;
  }
  ["mode", "lock", "fit", "pre", "dpi"].forEach(function (id) { $(id).addEventListener("change", ui); });
  ["w", "h", "pct", "cmw", "cmh"].forEach(function (id) { $(id).addEventListener("input", show); });
  async function one(file, fmtSel, q, bgc, transp) {
    var im = await IT.load(file), t = target(im.w, im.h);
    if (!t) throw new Error("عرض یا ارتفاع را بنویس.");
    var sf = /png/i.test(file.type + file.name) ? "png" : /webp/i.test(file.type + file.name) ? "webp" : "jpg";
    var fmt = fmtSel === "same" ? sf : fmtSel, bg = fmt === "jpg" ? (bgc || "#ffffff") : null, c;
    if (t.fit === "stretch") c = IT.resample(im.img, im.w, im.h, t.w, t.h, bg);
    else {
      var cv = IT.canvas(t.w, t.h), x = cv.getContext("2d");
      if (bg || (t.fit === "contain" && !transp)) { x.fillStyle = bg || bgc || "#ffffff"; x.fillRect(0, 0, t.w, t.h); }
      var k = t.fit === "cover" ? Math.max(t.w / im.w, t.h / im.h) : Math.min(t.w / im.w, t.h / im.h), dw = im.w * k, dh = im.h * k;
      var part = IT.resample(im.img, im.w, im.h, dw, dh);
      x.drawImage(part, (t.w - dw) / 2, (t.h - dh) / 2, dw, dh); PT.free(part); c = cv;
    }
    var r = await IT.under(c, fmt, q, IT.num("maxkb", 0, 0, 100000) * 1024), blob = r.blob; PT.free(c); IT.release(im);
    if (t.dpi && fmt === "jpg") blob = await IT.dpi(blob, Math.round(t.dpi * r.w / t.w)); // اگر برای سقف حجم کوچک شد، اندازه‌ی سانتی‌متری ثابت بماند
    return { blob: blob, fmt: fmt, dim: r.w + "×" + r.h };
  }
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var out = [], used = {}, rows = [], q = +$("q").value / 100, bgc = $("bg").value, transp = $("transp").checked;
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "عکس " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var f = items[i].file, r;
        try { r = await one(f, $("fmt").value, q, bgc, transp); } catch (e) { if (e && e.cancel) throw e; if (items.length === 1) throw e; rows.push([f.name, "—", e.message]); continue; }
        out.push({ blob: r.blob, name: IT.uniq(IT.base(f.name) + "-" + r.dim.replace("×", "x") + "." + IT.ext(r.fmt), used) });
        rows.push([f.name, r.dim.replace("×", "×"), PT.bytes(r.blob.size)]);
        PT.tick(); await IT.sleep();
      }
      if (!out.length) { PT.msg("هیچ عکسی پردازش نشد.", "err"); return; }
      var box = await IT.deliver(out, PT.fa(out.length) + " عکس", "resized-images");
      if (out.length > 1 || rows.length > 1) IT.table(box, ["فایل", "اندازه‌ی جدید", "حجم"], rows.map(function (r) { return r.length === 3 ? [r[0], PT.fa(r[1]), r[2]] : r; }));
    });
  });
  $("clear").addEventListener("click", L.clear);
  ui();
})();
