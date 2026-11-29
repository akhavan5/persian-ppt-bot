/* تبدیل عکس به PDF: JPG و PNG بدون افت کیفیت درج می‌شوند؛ WebP/GIF/BMP و عکس‌های چرخیده‌ی گوشی با بوم مرورگر آماده می‌شوند. */
(function () {
  var $ = PT.$, items = [];
  function sync() {
    var ul = $("list"); ul.textContent = "";
    items.forEach(function (it, i) {
      var b = function (txt, label, fn, off) { var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": label, text: txt }); x.disabled = !!off; x.onclick = fn; return x; };
      ul.appendChild(PT.el("li", { "class": "fitem" }, [
        PT.el("span", { "class": "num", text: PT.fa(i + 1) }),
        PT.el("img", { src: it.url, alt: "", width: "48", height: "48" }),
        PT.el("span", { "class": "nm", text: it.file.name, title: it.file.name }),
        PT.el("span", { "class": "muted", text: PT.bytes(it.file.size) }),
        b("↑", "بالاتر", function () { mv(i, -1); }, i === 0),
        b("↓", "پایین‌تر", function () { mv(i, 1); }, i === items.length - 1),
        b("✕", "حذف", function () { URL.revokeObjectURL(it.url); items.splice(i, 1); sync(); }),
      ]));
    });
    PT.runOff(!items.length);
    $("info").textContent = items.length ? PT.fa(items.length) + " تصویر؛ هر تصویر یک صفحه می‌شود." : "";
  }
  function mv(i, d) { var j = i + d; if (j < 0 || j >= items.length) return; var t = items[i]; items[i] = items[j]; items[j] = t; sync(); }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: true, accept: /image\/|\.(jpe?g|png|webp|gif|bmp)$/i, bad: "فقط تصویر (JPG، PNG، WebP، GIF، BMP) قابل‌قبول است.",
    onFiles: function (files) { files.forEach(function (f) { items.push({ file: f, url: URL.createObjectURL(f) }); }); sync(); },
  });
  var SIZES = { a4: [595.28, 841.89], letter: [612, 792] };
  $("run").addEventListener("click", function () {
    PT.run(async function () {
      var L = await PT.pdfLib(), d = await L.PDFDocument.create();
      var sz = $("size").value, ori = $("ori").value, m = +$("margin").value;
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "تصویر " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var ib = await PT.imageBytes(items[i].file);
        var img = ib.kind === "png" ? await d.embedPng(ib.bytes) : await d.embedJpg(ib.bytes);
        var iw = img.width, ih = img.height, pw, ph;
        if (sz === "fit") { var k0 = 842 / Math.max(iw, ih); pw = iw * k0 + 2 * m; ph = ih * k0 + 2 * m; }
        else {
          var s = SIZES[sz], land = ori === "land" || (ori === "auto" && iw > ih);
          pw = land ? s[1] : s[0]; ph = land ? s[0] : s[1];
        }
        var k = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih), w = iw * k, h = ih * k;
        var pg = d.addPage([pw, ph]);
        pg.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
        PT.tick(); await new Promise(function (r) { setTimeout(r, 0); });
      }
      d.setProducer("pptsaz.ir"); d.setCreator("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await d.save()), name: PT.fname($("outname").value, "images") + ".pdf" }], PT.fa(items.length) + " صفحه");
    });
  });
  $("clear").addEventListener("click", function () { items.forEach(function (it) { URL.revokeObjectURL(it.url); }); items = []; sync(); PT.msg(""); $("out").textContent = ""; });
  sync();
})();
