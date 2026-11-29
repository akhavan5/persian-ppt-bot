/* چرخاندن، مرتب‌سازی و حذف صفحه‌های PDF با پیش‌نمایش؛ ساخت فایل با pdf-lib، پیش‌نمایش با PDF.js (تنبل: فقط صفحه‌های نزدیک دید). */
(function () {
  var $ = PT.$, src = null, js = null, items = [], io = null, BW = 140, BH = 180;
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
          PT.el("div", { "class": "plab", text: "صفحه " + PT.fa(it.i + 1) }),
          PT.el("div", { "class": "pctl" }, [
            mk("↺", "چرخش به چپ", function () { it.rot = (it.rot + 270) % 360; applyRot(it); }),
            mk("↻", "چرخش به راست", function () { it.rot = (it.rot + 90) % 360; applyRot(it); }),
            it.delBtn,
            mk("→", "یک جا جلوتر", function () { mv(it, -1); }),
            mk("←", "یک جا عقب‌تر", function () { mv(it, 1); }),
          ]),
        ]);
        it.el._it = it; if (io) io.observe(it.el);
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
  function thumb(it) {
    if (it.started) return; it.started = true;
    PT.renderPage(js, it.i + 1, { width: BW * 2 }).then(function (r) {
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
        $("grid").textContent = ""; items = []; src = null; js = null; $("opts").hidden = true;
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
        for (var i = 0; i < src.n; i++) items.push({ i: i, rot: 0, del: false });
        render(); $("opts").hidden = false;
        if (!io) items.forEach(thumb);
      });
    },
  });
  $("rl").addEventListener("click", function () { all(function (it) { it.rot = (it.rot + 270) % 360; }); });
  $("rr").addEventListener("click", function () { all(function (it) { it.rot = (it.rot + 90) % 360; }); });
  $("rev").addEventListener("click", function () { items.reverse(); render(); });
  $("reset").addEventListener("click", function () { items.sort(function (a, b) { return a.i - b.i; }); all(function (it) { it.rot = 0; it.del = false; }); });
  $("run").addEventListener("click", function () {
    if (!src) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var L = await PT.pdfLib(), d = await L.PDFDocument.create(), list = items.filter(function (it) { return !it.del; });
      if (!list.length) throw new Error("همه‌ی صفحه‌ها حذف شده‌اند.");
      var pg = await d.copyPages(src.doc, list.map(function (it) { return it.i; }));
      pg.forEach(function (p, k) {
        var a = (((p.getRotation().angle + list[k].rot) % 360) + 360) % 360;
        p.setRotation(L.degrees(a)); d.addPage(p);
      });
      d.setProducer("pptsaz.ir");
      PT.done([{ blob: PT.pdfBlob(await d.save()), name: PT.fname(PT.base(src.file.name), "file") + "-edited.pdf" }], PT.fa(list.length) + " صفحه");
    });
  });
})();
