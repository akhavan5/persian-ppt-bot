/* تبدیل فرمت عکس: PNG، JPG و WebP (ورودی: JPG، PNG، WebP، GIF، BMP، AVIF، SVG). برای JPG، پس‌زمینه‌ی شفاف با رنگ دلخواه پر می‌شود. */
(function () {
  var $ = PT.$;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس" });
  IT.slider("q", "qv", "٪");
  IT.slider("th", "thv", "");
  function ui() { var f = $("fmt").value; $("g-q").hidden = f === "png"; $("g-bg").hidden = f !== "jpg"; $("g-sign").hidden = f === "jpg"; $("g-th").hidden = f === "jpg" || !$("white").checked; }
  $("white").addEventListener("change", ui);
  $("fmt").addEventListener("change", ui); ui();
  // پیوند مستقیم: /tools/image/convert-image#webp
  var hv = (location.hash || "").replace("#", ""); if (/^(png|jpg|webp)$/.test(hv)) { $("fmt").value = hv; ui(); }
  // کاغذ روشن شفاف می‌شود و جوهر می‌ماند؛ حاشیه‌ی خالی دور آن بریده می‌شود
  function cutPaper(c, th, ink) {
    var x = c.getContext("2d"), w = c.width, h = c.height, im = x.getImageData(0, 0, w, h), a = im.data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var i = 0; i < a.length; i += 4) {
      var l = a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114, al = Math.max(0, Math.min(1, (th - l) / 40)) * (a[i + 3] / 255);
      a[i + 3] = Math.round(al * 255);
      if (ink === "black") a[i] = a[i + 1] = a[i + 2] = 0; else if (ink === "blue") { a[i] = 20; a[i + 1] = 45; a[i + 2] = 150; }
      if (a[i + 3] > 40) { var p = i / 4, px = p % w, py = (p / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    }
    x.putImageData(im, 0, 0);
    if (x1 < 0) throw new Error("چیزی تیره‌تر از زمینه پیدا نشد؛ آستانه را بالاتر ببر.");
    var m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    var n = IT.canvas(x1 - x0 + 1, y1 - y0 + 1); n.getContext("2d").drawImage(c, -x0, -y0); PT.free(c); return n;
  }
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var fmt = $("fmt").value, q = +$("q").value / 100, bg = $("bg").value, out = [], used = {}, rows = [], tb = 0, ta = 0;
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "عکس " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var f = items[i].file;
        try {
          var im = await IT.load(f), c = IT.canvas(im.w, im.h), x = c.getContext("2d");
          if (fmt === "jpg") { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(im.img, 0, 0, im.w, im.h);
          if (fmt !== "jpg" && $("white").checked) c = cutPaper(c, +$("th").value, $("ink").value);
          var b = await IT.encode(c, fmt, q); PT.free(c); IT.release(im);
          out.push({ blob: b, name: IT.uniq(IT.base(f.name) + "." + IT.ext(fmt), used) }); tb += f.size; ta += b.size;
          rows.push([f.name, PT.bytes(f.size), PT.bytes(b.size)]);
        } catch (e) { if (e && e.cancel) throw e; if (items.length === 1) throw e; rows.push([f.name, "—", e.message]); }
        PT.tick(); await IT.sleep();
      }
      if (!out.length) { PT.msg("هیچ عکسی تبدیل نشد.", "err"); return; }
      var box = await IT.deliver(out, PT.fa(out.length) + " عکس به " + fmt.toUpperCase().replace("JPG", "JPG"), "converted-images");
      if (items.length > 1) IT.table(box, ["فایل", "حجم اصلی", "حجم جدید"], rows);
      else if (fmt !== "jpg") box.appendChild(PT.el("img", { src: PT.blobUrl(out[0].blob), alt: "پیش‌نمایش", "class": "checker", style: "max-width:100%;max-height:260px;display:block;margin:10px auto" }));
    });
  });
  $("clear").addEventListener("click", L.clear);
})();
