/* چرخاندن، مرتب‌سازی و حذف صفحه‌های PDF با پیش‌نمایش؛ ساخت فایل با pdf-lib، پیش‌نمایش با PDF.js (تنبل: فقط صفحه‌های نزدیک دید). */
(function () {
  var $ = PT.$, src = null, js = null, items = [], io = null, BW = 140, BH = 180, extra = [];
  function applyRot(it) {
    var c = it.canvas; if (!c) return;
    var dw = parseFloat(c.style.width), dh = parseFloat(c.style.height), r = it.rot % 180;
    var k = r ? Math.min(1, BW / dh, BH / dw) : 1;
    c.style.transform = "rotate(" + it.rot + "deg) scale(" + k + ")";
  }
  function render() {
    var g = $("grid"), kept = 0;
    items.forEach(function (it, i) {
      if (!it.el) {
        it.box = PT.el("div", { "class": "pbox" });
        var mk = function (t, l, fn) { var b = PT.el("button", { type: "button", "class": "mini alt", "aria-label": l, title: l, text: t }); b.onclick = fn; return b; };
        it.delBtn = mk("✕", "حذف صفحه", function () { it.del = !it.del; render(); });
        it.el = PT.el("div", { "class": "pcell" }, [
          it.box,
          PT.el("div", { "class": "plab", text: it.s ? "افزوده " + PT.fa(it.s) + " · ص " + PT.fa(it.i + 1) : "صفحه " + PT.fa(it.i + 1) }),
          PT.el("div", { "class": "pctl" }, [
            mk("↺", "چرخش به چپ", function () { it.rot = (it.rot + 270) % 360; applyRot(it); }),
            mk("↻", "چرخش به راست", function () { it.rot = (it.rot + 90) % 360; applyRot(it); }),
            it.delBtn,
            mk("→", "یک جا جلوتر", function () { mv(it, -1); }),
            mk("←", "یک جا عقب‌تر", function () { mv(it, 1); }),
          ]),
        ]);
        it.el._it = it; if (io) io.observe(it.el);
        it.el.draggable = true;
        it.el.ondragstart = function (e) { drag = it; e.dataTransfer.setData("text/plain", "p"); e.dataTransfer.effectAllowed = "move"; };
        it.el.ondragover = function (e) { if (drag) { e.preventDefault(); e.stopPropagation(); } };
        it.el.ondrop = function (e) { if (!drag || drag === it) return; e.preventDefault(); e.stopPropagation(); var a = items.indexOf(drag), b = items.indexOf(it); items.splice(a, 1); items.splice(b, 0, drag); drag = null; render(); };
      }
      it.el.classList.toggle("del", it.del);
      it.delBtn.textContent = it.del ? "↩" : "✕"; it.delBtn.setAttribute("aria-label", it.del ? "بازگردانی صفحه" : "حذف صفحه");
      if (!it.del) kept++;
      g.appendChild(it.el); // جابه‌جایی همان گره؛ بوم‌های ساخته‌شده دوباره رندر نمی‌شوند
    });
    $("info").textContent = PT.fa(kept) + " صفحه از " + PT.fa(items.length) + " در فایل نهایی می‌ماند.";
    PT.runOff(kept === 0);
  }
  function mv(it, d) { var i = items.indexOf(it), j = i + d; if (j < 0 || j >= items.length) return; items[i] = items[j]; items[j] = it; render(); it.el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  var drag = null;
  function thumb(it) {
    if (it.started) return; it.started = true;
    PT.renderPage(it.s ? extra[it.s - 1].js : js, it.i + 1, { width: BW * 2 }).then(function (r) {
      var f = Math.min(BW / r.canvas.width, BH / r.canvas.height);
      r.canvas.style.width = Math.round(r.canvas.width * f) + "px"; r.canvas.style.height = Math.round(r.canvas.height * f) + "px";
      it.canvas = r.canvas; it.box.appendChild(r.canvas); applyRot(it);
    }).catch(function () { it.box.textContent = "؟"; });
  }
  function all(fn) { items.forEach(fn); render(); items.forEach(applyRot); }
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        if (js) { try { js.destroy(); } catch (e) {} }
        $("grid").textContent = ""; extra.forEach(function (x) { try { x.js.destroy(); } catch (e) {} }); extra = []; items = []; src = null; js = null; $("opts").hidden = true;
        var L = await PT.pdfLib(), buf = await PT.readBuf(files[0]);
        try {
          var doc = await L.PDFDocument.load(buf);
          js = await PT.openJs(buf);
          src = { file: files[0], doc: doc, n: doc.getPageCount() };
        } catch (e) { PT.msg(PT.err(e), "err"); return; }
        $("fname").textContent = files[0].name + " — " + PT.fa(src.n) + " صفحه · " + PT.bytes(files[0].size);
        if ("IntersectionObserver" in window) {
          io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target._it); } }); }, { rootMargin: "300px" });
        } else io = null;
        for (var i = 0; i < src.n; i++) items.push({ s: 0, i: i, rot: 0, del: false });
        render(); $("opts").hidden = false;
        if (!io) items.forEach(thumb);
      });
    },
  });
  $("addfile").addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = "";
    if (!f || !src) return;
    PT.run(async function () {
      var L = await PT.pdfLib(), doc, bytes;
      if (/\.pdf$/i.test(f.name) || /pdf$/i.test(f.type)) { bytes = await PT.readBuf(f); doc = await L.PDFDocument.load(bytes); }
      else { doc = await L.PDFDocument.create(); await PT.addImagePage(doc, f); var u = await doc.save(); bytes = u.slice().buffer; doc = await L.PDFDocument.load(bytes); }
      extra.push({ doc: doc, js: await PT.openJs(bytes) });
      for (var i = 0; i < doc.getPageCount(); i++) items.push({ s: extra.length, i: i, rot: 0, del: false });
      render(); if (!io) items.forEach(thumb);
      PT.msg(PT.fa(doc.getPageCount()) + " صفحه به انتها افزوده شد؛ با → و ← یا کشیدن، سر جایش ببر.", "ok");
    });
  });
  $("rl").addEventListener("click", function () { all(function (it) { it.rot = (it.rot + 270) % 360; }); });
  $("rr").addEventListener("click", function () { all(function (it) { it.rot = (it.rot + 90) % 360; }); });
  $("rev").addEventListener("click", function () { items.reverse(); render(); });
  $("reset").addEventListener("click", function () { items.sort(function (a, b) { return a.s - b.s || a.i - b.i; }); all(function (it) { it.rot = 0; it.del = false; }); });
  $("run").addEventListener("click", function () {
    if (!src) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var L = await PT.pdfLib(), d = await L.PDFDocument.create(), list = items.filter(function (it) { return !it.del; });
      if (!list.length) throw new Error("همه‌ی صفحه‌ها حذف شده‌اند.");
      // صفحه‌های هر فایل یک‌جا کپی می‌شوند تا فونت‌های مشترک تکرار نشوند
      var docs = [src.doc].concat(extra.map(function (x) { return x.doc; })), copied = [];
      for (var k = 0; k < docs.length; k++) {
        var idx = list.filter(function (it) { return it.s === k; }).map(function (it) { return it.i; });
        copied.push(idx.length ? await d.copyPages(docs[k], idx) : []);
      }
      list.forEach(function (it) {
        var p = copied[it.s].shift();
        p.setRotation(L.degrees((((p.getRotation().angle + it.rot) % 360) + 360) % 360)); d.addPage(p);
      });
      d.setProducer("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await d.save()), name: PT.fname(PT.base(src.file.name), "file") + "-edited.pdf" }], PT.fa(list.length) + " صفحه");
    });
  });
})();
