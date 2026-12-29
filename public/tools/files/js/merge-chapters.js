/* ادغام فصل‌های پایان‌نامه در یک PDF با نشانک برای هر فصل. */
(function () {
  "use strict";
  var WORDS = ["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم"];
  // کلید مرتب‌سازی: صفحه‌های آغازین، سپس فصل‌ها به شماره، سپس منابع و پیوست
  function rank(name) {
    var s = PT.en(name).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\.(pdf|jpe?g|png)$/i, "");
    var front = ["جلد", "عنوان", "بسم", "صورتجلسه", "صورت جلسه", "صورت‌جلسه", "تایید", "تأیید", "تعهد", "اصالت", "تقدیم", "تشکر", "سپاس", "چکیده", "فهرست"];
    for (var i = 0; i < front.length; i++) if (s.indexOf(front[i]) >= 0) return i - 100;
    if (/منابع|مراجع|reference/i.test(s)) return 1000;
    if (/پیوست|ضمیمه|appendix/i.test(s)) return 1001;
    if (/abstract|انگلیسی/i.test(s)) return 1002;
    var w = /(?:فصل|بخش)[\s_-]*(اول|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم)/.exec(s);
    if (w) return WORDS.indexOf(w[1]) + 1;
    var n = /\d+/.exec(s); return n ? +n[0] : 500;
  }
  PT.logic = { rank: rank };
  if (!PT.$("list")) return;
  var $ = PT.$, items = [];
  function draw() {
    var ul = $("list"); ul.textContent = "";
    items.forEach(function (it, i) {
      var t = PT.el("input", { type: "text", "aria-label": "عنوان نشانک", dir: "auto" }); t.value = it.title; t.oninput = function () { it.title = t.value; };
      function btn(text, label, fn) { var b = PT.el("button", { type: "button", "class": "alt mini", "data-nogate": "1", "aria-label": label, title: label, text: text }); b.onclick = fn; return b; }
      function move(d) { var j = i + d; if (j < 0 || j >= items.length) return; items.splice(j, 0, items.splice(i, 1)[0]); draw(); }
      ul.appendChild(PT.el("li", { "class": "chap" }, [PT.el("span", { text: PT.fa(i + 1) }), t, PT.el("span", { "class": "muted", text: PT.fa(it.n) + " صفحه · " + PT.bytes(it.file.size) }),
        btn("▲", "بالاتر", function () { move(-1); }), btn("▼", "پایین‌تر", function () { move(1); }), btn("✕", "حذف", function () { items.splice(i, 1); draw(); })]));
    });
    $("opts").hidden = !items.length; PT.runOff(items.length < 2);
  }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: true, accept: /\.(pdf|jpe?g|png)$|pdf|image\/(jpeg|png)/i, bad: "فقط فایل PDF یا عکس JPG و PNG قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var failed = [];
        for (var i = 0; i < files.length; i++) {
          try {
            var bytes = /\.(jpe?g|png)$/i.test(files[i].name) || /^image\//.test(files[i].type) ? await imagePdf(await PT.pdfLib(), files[i]) : null;
            var d = await FL.loadPdf(bytes || await PT.readBuf(files[i]));
            items.push({ file: files[i], bytes: bytes, title: PT.base(files[i].name), n: d.getPageCount() });
          } catch (e) { failed.push(files[i].name + ": " + PT.err(e)); }
        }
        items.sort(function (a, b) { return rank(a.file.name) - rank(b.file.name) || a.file.name.localeCompare(b.file.name, "fa", { numeric: true }); });
        draw();
        if (failed.length) PT.msg(failed.join(" | "), "err");
      });
    },
  });
  // عکس صفحه‌ی اسکن‌شده (تأییدیه، صورت‌جلسه) روی یک صفحه‌ی A4
  async function imagePdf(L, file) {
    var bmp = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 2480 / Math.max(bmp.width, bmp.height));
    var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    var d = await L.PDFDocument.create(), img = await d.embedJpg(new Uint8Array(await PT.readBuf(await PT.canvasBlob(c, "image/jpeg", 0.9))));
    var wide = c.width > c.height, W = wide ? 841.89 : 595.28, H = wide ? 595.28 : 841.89, s = Math.min(W / c.width, H / c.height);
    PT.free(c);
    var w = img.width * s, h = img.height * s;
    d.addPage([W, H]).drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    return d.save();
  }
  function outline(L, doc, marks) {
    var ctx = doc.context, root = ctx.nextRef(), refs = marks.map(function () { return ctx.nextRef(); });
    marks.forEach(function (m, i) {
      var d = { Title: L.PDFHexString.fromText(m.title), Parent: root, Dest: [doc.getPage(m.page).ref, "Fit"] };
      if (i) d.Prev = refs[i - 1];
      if (i < marks.length - 1) d.Next = refs[i + 1];
      ctx.assign(refs[i], ctx.obj(d));
    });
    ctx.assign(root, ctx.obj({ Type: "Outlines", First: refs[0], Last: refs[refs.length - 1], Count: refs.length }));
    doc.catalog.set(L.PDFName.of("Outlines"), root);
    doc.catalog.set(L.PDFName.of("PageMode"), L.PDFName.of("UseOutlines"));
  }
  $("run").addEventListener("click", function () {
    if (items.length < 2) return PT.msg("دست‌کم دو فایل انتخاب کن.", "err");
    PT.run(async function () {
      var L = await PT.pdfLib(), out = await L.PDFDocument.create(), marks = [], blanks = 0;
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "فایل " + PT.fa(i + 1) + " از " + PT.fa(items.length) + "…");
        var src = await FL.loadPdf(items[i].bytes || await PT.readBuf(items[i].file)), pages = await out.copyPages(src, src.getPageIndices());
        if ($("odd").checked && i && out.getPageCount() % 2) { var prev = out.getPage(out.getPageCount() - 1).getSize(); out.addPage([prev.width, prev.height]); blanks++; }
        marks.push({ title: items[i].title.trim() || "بخش " + PT.fa(i + 1), page: out.getPageCount() });
        pages.forEach(function (p) { out.addPage(p); });
        PT.tick();
      }
      if ($("marks").checked) outline(L, out, marks);
      var bytes = await out.save();
      PT.msg("");
      var box = PT.done([{ blob: PT.pdfBlob(bytes), name: PT.fname($("name").value, "thesis") + ".pdf" }], PT.fa(out.getPageCount()) + " صفحه" + (blanks ? " (با " + PT.fa(blanks) + " صفحه‌ی سفید)" : ""));
      box.appendChild(PT.el("ul", { "class": "report" }, marks.map(function (m) { return PT.el("li", { text: m.title + " — از صفحه‌ی " + PT.fa(m.page + 1) }); })));
    });
  });
  draw();
})();
