/* تبدیل عکس به PDF: چرخش هر عکس، چند عکس در یک برگه (از جمله کارت در اندازه‌ی واقعی)، صاف‌کردن زمینه‌ی برگه و حجم هدف.
   عکسی که تغییری لازم ندارد (JPG/PNG بدون چرخش) بدون فشرده‌سازی دوباره درج می‌شود. */
(function () {
  var $ = PT.$, items = [];
  function sync() {
    var ul = $("list"); ul.textContent = "";
    items.forEach(function (it, i) {
      var b = function (txt, label, fn, off) { var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": label, text: txt }); x.disabled = !!off; x.onclick = fn; return x; };
      ul.appendChild(PT.el("li", { "class": "fitem" }, [
        PT.el("span", { "class": "num", text: PT.fa(i + 1) }),
        PT.el("img", { src: it.url, alt: "", width: "48", height: "48", style: "transform:rotate(" + it.rot + "deg)" }),
        PT.el("span", { "class": "nm", text: it.file.name, title: it.file.name }),
        PT.el("span", { "class": "muted", text: PT.bytes(it.file.size) }),
        b("↻", "چرخاندن", function () { it.rot = (it.rot + 90) % 360; sync(); }),
        b("↑", "بالاتر", function () { mv(i, -1); }, i === 0),
        b("↓", "پایین‌تر", function () { mv(i, 1); }, i === items.length - 1),
        b("✕", "حذف", function () { URL.revokeObjectURL(it.url); items.splice(i, 1); sync(); }),
      ]));
    });
    PT.runOff(!items.length);
    var per = $("per").value, n = per === "card" ? 2 : +per;
    $("info").textContent = items.length ? PT.fa(items.length) + " تصویر در " + PT.fa(Math.ceil(items.length / n)) + " برگه" : "";
    $("sbox").hidden = per !== "1"; $("mbox").hidden = per === "card";
  }
  function mv(i, d) { var j = i + d; if (j < 0 || j >= items.length) return; var t = items[i]; items[i] = items[j]; items[j] = t; sync(); }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: true, accept: /image\/|\.(jpe?g|png|webp|gif|bmp)$/i, bad: "فقط تصویر (JPG، PNG، WebP، GIF، BMP) قابل‌قبول است.",
    onFiles: function (files) { files.forEach(function (f) { items.push({ file: f, url: URL.createObjectURL(f), rot: 0 }); }); sync(); },
  });
  $("per").addEventListener("change", sync);

  function load(url, name) {
    return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { no(new Error("«" + name + "» را نتوانستم به‌عنوان تصویر باز کنم.")); }; im.src = url; });
  }
  // سایه و زمینه‌ی خاکستری عکس برگه: روشنایی هر ناحیه برآورد و زمینه سفید می‌شود
  function clean(c) {
    var w = c.width, h = c.height, sw = Math.max(8, Math.round(w / 32)), sh = Math.max(8, Math.round(h / 32));
    PT.gray(c);
    var s = document.createElement("canvas"); s.width = sw; s.height = sh; s.getContext("2d").drawImage(c, 0, 0, sw, sh);
    var d = s.getContext("2d").getImageData(0, 0, sw, sh), a = d.data, m = new Uint8Array(sw * sh), x, y, i, j;
    for (y = 0; y < sh; y++) for (x = 0; x < sw; x++) { var v = 0; for (j = Math.max(0, y - 2); j <= Math.min(sh - 1, y + 2); j++) for (i = Math.max(0, x - 2); i <= Math.min(sw - 1, x + 2); i++) v = Math.max(v, a[(j * sw + i) * 4]); m[y * sw + x] = v; }
    for (i = 0; i < sw * sh; i++) a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = m[i];
    s.getContext("2d").putImageData(d, 0, 0);
    var bg = document.createElement("canvas"); bg.width = w; bg.height = h; var bx = bg.getContext("2d"); bx.imageSmoothingEnabled = true; bx.drawImage(s, 0, 0, w, h);
    var cx = c.getContext("2d"), p = cx.getImageData(0, 0, w, h), pa = p.data, ba = bx.getImageData(0, 0, w, h).data;
    for (i = 0; i < pa.length; i += 4) { var t = (pa[i] / Math.max(40, ba[i])) * 255, g = Math.max(0, Math.min(255, (t - 70) * 255 / 155)); pa[i] = pa[i + 1] = pa[i + 2] = g; }
    cx.putImageData(p, 0, 0); PT.free(bg); PT.free(s);
  }
  // o: {effect, max (بیشینه‌ی ضلع به پیکسل), q}
  async function prepare(it, o) {
    if (!it.rot && !o.effect && !o.max) return PT.imageBytes(it.file);
    var im = await load(it.url, it.file.name), k = Math.min(1, (o.max || 3500) / Math.max(im.naturalWidth, im.naturalHeight));
    var w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k)), c = document.createElement("canvas");
    c.width = it.rot % 180 ? h : w; c.height = it.rot % 180 ? w : h;
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate(it.rot * Math.PI / 180); x.drawImage(im, -w / 2, -h / 2, w, h);
    if (o.effect === "gray") PT.gray(c); else if (o.effect === "clean") clean(c);
    var bytes = await PT.jpegBytes(c, o.q || 0.9); PT.free(c);
    return { bytes: bytes, kind: "jpg" };
  }
  var A4 = [595.28, 841.89], SIZES = { a4: A4, letter: [612, 792] }, MM = 72 / 25.4;
  async function build(o) {
    var L = await PT.pdfLib(), d = await L.PDFDocument.create();
    var per = $("per").value, sz = $("size").value, ori = $("ori").value, m = +$("margin").value, pg = null;
    for (var i = 0; i < items.length; i++) {
      PT.progress(i, items.length, "تصویر " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
      var ib = await prepare(items[i], o);
      var img = ib.kind === "png" ? await d.embedPng(ib.bytes) : await d.embedJpg(ib.bytes);
      var iw = img.width, ih = img.height, pw, ph, box;
      if (per === "1") {
        if (sz === "fit") { var k0 = 842 / Math.max(iw, ih); pw = iw * k0 + 2 * m; ph = ih * k0 + 2 * m; }
        else { var s = SIZES[sz], land = ori === "land" || (ori === "auto" && iw > ih); pw = land ? s[1] : s[0]; ph = land ? s[0] : s[1]; }
        pg = d.addPage([pw, ph]); box = [m, m, pw - 2 * m, ph - 2 * m];
      } else if (per === "card") {
        if (i % 2 === 0) pg = d.addPage(A4);
        var cw = 85.6 * MM, ch = 54 * MM; if (ih > iw) { var t = cw; cw = ch; ch = t; }
        box = [(A4[0] - cw) / 2, i % 2 ? A4[1] * 0.52 - ch : A4[1] * 0.62, cw, ch];
      } else {
        var n = +per, cols = n === 4 ? 2 : 1, idx = i % n;
        if (idx === 0) pg = d.addPage(A4);
        var bw = (A4[0] - 2 * m - (cols - 1) * 10) / cols, bh = (A4[1] - 2 * m - 10) / 2;
        var col = idx % cols, row = Math.floor(idx / cols);
        box = [m + (cols > 1 ? (1 - col) : 0) * (bw + 10), A4[1] - m - (row + 1) * bh - row * 10, bw, bh];
      }
      var k = Math.min(box[2] / iw, box[3] / ih), w = iw * k, h = ih * k;
      pg.drawImage(img, { x: box[0] + (box[2] - w) / 2, y: box[1] + (box[3] - h) / 2, width: w, height: h });
      PT.tick(); await new Promise(function (r) { setTimeout(r, 0); });
    }
    d.setProducer("pptsaz.ir"); d.setCreator("pptsaz.ir");
    return d.save();
  }
  $("run").addEventListener("click", function () {
    PT.run(async function () {
      var effect = $("effect").value, max = PT.num("target", 0) * 1024, bytes = await build({ effect: effect }), note = "";
      if (max > 0 && bytes.length > max) {
        var r = await PT.fit(function (l) { return build({ effect: effect, max: Math.round(l[0] * 11), q: l[1] + 0.08 }); }, max);
        bytes = r.bytes;
        note = r.ok ? "✅ زیر " + PT.bytes(max) + " شد. خوانا بودن نوشته‌ها را در پیش‌نمایش ببین." : "⚠ زیر " + PT.bytes(max) + " نشد؛ کوچک‌ترین حالت ساخته شد. عکس‌ها را در چند فایل جدا بساز.";
      }
      var box = PT.done([{ blob: PT.pdfBlob(bytes), name: PT.fname($("outname").value, "images") + ".pdf" }], PT.bytes(bytes.length));
      if (note) box.appendChild(PT.el("p", { "class": "muted", text: note }));
      var pv = PT.el("div"); box.appendChild(pv); await PT.preview(bytes, 1, pv);
    });
  });
  $("clear").addEventListener("click", function () { items.forEach(function (it) { URL.revokeObjectURL(it.url); }); items = []; sync(); PT.msg(""); $("out").textContent = ""; });
  sync();
})();
