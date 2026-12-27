/* نمودار گانت زمان‌بندی پروپوزال؛ محور زمان راست‌به‌چپ. قلم داخل SVG جاسازی می‌شود تا فایل و PNG همه‌جا یکسان باشند. */
(function () {
  "use strict";
  var MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var DEF = [["مطالعه‌ی منابع و پیشینه", 1, 3], ["تدوین و تصویب پروپوزال", 1, 2], ["طراحی ابزار پژوهش", 3, 2], ["گردآوری داده‌ها", 4, 3], ["تحلیل داده‌ها", 6, 2], ["نگارش گزارش نهایی", 7, 3], ["اصلاحات و دفاع", 9, 1]];
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  // tasks: [{name, start: ماه شروع از ۱، len: مدت به ماه}]؛ o: {title, month: ۰..۱۱ یا -1, year, color, font: css}
  function svg(tasks, o) {
    var list = tasks.filter(function (t) { return t.len > 0 && t.start >= 1; });
    var total = Math.min(60, Math.max(1, Math.ceil(list.reduce(function (a, t) { return Math.max(a, t.start - 1 + t.len); }, 0))));
    var W = 1200, L = 30, NAME = 330, top = o.title ? 96 : 40, head = 64, rh = 46, H = top + head + rh * Math.max(1, list.length) + 30;
    var right = W - L - NAME, cw = (right - L) / total, color = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : "#2563eb";
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" font-family="GV,Vazirmatn,Tahoma,sans-serif">' +
      (o.font ? "<style>" + o.font + "</style>" : "") + '<rect width="100%" height="100%" fill="#fff"/>';
    function text(x, y, t, size, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" direction="rtl" dominant-baseline="middle" ' + (extra || 'text-anchor="start" fill="#1f2937"') + ">" + esc(t) + "</text>"; }
    if (o.title) s += text(W / 2, 48, o.title, 26, 'text-anchor="middle" font-weight="700" fill="#0f1b33"');
    s += text(W - L - 8, top + head / 2, "فعالیت", 18, 'text-anchor="start" font-weight="700" fill="#0f1b33"');
    for (var i = 0; i < total; i++) {
      var x = right - (i + 1) * cw, label = "ماه " + PX.fa(i + 1), sub = "";
      if (o.month >= 0) { var m = o.month + i; label = MONTHS[m % 12]; sub = PX.fa(o.year + Math.floor(m / 12)); }
      if (i % 2 === 0) s += '<rect x="' + x + '" y="' + top + '" width="' + cw + '" height="' + (H - top - 30) + '" fill="#f3f6fc"/>';
      var size = Math.max(7, Math.min(16, cw / 4.6));
      s += text(x + cw / 2, top + (sub ? 22 : 32), label, size, 'text-anchor="middle" fill="#334155"') + (sub ? text(x + cw / 2, top + 46, sub, Math.max(7, size - 2), 'text-anchor="middle" fill="#64748b"') : "");
    }
    for (var g = 0; g <= total; g++) s += '<line x1="' + (right - g * cw) + '" y1="' + top + '" x2="' + (right - g * cw) + '" y2="' + (H - 30) + '" stroke="#dbe3f0"/>';
    list.forEach(function (t, k) {
      var y = top + head + k * rh, len = Math.min(t.len, total - (t.start - 1)), name = t.name || "فعالیت بی‌نام";
      s += '<line x1="' + L + '" y1="' + y + '" x2="' + (W - L) + '" y2="' + y + '" stroke="#e3e9f5"/>';
      s += text(W - L - 8, y + rh / 2, name.length > 40 ? name.slice(0, 39) + "…" : name, 17);
      if (len > 0) s += '<rect x="' + (right - (t.start - 1 + len) * cw) + '" y="' + (y + 10) + '" width="' + len * cw + '" height="' + (rh - 20) + '" rx="7" fill="' + color + '"/>';
    });
    return s + "</svg>";
  }
  PX.logic.gantt = { svg: svg };

  if (typeof document === "undefined" || !PX.$("chart")) return;
  var $ = PX.$, rows = TX.load("gantt") || DEF.map(function (d) { return { name: d[0], start: PX.fa(d[1]), len: PX.fa(d[2]) }; }), fontCss = null;
  var COLS = [{ k: "name", label: "فعالیت", type: "text", wide: true }, { k: "start", label: "ماه شروع (۱، ۲، …)", type: "num" }, { k: "len", label: "مدت (ماه)", type: "num" }];
  function tasks() { return rows.map(function (r) { return { name: r.name.trim(), start: TX.num(r.start, 0), len: TX.num(r.len, 0) }; }); }
  function opts(font) { return { title: $("ttl").value.trim(), month: +$("month").value, year: Math.floor(TX.num($("year").value, 1405)), color: $("color").value, font: font }; }
  function go() {
    TX.save("gantt", rows);
    var list = tasks(), over = list.some(function (t) { return t.start - 1 + t.len > 60; });
    $("chart").innerHTML = svg(list, opts(""));
    PX.msg(over ? "نمودار حداکثر ۶۰ ماه را نشان می‌دهد." : "", over ? "err" : "");
  }
  function loadFont() {
    if (fontCss) return Promise.resolve(fontCss);
    return Promise.all(["Regular", "Bold"].map(function (n) {
      return fetch("/fonts/Vazirmatn-" + n + ".woff2").then(function (r) { if (!r.ok) throw new Error("فونت بارگذاری نشد."); return r.blob(); }).then(function (b) {
        return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(b); });
      }).then(function (u) { return "@font-face{font-family:GV;font-weight:" + (n === "Bold" ? 700 : 400) + ";src:url(" + u + ") format('woff2')}"; });
    })).then(function (a) { return (fontCss = a.join("")); });
  }
  function fail(e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }
  $("svg").onclick = function () {
    loadFont().then(function (f) { PR.save("gantt.svg", new Blob([svg(tasks(), opts(f))], { type: "image/svg+xml" })); PX.msg("فایل SVG آماده‌ی دانلود شد ✓", "ok"); }).catch(fail);
  };
  $("png").onclick = function () {
    PX.msg("در حال ساخت PNG…");
    loadFont().then(function (f) {
      return new Promise(function (ok, no) {
        var img = new Image(), u = URL.createObjectURL(new Blob([svg(tasks(), opts(f))], { type: "image/svg+xml" }));
        img.onload = function () {
          // کمی صبر تا قلم جاسازی‌شده داخل تصویر آماده شود
          setTimeout(function () {
            var c = document.createElement("canvas"); c.width = img.naturalWidth * 2; c.height = img.naturalHeight * 2;
            var x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
            c.toBlob(function (b) { b ? ok(b) : no(new Error("ساخت تصویر ناموفق بود.")); }, "image/png");
          }, 150);
        };
        img.onerror = function () { URL.revokeObjectURL(u); no(new Error("ساخت تصویر ناموفق بود.")); };
        img.src = u;
      });
    }).then(function (b) { PR.save("gantt.png", b); PX.msg("فایل PNG آماده‌ی دانلود شد ✓", "ok"); }).catch(fail);
  };
  var ed = PR.grid("items", COLS, rows, go);
  $("add").onclick = function () { ed.add(); };
  $("reset").onclick = function () { if (window.confirm("فعالیت‌ها به حالت پیش‌فرض برگردد؟")) ed.set(DEF.map(function (d) { return { name: d[0], start: PX.fa(d[1]), len: PX.fa(d[2]) }; })); };
  TX.persist("gantt-opt", ["ttl", "month", "year", "color"]);
  PX.watch(["ttl", "month", "year", "color"], go, 80);
  go();
})();
