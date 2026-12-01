/* استخراج عکس‌ها از PPTX و DOCX: عکس‌های اصلی با همان کیفیت و فرمت از پوشه‌ی media برداشته می‌شوند (نه اسکرین‌شات).
   در PPTX نام فایل بر اساس شماره‌ی اسلاید است. */
(function () {
  var $ = PT.$, found = [], urls = [], base = "images";
  var MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml", tif: "image/tiff", tiff: "image/tiff", emf: "image/emf", wmf: "image/wmf" };
  var SHOW = /^(png|jpe?g|gif|webp|bmp|svg)$/;
  var L = OT.files({ list: "list", info: "info", multiple: false, icon: "📄", accept: /\.(pptx|docx)$/i, bad: "فقط فایل PPTX یا DOCX قابل‌قبول است (فایل‌های قدیمی PPT و DOC را با Save As به فرمت جدید تبدیل کن).", onChange: function (it) { it.length ? scan(it[0]) : clear(); } });
  function clear() { urls.forEach(URL.revokeObjectURL.bind(URL)); urls = []; found = []; $("grid").textContent = ""; $("opts").hidden = true; $("cnt").textContent = ""; }
  var ext = function (n) { return (/\.([a-z0-9]+)$/i.exec(n) || [, ""])[1].toLowerCase(); };
  function scan(f) {
    base = PT.base(f.name);
    PT.run(async function () {
      clear(); PT.msg("در حال خواندن فایل…"); var zip = await OT.open(f), isP = !!zip.file("ppt/presentation.xml"), isD = !!zip.file("word/document.xml");
      if (!isP && !isD) throw new Error("این فایل نه PPTX است و نه DOCX.");
      var pre = isP ? "ppt" : "word", media = Object.keys(zip.files).filter(function (n) { return new RegExp("^" + pre + "/media/[^/]+$", "i").test(n); }), owner = {}, order = [], tmpl = {}, names = {}, cnt = {};
      if (isP) {
        var slides = await OT.slides(zip);
        for (var i = 0; i < slides.length; i++) (await OT.rels(zip, slides[i].path)).forEach(function (r) { if (r.target && /^ppt\/media\//i.test(r.target) && zip.file(r.target)) { (owner[r.target] = owner[r.target] || []).push(i + 1); if (names[r.target] == null) { cnt[i + 1] = (cnt[i + 1] || 0) + 1; names[r.target] = "slide-" + PT.pad(i + 1, slides.length) + "-image-" + cnt[i + 1]; } } });
        media.forEach(function (m) { if (!owner[m]) tmpl[m] = 1; });
      } else {
        var rels = await OT.rels(zip, "word/document.xml"), map = {}; rels.forEach(function (r) { if (r.target) map[r.id] = r.target; });
        var xml = (await OT.text(zip, "word/document.xml")) || "", re = /r:(?:embed|link|id)="([^"]+)"/g, m, k = 0;
        while ((m = re.exec(xml))) { var t = map[m[1]]; if (t && /^word\/media\//i.test(t) && names[t] == null && zip.file(t)) names[t] = "image-" + PT.pad(++k, media.length); }
        media.forEach(function (x) { if (names[x] == null) { names[x] = "extra-" + (++k); tmpl[x] = 1; } });
      }
      var n = 0; media.sort();
      for (var j = 0; j < media.length; j++) {
        PT.progress(j, media.length); PT.tick();
        var p = media[j], e = ext(p), blob = new Blob([await zip.file(p).async("uint8array")], { type: MIME[e] || "application/octet-stream" }), it = { path: p, ext: e, blob: blob, tmpl: !!tmpl[p], slides: owner[p] || [], name: (names[p] || ("template-" + (++n))) + "." + e };
        if (SHOW.test(e)) it.url = URL.createObjectURL(blob), urls.push(it.url);
        found.push(it); await OT.sleep();
      }
      $("opts").hidden = false; draw(); PT.msg("");
      if (!found.length) PT.msg("هیچ عکسی در این فایل پیدا نشد.");
    });
  }
  function view() {
    var min = (IT.num("min", 0, 0, 100000)) * 1024, tm = $("tmpl").checked;
    return found.filter(function (x) { return x.blob.size >= min && (tm || !x.tmpl); });
  }
  function draw() {
    var list = view(), g = $("grid"); g.textContent = "";
    list.forEach(function (x) {
      var box = PT.el("span", { "class": "box" }, [x.url ? PT.el("img", { src: x.url, alt: x.name, loading: "lazy" }) : PT.el("span", { text: "🖼️", title: "پیش‌نمایش این فرمت ممکن نیست" })]);
      var b = PT.el("button", { type: "button", "class": "ith", title: "دانلود " + x.name }, [box, PT.el("b", { text: x.name }), document.createTextNode(PT.bytes(x.blob.size) + (x.slides.length > 1 ? " · اسلاید " + x.slides.map(PT.fa).join("، ") : x.slides.length ? "" : " · قالب"))]);
      b.addEventListener("click", function () { IT.save(x.blob, x.name); }); g.appendChild(b);
    });
    $("cnt").textContent = found.length ? PT.fa(list.length) + " عکس از " + PT.fa(found.length) + " عکس فایل نمایش داده می‌شود." : "";
    PT.runOff(!list.length);
  }
  ["min", "tmpl"].forEach(function (id) { $(id).addEventListener("input", draw); $(id).addEventListener("change", draw); });
  $("run").addEventListener("click", function () {
    var list = view(); if (!list.length) return;
    PT.run(async function () {
      var Z = await PT.zip(), z = new Z(), used = {};
      list.forEach(function (x) { z.file(IT.uniq(x.name, used), x.blob, { compression: "STORE" }); });
      var b = await z.generateAsync({ type: "blob", compression: "STORE" }); PT.done([{ blob: b, name: base + "-images.zip" }], PT.fa(list.length) + " عکس");
    });
  });
})();
