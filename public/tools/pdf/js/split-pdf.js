/* جدا کردن صفحه‌های PDF: هر صفحه، هر N صفحه یا بازه‌های دلخواه؛ چند فایل خروجی در یک ZIP می‌آید. */
(function () {
  var $ = PT.$, cur = null;
  function mode() { var m = $("mode").value; $("nbox").hidden = m !== "every"; $("rbox").hidden = m !== "ranges"; $("sbox").hidden = m !== "size"; }
  $("mode").addEventListener("change", mode); mode();
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        var L = await PT.pdfLib();
        try {
          var doc = await L.PDFDocument.load(await PT.readBuf(files[0]));
          cur = { file: files[0], doc: doc, n: doc.getPageCount() };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  // هر تکه تا جایی صفحه می‌گیرد که حجم واقعی‌اش از سقف نگذرد (جست‌وجوی دودویی روی آخرین صفحه)
  var big = [];
  async function sizeOf(a, b) {
    var L = await PT.pdfLib(), d = await L.PDFDocument.create(), idx = [];
    for (var j = a; j < b; j++) idx.push(j);
    (await d.copyPages(cur.doc, idx)).forEach(function (p) { d.addPage(p); });
    return (await d.save()).length;
  }
  async function bySize(max) {
    if (!(max >= 50 * 1024)) throw new Error("سقف حجم هر فایل را بنویس (دست‌کم ۰٫۰۵ مگابایت).");
    var n = cur.n, parts = [], a = 0; big = [];
    while (a < n) {
      PT.progress(a, n, "اندازه‌گیری از صفحه‌ی " + PT.fa(a + 1) + "…"); PT.tick();
      var lo = a + 1, hi = n, step = 1;
      if ((await sizeOf(a, lo)) > max) big.push(a + 1);
      else {
        while (lo < n) { var t = Math.min(n, lo + step); if ((await sizeOf(a, t)) <= max) { lo = t; step *= 2; } else { hi = t - 1; break; } }
        while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); if ((await sizeOf(a, mid)) <= max) lo = mid; else hi = mid - 1; }
      }
      var part = []; for (var j = a; j < lo; j++) part.push(j);
      parts.push(part); a = lo;
      await new Promise(function (r2) { setTimeout(r2, 0); });
    }
    return parts;
  }
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var n = cur.n, parts = [], m = $("mode").value, i;
      if (m === "each") { for (i = 0; i < n; i++) parts.push([i]); }
      else if (m === "every") {
        var k = parseInt(PT.en($("n").value), 10);
        if (!(k >= 1)) throw new Error("تعداد صفحه در هر فایل باید عدد ۱ یا بیشتر باشد.");
        for (i = 0; i < n; i += k) { var a = []; for (var j = i; j < Math.min(n, i + k); j++) a.push(j); parts.push(a); }
      } else if (m === "size") {
        parts = await bySize(PT.num("max", 0) * 1048576);
      } else {
        var r = PT.ranges($("ranges").value, n); if (r.err) throw new Error(r.err);
        parts = r.list.map(function (x) { var a = []; for (var j = x[0] - 1; j < x[1]; j++) a.push(j); return a; });
      }
      if (parts.length > 1000) throw new Error("بیش از ۱۰۰۰ فایل خروجی ممکن نیست؛ بازه‌ها را درشت‌تر کن.");
      var L = await PT.pdfLib(), base = PT.fname(PT.base(cur.file.name), "file"), outs = [];
      for (i = 0; i < parts.length; i++) {
        PT.progress(i, parts.length, "ساخت فایل " + PT.fa(i + 1) + " از " + PT.fa(parts.length) + "…");
        var d = await L.PDFDocument.create(), pg = await d.copyPages(cur.doc, parts[i]);
        pg.forEach(function (p) { d.addPage(p); });
        d.setProducer("pptsaz.ir");
        outs.push({ blob: PT.pdfBlob(await d.save()), name: base + (parts.length > 1 ? "-" + PT.pad(i + 1, parts.length) : "-part") + ".pdf" });
        PT.tick(); await new Promise(function (r2) { setTimeout(r2, 0); });
      }
      var warn = m === "size" && big.length ? "⚠ صفحه‌ی " + PT.fa(big.join("، ")) + " به‌تنهایی از سقف حجم بزرگ‌تر است؛ آن را با «کم‌حجم کردن PDF» سبک کن." : "";
      if (outs.length === 1) { var bx = PT.done(outs, PT.fa(parts[0].length) + " صفحه" + (m === "size" ? "؛ کل فایل زیر سقف است" : "")); if (warn) bx.appendChild(PT.el("p", { "class": "msg err", text: warn })); return; }
      var Z = await PT.zip(), z = new Z();
      outs.forEach(function (o) { z.file(o.name, o.blob); });
      var zb = await z.generateAsync({ type: "blob", compression: "STORE" });
      var list = [{ blob: zb, name: base + "-split.zip" }];
      if (outs.length <= 12) list = list.concat(outs);
      var box = PT.done(list, PT.fa(outs.length) + " فایل" + (outs.length > 12 ? " داخل ZIP" : ""));
      box.appendChild(PT.el("p", { "class": "muted", text: outs.map(function (o, k) { return "فایل " + PT.fa(k + 1) + ": صفحه‌ی " + PT.fa(parts[k][0] + 1) + " تا " + PT.fa(parts[k][parts[k].length - 1] + 1) + " (" + PT.bytes(o.blob.size) + ")"; }).slice(0, 30).join(" · ") }));
      if (warn) box.appendChild(PT.el("p", { "class": "msg err", text: warn }));
    });
  });
})();
