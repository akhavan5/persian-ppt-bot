/* ادغام PDF و عکس: صفحه‌ها با pdf-lib کپی می‌شوند و فونت و تصویرشان دست‌نخورده می‌ماند؛ عکس‌ها صفحه‌ی A4 می‌شوند.
   حالت «دورو»: روها و پشت‌های اسکن‌شده با اسکنر یک‌رو یک‌درمیان چیده می‌شوند. */
(function () {
  var $ = PT.$, items = [];
  function duplex() { return $("mode").value === "duplex"; }
  function sync() {
    var ul = $("list"); ul.textContent = "";
    var total = 0, d = duplex();
    $("dbox").hidden = !d; $("obox").hidden = d;
    items.forEach(function (it, i) {
      total += it.pages;
      var b = function (txt, label, fn, off) { var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": label, text: txt }); x.disabled = !!off; x.onclick = fn; return x; };
      ul.appendChild(PT.el("li", { "class": "fitem" }, [
        PT.el("span", { "class": "num", text: PT.fa(i + 1) }),
        PT.el("span", { "class": "nm", text: (d && i < 2 ? (i ? "پشت‌ها: " : "روها: ") : "") + it.file.name, title: it.file.name }),
        PT.el("span", { "class": "muted", text: PT.fa(it.pages) + " صفحه · " + PT.bytes(it.file.size) }),
        b("↑", "بالاتر", function () { move(i, -1); }, i === 0),
        b("↓", "پایین‌تر", function () { move(i, 1); }, i === items.length - 1),
        b("✕", "حذف", function () { items.splice(i, 1); sync(); }),
      ]));
    });
    var bad = d ? items.length !== 2 : items.length < 2 && !(items.length === 1 && items[0].image);
    PT.runOff(bad);
    $("info").textContent = items.length ? PT.fa(items.length) + " فایل، جمعاً " + PT.fa(total) + " صفحه" + (bad ? (d ? " — دقیقاً دو فایل لازم است: اول روها، بعد پشت‌ها." : " — حداقل دو فایل لازم است.") : "") : "";
  }
  function move(i, d) { var j = i + d; if (j < 0 || j >= items.length) return; var t = items[i]; items[i] = items[j]; items[j] = t; sync(); }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: true, accept: /pdf|image\/|\.(jpe?g|png|webp)$/i, bad: "فقط PDF یا عکس (JPG، PNG، WebP) قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib(), errs = [];
        for (var i = 0; i < files.length; i++) {
          var f = files[i];
          PT.progress(i, files.length, "در حال خواندن «" + f.name + "»…");
          try {
            var image = !/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name), doc;
            if (image) { doc = await L.PDFDocument.create(); await PT.addImagePage(doc, f); }
            else doc = await L.PDFDocument.load(await PT.readBuf(f));
            items.push({ file: f, doc: doc, pages: doc.getPageCount(), image: image });
          } catch (e) { errs.push("«" + f.name + "»: " + PT.err(e)); }
          sync();
        }
        PT.progress(null);
        PT.msg(errs.join(" "), errs.length ? "err" : "");
      });
    },
  });
  $("mode").addEventListener("change", sync);
  $("run").addEventListener("click", function () {
    PT.run(async function () {
      var L = await PT.pdfLib(), out = await L.PDFDocument.create(), note = "";
      if (duplex()) {
        var a = await out.copyPages(items[0].doc, items[0].doc.getPageIndices());
        var b = await out.copyPages(items[1].doc, items[1].doc.getPageIndices());
        if ($("revback").checked) b.reverse();
        for (var k = 0; k < Math.max(a.length, b.length); k++) { if (a[k]) out.addPage(a[k]); if (b[k]) out.addPage(b[k]); }
        if (a.length !== b.length) note = "⚠ تعداد روها (" + PT.fa(a.length) + ") و پشت‌ها (" + PT.fa(b.length) + ") برابر نیست؛ ترتیب فایل خروجی را بررسی کن.";
      } else {
        var odd = $("oddstart").checked, blanks = 0;
        for (var i = 0; i < items.length; i++) {
          PT.progress(i, items.length, "ادغام «" + items[i].file.name + "»…");
          var pgs = await out.copyPages(items[i].doc, items[i].doc.getPageIndices());
          if (odd && i && out.getPageCount() % 2) { var s = out.getPages()[out.getPageCount() - 1].getSize(); out.addPage([s.width, s.height]); blanks++; }
          pgs.forEach(function (p) { out.addPage(p); });
          PT.tick(); await new Promise(function (r) { setTimeout(r, 0); });
        }
        if (blanks) note = PT.fa(blanks) + " صفحه‌ی سفید افزوده شد تا هر فایل از روی برگه‌ی تازه شروع شود.";
      }
      out.setProducer("pptsaz.ir"); out.setCreator("pptsaz.ir");
      var bytes = await out.save();
      var box = PT.done([{ blob: PT.pdfBlob(bytes), name: PT.fname($("outname").value, "merged") + ".pdf" }], PT.fa(out.getPageCount()) + " صفحه · " + PT.bytes(bytes.length));
      if (note) box.appendChild(PT.el("p", { "class": "muted", text: note }));
      if (bytes.length > 2 * 1048576) box.appendChild(PT.el("p", { "class": "muted" }, ["اگر سامانه سقف حجم دارد: ", PT.el("a", { href: "/tools/pdf/compress-scanned-pdf", text: "کم‌حجم کردن تا حجم دلخواه" }), " (برای اسکن) یا ", PT.el("a", { href: "/tools/pdf/split-pdf", text: "جدا کردن بر اساس حجم" }), "."]));
    });
  });
  $("clear").addEventListener("click", function () { items = []; sync(); PT.msg(""); $("out").textContent = ""; });
  sync();
})();
