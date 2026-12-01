/* کم‌حجم کردن PPTX: عکس‌های سنگین داخل فایل (JPEG و PNG) در مرورگر دوباره فشرده و در صورت نیاز کوچک‌تر می‌شوند.
   PNGهای بدون شفافیت (مثل اسکرین‌شات) می‌توانند به JPEG تبدیل شوند. ویدیو و صدا دست‌نخورده می‌ماند. */
(function () {
  var $ = PT.$;
  var L = OT.files({ list: "list", info: "info", multiple: false, icon: "📊", accept: /\.pptx$/i, bad: "فقط فایل PPTX قابل‌قبول است (فایل قدیمی PPT را در پاورپوینت با Save As به PPTX تبدیل کن).", onChange: function () {} });
  IT.slider("q", "qv", "٪");
  var isOpaque = function (c) { var w = c.width, h = c.height, x = c.getContext("2d"); for (var y = 0; y < h; y += 256) { var d = x.getImageData(0, y, w, Math.min(256, h - y)).data; for (var i = 3; i < d.length; i += 4) if (d[i] < 255) return false; } return true; };
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return; var f = items[0];
    PT.run(async function () {
      var q = +$("q").value / 100, maxd = +$("maxd").value, conv = $("conv").checked, minb = IT.num("min", 50, 0, 100000) * 1024;
      PT.msg("در حال خواندن فایل…"); var zip = await OT.open(f);
      if (!zip.file("ppt/presentation.xml")) throw new Error("این فایل PPTX معتبر نیست.");
      var names = Object.keys(zip.files), cands = names.filter(function (n) { return /^ppt\/media\/[^/]+\.(jpe?g|png)$/i.test(n); }), ren = {}, st = { done: 0, skip: 0, conv: 0, saved: 0 };
      if (conv) { // اگر جلوه‌ی «رنگ شفاف» به‌کار رفته باشد، تبدیل PNG به JPEG آن را خراب می‌کند
        for (var a of names.filter(function (n) { return /^ppt\/(slides|slideLayouts|slideMasters)\/[^/]+\.xml$/.test(n); })) { if ((await OT.text(zip, a)).indexOf("clrChange") >= 0) { conv = false; break; } }
      }
      for (var i = 0; i < cands.length; i++) {
        PT.progress(i, cands.length, "فشرده‌سازی عکس " + PT.fa(i + 1) + " از " + PT.fa(cands.length) + "…"); PT.tick();
        var name = cands[i], u = await zip.file(name).async("uint8array"), isPng = /\.png$/i.test(name);
        if (u.length < minb) { st.skip++; continue; }
        var im; try { im = await IT.load(new File([u], name, { type: isPng ? "image/png" : "image/jpeg" })); } catch (e) { st.skip++; continue; }
        var k = maxd ? Math.min(1, maxd / Math.max(im.w, im.h)) : 1, c = IT.resample(im.img, im.w, im.h, im.w * k, im.h * k, isPng ? null : "#ffffff"), blob = null, nn = name;
        try {
          if (!isPng) { var b = await IT.encode(c, "jpg", q); if (b.size < u.length * 0.92) blob = b; }
          else if (conv && isOpaque(c)) { var j = await IT.encode(c, "jpg", q); if (j.size < u.length * 0.8) { blob = j; nn = name.replace(/\.png$/i, ".jpeg"); if (zip.file(nn)) nn = name.replace(/\.png$/i, "-c.jpeg"); } }
          if (!blob && isPng && k < 1) { var pg = await IT.encode(c, "png"); if (pg.size < u.length * 0.95) blob = pg; }
        } finally { PT.free(c); IT.release(im); }
        if (blob) {
          st.saved += u.length - blob.size; st.done++;
          zip.file(nn, await blob.arrayBuffer(), { compression: "STORE" });
          if (nn !== name) { zip.remove(name); ren[name.replace(/^ppt\//, "")] = nn.replace(/^ppt\//, ""); st.conv++; }
        } else st.skip++;
        await OT.sleep();
      }
      var keys = Object.keys(ren);
      if (keys.length) { // مسیر عکس‌های تغییرنام‌داده در همه‌ی رابطه‌ها و نوع محتوا به‌روز شود
        var rels = names.filter(function (n) { return /\.rels$/.test(n); });
        for (var r = 0; r < rels.length; r++) {
          var x = await OT.text(zip, rels[r]); if (x == null) continue; var y = x;
          keys.forEach(function (o) { y = y.split('"' + "../" + o.replace(/^media\//, "media/") + '"').join('"../' + ren[o] + '"').split('"/ppt/' + o + '"').join('"/ppt/' + ren[o] + '"').split('"' + o + '"').join('"' + ren[o] + '"'); });
          if (y !== x) zip.file(rels[r], y);
        }
        var ct = await OT.text(zip, "[Content_Types].xml");
        ct = ct.replace(/<Override\b[^>]*\/>/g, function (m) { var pn = OT.attr(m, "PartName") || ""; return keys.some(function (o) { return pn === "/ppt/" + o; }) ? "" : m; });
        if (!/<Default\b[^>]*Extension="jpe?g"/i.test(ct)) ct = ct.replace(/(<Types\b[^>]*>)/, '$1<Default Extension="jpeg" ContentType="image/jpeg"/>');
        zip.file("[Content_Types].xml", ct);
      }
      PT.progress(cands.length, cands.length, "ساخت فایل جدید…"); await OT.sleep();
      var out = await OT.dlZip(zip, f.name, 6);
      var heavy = names.filter(function (n) { return /^ppt\/media\/[^/]+\.(mp4|mov|m4v|wmv|avi|mp3|wav|m4a|wma)$/i.test(n); }).map(function (n) { return { n: n.split("/").pop(), s: zip.file(n) && zip.file(n)._data ? zip.file(n)._data.uncompressedSize : 0 }; }).sort(function (a, b) { return b.s - a.s; });
      if (out.size >= f.size * 0.98) { PT.msg("حجم فایل تقریباً کم نشد؛ عکس‌های سنگین نداشت یا از قبل بهینه است." + (heavy.length ? " ویدیو و صدای داخل فایل دست‌نخورده می‌ماند و بخش بزرگی از حجم است." : ""), "err"); return; }
      var box = PT.done([{ blob: out, name: PT.base(f.name) + "-compressed.pptx" }], IT.pct(f.size, out.size));
      IT.table(box, ["مورد", "مقدار"], [["حجم قبل", PT.bytes(f.size)], ["حجم بعد", PT.bytes(out.size)], ["عکس فشرده‌شده", PT.fa(st.done) + " از " + PT.fa(cands.length)], ["PNG تبدیل‌شده به JPEG", PT.fa(st.conv)], ["عکس بدون تغییر (کوچک یا از قبل بهینه)", PT.fa(st.skip)]].concat(heavy.length ? [["ویدیو و صدای دست‌نخورده", PT.fa(heavy.length) + " فایل"]] : []));
    });
  });
})();
