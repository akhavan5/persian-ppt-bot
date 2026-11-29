/* ادغام PDF: همه‌ی صفحه‌ها با pdf-lib کپی می‌شوند؛ فونت و تصویر درون صفحه‌ها دست‌نخورده می‌ماند. */
(function () {
  var $ = PT.$, items = [];
  function sync() {
    var ul = $("list"); ul.textContent = "";
    var total = 0;
    items.forEach(function (it, i) {
      total += it.pages;
      var b = function (txt, label, fn, off) { var x = PT.el("button", { type: "button", "class": "mini alt", "aria-label": label, text: txt }); x.disabled = !!off; x.onclick = fn; return x; };
      ul.appendChild(PT.el("li", { "class": "fitem" }, [
        PT.el("span", { "class": "num", text: PT.fa(i + 1) }),
        PT.el("span", { "class": "nm", text: it.file.name, title: it.file.name }),
        PT.el("span", { "class": "muted", text: PT.fa(it.pages) + " صفحه · " + PT.bytes(it.file.size) }),
        b("↑", "بالاتر", function () { move(i, -1); }, i === 0),
        b("↓", "پایین‌تر", function () { move(i, 1); }, i === items.length - 1),
        b("✕", "حذف", function () { items.splice(i, 1); sync(); }),
      ]));
    });
    PT.runOff(items.length < 2);
    $("info").textContent = items.length ? PT.fa(items.length) + " فایل، جمعاً " + PT.fa(total) + " صفحه" + (items.length < 2 ? " — حداقل دو فایل لازم است." : "") : "";
  }
  function move(i, d) { var j = i + d; if (j < 0 || j >= items.length) return; var t = items[i]; items[i] = items[j]; items[j] = t; sync(); }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: true, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        for (var i = 0; i < files.length; i++) {
          PT.progress(i, files.length, "در حال خواندن «" + files[i].name + "»…");
          try {
            var doc = await L.PDFDocument.load(await PT.readBuf(files[i]));
            items.push({ file: files[i], doc: doc, pages: doc.getPageCount() });
          } catch (e) { PT.msg("«" + files[i].name + "»: " + PT.err(e), "err"); }
          sync();
        }
        PT.progress(null);
      });
    },
  });
  $("run").addEventListener("click", function () {
    PT.run(async function () {
      var L = await PT.pdfLib(), out = await L.PDFDocument.create();
      for (var i = 0; i < items.length; i++) {
        PT.progress(i, items.length, "ادغام «" + items[i].file.name + "»…");
        var pgs = await out.copyPages(items[i].doc, items[i].doc.getPageIndices());
        pgs.forEach(function (p) { out.addPage(p); });
        PT.tick(); await new Promise(function (r) { setTimeout(r, 0); });
      }
      out.setProducer("pptsaz.ir"); out.setCreator("pptsaz.ir");
      var bytes = await out.save();
      PT.done([{ blob: PT.pdfBlob(bytes), name: PT.fname($("outname").value, "merged") + ".pdf" }], PT.fa(out.getPageCount()) + " صفحه");
    });
  });
  $("clear").addEventListener("click", function () { items = []; sync(); PT.msg(""); $("out").textContent = ""; });
  sync();
})();
