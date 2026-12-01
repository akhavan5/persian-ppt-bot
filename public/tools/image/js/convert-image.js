/* تبدیل فرمت عکس: PNG، JPG و WebP (ورودی: JPG، PNG، WebP، GIF، BMP، AVIF، SVG). برای JPG، پس‌زمینه‌ی شفاف با رنگ دلخواه پر می‌شود. */
(function () {
  var $ = PT.$;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس" });
  IT.slider("q", "qv", "٪");
  function ui() { var f = $("fmt").value; $("g-q").hidden = f === "png"; $("g-bg").hidden = f !== "jpg"; }
  $("fmt").addEventListener("change", ui); ui();
  // پیوند مستقیم: /tools/image/convert-image#webp
  var hv = (location.hash || "").replace("#", ""); if (/^(png|jpg|webp)$/.test(hv)) { $("fmt").value = hv; ui(); }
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
          var b = await IT.encode(c, fmt, q); PT.free(c); IT.release(im);
          out.push({ blob: b, name: IT.uniq(IT.base(f.name) + "." + IT.ext(fmt), used) }); tb += f.size; ta += b.size;
          rows.push([f.name, PT.bytes(f.size), PT.bytes(b.size)]);
        } catch (e) { if (e && e.cancel) throw e; if (items.length === 1) throw e; rows.push([f.name, "—", e.message]); }
        PT.tick(); await IT.sleep();
      }
      if (!out.length) { PT.msg("هیچ عکسی تبدیل نشد.", "err"); return; }
      var box = await IT.deliver(out, PT.fa(out.length) + " عکس به " + fmt.toUpperCase().replace("JPG", "JPG"), "converted-images");
      if (items.length > 1) IT.table(box, ["فایل", "حجم اصلی", "حجم جدید"], rows);
    });
  });
  $("clear").addEventListener("click", L.clear);
})();
