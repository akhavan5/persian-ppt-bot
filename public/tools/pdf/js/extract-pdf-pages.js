/* استخراج یا حذف صفحه‌های PDF: صفحه‌های انتخابی، فقط فردها/زوج‌ها یا حذف بازه؛ ترتیب نوشته‌شده حفظ می‌شود. */
(function () {
  var $ = PT.$, cur = null;
  var js = null, cells = [], io = null;
  function mode() { var h = /odd|even/.test($("mode").value); $("rbox").hidden = h; $("grid").hidden = h; paint(); }
  function chosen() { var v = $("ranges").value.trim(); if (!v || !cur) return []; var r = PT.ranges(v, cur.n); return r.err ? [] : r.pages; }
  function paint() {
    var on = {}; chosen().forEach(function (p) { on[p] = 1; });
    var del = $("mode").value === "delete";
    cells.forEach(function (c, i) {
      c.style.outline = on[i] ? "3px solid " + (del ? "#d33" : "#2563eb") : ""; c.setAttribute("aria-pressed", on[i] ? "true" : "false");
      c.lastChild.textContent = (on[i] ? (del ? "✕ " : "✓ ") : "") + "صفحه " + PT.fa(i + 1);
    });
  }
  // شماره‌های انتخاب‌شده به بازه‌ی کوتاه: 1-3, 5
  function compact(list) {
    var out = [], i = 0;
    while (i < list.length) { var j = i; while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++; out.push(j > i ? (list[i] + 1) + "-" + (list[j] + 1) : String(list[i] + 1)); i = j + 1; }
    return out.join(", ");
  }
  function toggle(i) {
    var l = chosen(), k = l.indexOf(i);
    if (k >= 0) l = l.filter(function (p) { return p !== i; }); else { l.push(i); l.sort(function (a, b) { return a - b; }); }
    $("ranges").value = compact(l); paint();
  }
  function thumb(c) {
    var i = +c.dataset.i, doc = js;
    PT.renderPage(doc, i + 1, { width: 240 }).then(function (r) {
      if (doc !== js) return;
      r.canvas.style.cssText = "max-width:100%;max-height:170px;display:block"; c.firstChild.textContent = ""; c.firstChild.appendChild(r.canvas);
    }).catch(function () {});
  }
  async function grid(file) {
    var g = $("grid"); g.textContent = ""; cells = [];
    if (io) io.disconnect();
    if (js) { try { js.destroy(); } catch (e) {} }
    js = await PT.openJs(await PT.readBuf(file));
    io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target); } }); }, { rootMargin: "300px" }) : null;
    for (var i = 0; i < Math.min(cur.n, 400); i++) {
      (function (i) {
        var c = PT.el("button", { type: "button", "class": "pcell alt", "data-i": i, "data-nogate": "1", style: "font:inherit;color:inherit;cursor:pointer" }, [PT.el("div", { "class": "pbox" }), PT.el("div", { "class": "plab", text: "صفحه " + PT.fa(i + 1) })]);
        c.onclick = function () { toggle(i); };
        g.appendChild(c); cells.push(c); if (io) io.observe(c); else if (i < 40) thumb(c);
      })(i);
    }
    paint();
  }
  $("mode").addEventListener("change", mode); $("ranges").addEventListener("input", paint); mode();
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        try {
          var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
          cur = { file: files[0], doc: doc, n: doc.getPageCount() };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false); $("ranges").value = "";
          await grid(files[0]);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var n = cur.n, m = $("mode").value, keep = [], i;
      if (m === "odd") { for (i = 0; i < n; i += 2) keep.push(i); }
      else if (m === "even") { for (i = 1; i < n; i += 2) keep.push(i); }
      else {
        var r = PT.ranges($("ranges").value, n); if (r.err) throw new Error(r.err);
        if (m === "extract") keep = r.pages;
        else { var gone = {}; r.pages.forEach(function (p) { gone[p] = 1; }); for (i = 0; i < n; i++) if (!gone[i]) keep.push(i); }
      }
      if (!keep.length) throw new Error("با این انتخاب هیچ صفحه‌ای نمی‌ماند.");
      var L = await PT.pdfLib(), d = await L.PDFDocument.create();
      PT.progress(30, 100, "در حال ساخت فایل…");
      var pg = await d.copyPages(cur.doc, keep);
      pg.forEach(function (p) { d.addPage(p); });
      d.setProducer("pptsaz.ir");
      var suffix = m === "delete" ? "-edited" : "-extract";
      PT.done([{ blob: PT.pdfBlob(await d.save()), name: PT.fname(PT.base(cur.file.name), "file") + suffix + ".pdf" }], PT.fa(keep.length) + " صفحه از " + PT.fa(n));
    });
  });
})();
