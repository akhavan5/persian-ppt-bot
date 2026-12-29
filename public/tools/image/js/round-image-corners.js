/* گرد کردن گوشه‌ی عکس و دایره‌ای کردن: پیش‌نمایش زنده، خروجی PNG/WebP شفاف یا JPG با رنگ زمینه. */
(function () {
  var $ = PT.$, cur = null, curUrl = null;
  var L = IT.files({ list: "list", info: "info", multiple: true, noun: "عکس", onChange: function (it) { load(it[0]); } });
  IT.slider("rad", "radv", "٪", preview);
  IT.slider("q", "qv", "٪");
  IT.slider("bw", "bwv", "٪", preview);
  async function load(it) {
    if (cur) { IT.release(cur); cur = null; }
    if (!it) { $("pvbox").hidden = true; return; }
    try { cur = await IT.load(it.file); $("pvbox").hidden = false; preview(); } catch (e) { PT.msg(e.message, "err"); }
  }
  // رسم: maxSide = بزرگ‌ترین ضلع خروجی (پیش‌نمایش کوچک، خروجی نهایی کامل)
  function render(im, full) {
    var circle = $("circle").checked, w = im.w, h = im.h, sx = 0, sy = 0, sw = w, sh = h;
    if (circle) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; }
    var k = full ? 1 : Math.min(1, 480 / Math.max(sw, sh)), ow = Math.max(1, Math.round(sw * k)), oh = Math.max(1, Math.round(sh * k));
    var c = IT.canvas(ow, oh), x = c.getContext("2d"), fmt = $("fmt").value;
    if (fmt === "jpg" || !$("transp").checked) { x.fillStyle = $("bg").value; x.fillRect(0, 0, ow, oh); }
    var r = circle ? Math.min(ow, oh) / 2 : (+$("rad").value / 100) * Math.min(ow, oh);
    x.save(); IT.rr(x, c, 0, 0, ow, oh, r); x.clip(); x.imageSmoothingQuality = "high"; x.drawImage(im.img, sx, sy, sw, sh, 0, 0, ow, oh);
    var bw = +$("bw").value / 100 * Math.min(ow, oh);
    if (bw) { x.lineWidth = bw * 2; x.strokeStyle = $("bc").value; IT.rr(x, c, 0, 0, ow, oh, r); x.stroke(); }
    x.restore();
    return c;
  }
  function preview() {
    if (!cur) return; var c = render(cur, false), p = $("pv"); p.width = c.width; p.height = c.height;
    p.getContext("2d").clearRect(0, 0, c.width, c.height); p.getContext("2d").drawImage(c, 0, 0); PT.free(c);
  }
  function ui() {
    var fmt = $("fmt").value; $("transp").disabled = fmt === "jpg"; if (fmt === "jpg") $("transp").checked = false;
    $("g-bg").hidden = $("transp").checked; $("g-q").hidden = fmt === "png"; $("rad").disabled = $("circle").checked; preview();
  }
  ["fmt", "transp", "circle", "bg", "bc"].forEach(function (id) { $(id).addEventListener("input", ui); $(id).addEventListener("change", ui); });
  $("run").addEventListener("click", function () {
    var items = L.items(); if (!items.length) return;
    PT.run(async function () {
      var fmt = $("fmt").value, out = [], used = {};
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "عکس " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var f = items[i].file, im = await IT.load(f), c = render(im, true), b = await IT.encode(c, fmt, +$("q").value / 100);
        PT.free(c); IT.release(im); out.push({ blob: b, name: IT.uniq(IT.base(f.name) + "-rounded." + IT.ext(fmt), used) }); PT.tick(); await IT.sleep();
      }
      await IT.deliver(out, PT.fa(out.length) + " عکس", "rounded-images");
    });
  });
  $("clear").addEventListener("click", L.clear);
  ui();
})();
