/* حذف متادیتا (EXIF، GPS، XMP، IPTC): روش پیش‌فرض بدون بازسازی عکس است و بخش‌های متادیتا را مستقیماً از فایل JPEG/PNG/WebP برمی‌دارد (کیفیت دست‌نخورده).
   روش دوم بازسازی کامل با بوم مرورگر است. پیش از حذف، آنچه در فایل هست نشان داده می‌شود و بعد از حذف دوباره بررسی می‌شود. */
(function () {
  var $ = PT.$;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس", onAdd: function (it, sync) { analyze(it.file).then(function (a) { it.note = a.text; it.an = a; sync(); }, function () {}); } });
  IT.slider("q", "qv", "٪");
  function kind(u) {
    if (u[0] === 0xff && u[1] === 0xd8) return "jpg";
    if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return "png";
    if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50) return "webp";
    return "other";
  }
  var str = function (u, a, b) { var s = ""; for (var i = a; i < b && i < u.length; i++) s += String.fromCharCode(u[i]); return s; };

  /* ---------- خواندن EXIF (فقط نمایش) ---------- */
  function readTiff(u, t) {
    var r = {}, le = u[t] === 0x49;
    var g16 = function (o) { return le ? u[o] | (u[o + 1] << 8) : (u[o] << 8) | u[o + 1]; };
    var g32 = function (o) { return le ? (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0 : ((u[o] << 24) | (u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]) >>> 0; };
    function ascii(e) { var n = g32(e + 4), o = n <= 4 ? e + 8 : t + g32(e + 8); return str(u, o, o + n).replace(/\0.*$/, "").trim(); }
    function rats(e, c) { var o = t + g32(e + 8), a = []; for (var i = 0; i < c; i++) a.push(g32(o + i * 8) / (g32(o + i * 8 + 4) || 1)); return a; }
    function ifd(off, fn) { var p = t + off; if (p + 2 > u.length) return; var n = g16(p); for (var i = 0; i < n; i++) { var e = p + 2 + i * 12; if (e + 12 > u.length) break; fn(g16(e), e); } }
    var gpsOff = 0, exifOff = 0;
    try {
      ifd(g32(t + 4), function (tag, e) {
        if (tag === 0x010f) r.make = ascii(e); else if (tag === 0x0110) r.model = ascii(e); else if (tag === 0x0131) r.software = ascii(e);
        else if (tag === 0x0132) r.date = ascii(e); else if (tag === 0x8769) exifOff = g32(e + 8); else if (tag === 0x8825) gpsOff = g32(e + 8);
      });
      if (exifOff) ifd(exifOff, function (tag, e) { if (tag === 0x9003) r.date = ascii(e); else if (tag === 0xa434) r.lens = ascii(e); else if (tag === 0xa431 || tag === 0xa430) r.owner = ascii(e); });
      if (gpsOff) {
        var ref = {}, v = {}; r.gpsTag = true;
        ifd(gpsOff, function (tag, e) { if (tag === 1 || tag === 3) ref[tag] = String.fromCharCode(u[e + 8]); else if (tag === 2 || tag === 4) v[tag] = rats(e, 3); });
        if (v[2] && v[4]) { var d = function (a) { return a[0] + a[1] / 60 + a[2] / 3600; }; r.lat = (ref[1] === "S" ? -1 : 1) * d(v[2]); r.lon = (ref[3] === "W" ? -1 : 1) * d(v[4]); }
      }
    } catch (e) {}
    return r;
  }
  function describe(ex, extra) {
    var p = [];
    if (ex.gpsTag) p.push("📍 موقعیت مکانی (GPS)" + (ex.lat != null ? ": " + ex.lat.toFixed(5) + "، " + ex.lon.toFixed(5) : ""));
    if (ex.make || ex.model) p.push("📷 دستگاه: " + [ex.make, ex.model].filter(Boolean).join(" "));
    if (ex.date) p.push("🕒 تاریخ: " + ex.date);
    if (ex.software) p.push("نرم‌افزار: " + ex.software);
    if (ex.owner) p.push("نام صاحب: " + ex.owner);
    (extra || []).forEach(function (x) { p.push(x); });
    return p;
  }
  async function analyze(file) {
    var u = new Uint8Array(await PT.readBuf(file)), k = kind(u), ex = {}, extra = [];
    if (k === "jpg") {
      var i = 2;
      while (i + 4 < u.length && u[i] === 0xff) {
        var m = u[i + 1], len = (u[i + 2] << 8) | u[i + 3];
        if (m === 0xda) break;
        if (m === 0xe1 && str(u, i + 4, i + 8) === "Exif") ex = readTiff(u, i + 10);
        else if (m === 0xe1 && /ns\.adobe\.com\/xap/.test(str(u, i + 4, i + 40))) extra.push("XMP (اطلاعات ویرایش)");
        else if (m === 0xed) extra.push("IPTC/Photoshop (توضیح و کپی‌رایت)");
        else if (m === 0xfe) extra.push("توضیح (Comment)");
        i += 2 + len;
      }
    } else if (k === "png") {
      var p = 8;
      while (p + 12 <= u.length) {
        var n = ((u[p] << 24) | (u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]) >>> 0, t = str(u, p + 4, p + 8);
        if (t === "eXIf") ex = readTiff(u, p + 8); else if (t === "tEXt" || t === "zTXt") extra.push("متن توصیفی (" + t + ")"); else if (t === "iTXt") extra.push("متن/XMP (iTXt)"); else if (t === "tIME") extra.push("زمان ویرایش");
        if (t === "IDAT") break; p += 12 + n;
      }
    } else if (k === "webp") {
      var q = 12;
      while (q + 8 <= u.length) {
        var t2 = str(u, q, q + 4), n2 = (u[q + 4] | (u[q + 5] << 8) | (u[q + 6] << 16) | (u[q + 7] << 24)) >>> 0;
        if (t2 === "EXIF") ex = readTiff(u, q + (u[q + 8] === 0x45 ? 14 : 8)); else if (t2 === "XMP ") extra.push("XMP (اطلاعات ویرایش)");
        q += 8 + n2 + (n2 & 1);
      }
    }
    var d = describe(ex, extra);
    return { kind: k, ex: ex, extra: extra, count: d.length, gps: !!ex.gpsTag, text: d.length ? "⚠ " + d.join(" · ") : "ابرداده‌ی مهمی در این فایل پیدا نشد (ممکن است بخش‌های دیگر وجود داشته باشد)." };
  }

  /* ---------- حذف بدون افت کیفیت ---------- */
  function cat(parts) { var n = 0; parts.forEach(function (a) { n += a.length; }); var o = new Uint8Array(n), p = 0; parts.forEach(function (a) { o.set(a, p); p += a.length; }); return o; }
  function exifOnlyOrient(o) { // EXIF مینیمال که فقط جهت عکس را دارد
    return new Uint8Array([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
  }
  function stripJpg(u, keepO, dropIcc) {
    var out = [u.subarray(0, 2)], i = 2, n = u.length, orient = PT.jpegOrient(u), first = true, ins = false, done = false;
    while (i + 1 < n) {
      if (u[i] !== 0xff) { i++; continue; }
      var m = u[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd9) { out.push(u.subarray(i, i + 2)); done = true; break; }
      if (m === 0x00 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { out.push(u.subarray(i, i + 2)); i += 2; continue; }
      var len = (u[i + 2] << 8) | u[i + 3], e = Math.min(n, i + 2 + len), seg = u.subarray(i, e), keep = true;
      if (m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe3 && m <= 0xec) || m === 0xef) keep = false;
      else if (m === 0xe2) keep = !dropIcc && str(u, i + 4, i + 15) === "ICC_PROFILE";
      if (keep) out.push(seg);
      if (m === 0xe0 && !ins) { ins = true; if (keepO && orient > 1) out.push(exifOnlyOrient(orient)); }
      if (m !== 0xe0 && !ins && (m === 0xdb || m === 0xc0 || m === 0xc2 || m === 0xc4)) { /* بدون APP0 */ }
      i = e;
      if (m === 0xda) { var j = i; while (j < n - 1) { if (u[j] === 0xff) { var nm = u[j + 1]; if (nm !== 0 && !(nm >= 0xd0 && nm <= 0xd7) && nm !== 0xff) break; } j++; } out.push(u.subarray(i, j)); i = j; }
    }
    if (!ins && keepO && orient > 1) out.splice(1, 0, exifOnlyOrient(orient));
    var res = cat(out);
    return { bytes: res, trailing: done ? 0 : 0 };
  }
  function stripPng(u, dropIcc) {
    var drop = { tEXt: 1, zTXt: 1, iTXt: 1, eXIf: 1, tIME: 1, dSIG: 1 }; if (dropIcc) drop.iCCP = 1;
    var out = [u.subarray(0, 8)], p = 8;
    while (p + 12 <= u.length) {
      var n = ((u[p] << 24) | (u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]) >>> 0, t = str(u, p + 4, p + 8), e = p + 12 + n;
      if (!drop[t]) out.push(u.subarray(p, e)); p = e; if (t === "IEND") break;
    }
    return { bytes: cat(out) };
  }
  function stripWebp(u, dropIcc) {
    var out = [], q = 12, flagsAt = -1;
    while (q + 8 <= u.length) {
      var t = str(u, q, q + 4), n = (u[q + 4] | (u[q + 5] << 8) | (u[q + 6] << 16) | (u[q + 7] << 24)) >>> 0, e = Math.min(u.length, q + 8 + n + (n & 1));
      if (t === "EXIF" || t === "XMP " || (dropIcc && t === "ICCP")) { q = e; continue; }
      var seg = u.slice(q, e); if (t === "VP8X") seg[8] = seg[8] & ~(0x08 | 0x04 | (dropIcc ? 0x20 : 0));
      out.push(seg); q = e;
    }
    var body = cat(out), hd = new Uint8Array(12); hd.set(u.subarray(0, 12)); var sz = body.length + 4;
    hd[4] = sz & 255; hd[5] = (sz >> 8) & 255; hd[6] = (sz >> 16) & 255; hd[7] = (sz >> 24) & 255;
    return { bytes: cat([hd, body]) };
  }
  async function viaCanvas(file, k, q) {
    var im = await IT.load(file), c = IT.toCanvas(im), fmt = k === "jpg" ? "jpg" : k === "webp" && IT.webpOk() ? "webp" : "png";
    if (fmt === "jpg") c = IT.flat(c, "#ffffff");
    var b = await IT.encode(c, fmt, q); PT.free(c); IT.release(im); return { blob: b, ext: fmt };
  }
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var method = $("method").value, keepO = $("orient").checked, dropIcc = $("icc").checked, q = +$("q").value / 100;
      var out = [], rows = [], used = {};
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "عکس " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var f = items[i].file, u = new Uint8Array(await PT.readBuf(f)), k = kind(u), blob, ext, note = "", before = items[i].an || (await analyze(f));
        try {
          if (method === "lossless" && k !== "other") {
            var r = k === "jpg" ? stripJpg(u, keepO, dropIcc) : k === "png" ? stripPng(u, dropIcc) : stripWebp(u, dropIcc);
            ext = k; blob = new Blob([r.bytes], { type: k === "jpg" ? "image/jpeg" : "image/" + k }); note = "بدون بازسازی (کیفیت دست‌نخورده)";
          } else {
            var v = await viaCanvas(f, k, q); blob = v.blob; ext = v.ext; note = k === "other" ? "به " + v.ext.toUpperCase() + " بازسازی شد (انیمیشن GIF ثابت می‌شود)" : "بازسازی کامل";
          }
        } catch (e) { if (e && e.cancel) throw e; if (items.length === 1) throw e; rows.push([f.name, PT.bytes(f.size), "—", e.message]); continue; }
        var after = await analyze(new File([blob], "x." + ext)), clean = !after.gps && !(after.ex && (after.ex.make || after.ex.model || after.ex.date)) && !after.extra.length;
        out.push({ blob: blob, name: IT.uniq(IT.base(f.name) + "-clean." + ext, used) });
        rows.push([f.name, PT.bytes(f.size), PT.bytes(blob.size), (clean ? "✅ پاک شد" : "⚠ بخشی باقی ماند") + (before.gps ? " (GPS حذف شد)" : "") + " — " + note]);
        PT.tick(); await IT.sleep();
      }
      if (!out.length) { PT.msg("هیچ عکسی پردازش نشد.", "err"); return; }
      var box = await IT.deliver(out, PT.fa(out.length) + " عکس بدون متادیتا", "clean-images");
      IT.table(box, ["فایل", "حجم قبل", "حجم بعد", "وضعیت"], rows);
    });
  });
  function ui() { var l = $("method").value === "lossless"; $("g-lossless").hidden = !l; $("g-q").hidden = l; }
  $("method").addEventListener("change", ui); ui();
  $("clear").addEventListener("click", L.clear);
})();
