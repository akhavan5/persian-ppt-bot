/* هسته‌ی ابزارهای آمار: خواندن داده، توزیع‌ها (p-value)، نمایش جدول و خروجی CSV / Word.
   روی PX (persian-core) و TX (thesis-core) و PR (proposal-core) سوار است. */
(function () {
  "use strict";
  var S = (window.ST = {});

  /* ---------- خواندن داده ---------- */
  S.clean = function (s) { return PX.en(String(s)).replace(/٫/g, ".").replace(/٬/g, "").replace(/−/g, "-").trim(); };
  S.num = function (s) { s = S.clean(s); return /^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(s) ? Number(s) : null; };
  S.cells = function (line) {
    if (line.indexOf("\t") >= 0) return line.split("\t").map(function (c) { return c.trim(); });
    if (/[,;،؛]/.test(line)) return line.split(/[,;،؛]/).map(function (c) { return c.trim(); });
    return line.trim().split(/\s+/);
  };
  S.rows = function (text) { return PX.lines(String(text)).filter(function (l) { return l.trim(); }).map(S.cells); };
  // ستون‌های عددی؛ سطر اولِ غیرعددی نام متغیرهاست
  S.matrix = function (text, prefix) {
    var rows = S.rows(text), names = null, bad = 0;
    if (rows.length && rows[0].some(function (c) { return c !== "" && S.num(c) === null; })) names = rows.shift();
    var k = rows.reduce(function (m, r) { return Math.max(m, r.length); }, names ? names.length : 0);
    var data = rows.map(function (r) {
      var out = [];
      for (var j = 0; j < k; j++) { var v = r[j] == null || r[j] === "" ? null : S.num(r[j]); if (v === null && r[j]) bad++; out.push(v); }
      return out;
    });
    var full = [];
    for (var j = 0; j < k; j++) full.push((names && names[j]) || (prefix || "متغیر ") + PX.fa(j + 1));
    return { names: full, rows: data, k: k, bad: bad };
  };
  S.complete = function (m) { return m.rows.filter(function (r) { return r.every(function (v) { return v !== null; }); }); };
  S.numbers = function (text) {
    var out = [], bad = 0;
    String(text).split(/[\s,;،؛]+/).forEach(function (t) { if (!t) return; var v = S.num(t); if (v === null) bad++; else out.push(v); });
    return { values: out, bad: bad };
  };

  /* ---------- آمار پایه ---------- */
  S.sum = function (a) { return a.reduce(function (s, x) { return s + x; }, 0); };
  S.mean = function (a) { return S.sum(a) / a.length; };
  S.variance = function (a) { var m = S.mean(a); return a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1); };
  S.sd = function (a) { return Math.sqrt(S.variance(a)); };

  /* ---------- توزیع‌ها ---------- */
  function lgamma(x) {
    var g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1; var a = 0.99999999999980993, t = x + 7.5;
    for (var i = 0; i < 8; i++) a += g[i] / (x + i + 1);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function betacf(a, b, x) {
    var c = 1, d = 1 - (a + b) * x / (a + 1), h;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; h = d;
    for (var m = 1; m <= 500; m++) {
      var del;
      [m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)), -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1))].forEach(function (aa) {
        d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d;
        c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; del = d * c; h *= del;
      });
      if (Math.abs(del - 1) < 1e-14) break;
    }
    return h;
  }
  S.ibeta = function (a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var f = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? f * betacf(a, b, x) / a : 1 - f * betacf(b, a, 1 - x) / b;
  };
  // p دوطرفه‌ی آماره‌ی t
  S.tP = function (t, df) { return isFinite(t) ? S.ibeta(df / 2, 0.5, df / (df + t * t)) : 0; };
  S.tCrit = function (df, alpha) {
    var lo = 0, hi = 1000;
    for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2; if (S.tP(m, df) > alpha) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  // احتمال دنباله‌ی بالای کای‌دو
  S.chiP = function (x, df) {
    if (x <= 0) return 1;
    var a = df / 2, z = x / 2, pre = Math.exp(-z + a * Math.log(z) - lgamma(a)), i;
    if (z < a + 1) {
      var term = 1 / a, sum = term;
      for (i = 1; i < 2000; i++) { term *= z / (a + i); sum += term; if (term < sum * 1e-15) break; }
      return 1 - sum * pre;
    }
    var b = z + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (i = 1; i < 2000; i++) {
      var an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; var del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-14) break;
    }
    return h * pre;
  };

  /* ---------- توزیع نرمال، F و آزمون شاپیرو–ویلک ---------- */
  S.normUpper = function (z) { var half = S.chiP(z * z, 1) / 2; return z >= 0 ? half : 1 - half; };
  S.fP = function (F, d1, d2) { return isFinite(F) ? S.ibeta(d2 / 2, d1 / 2, d2 / (d2 + d1 * F)) : 0; };
  // معکوس تابع توزیع نرمال (الگوریتم Acklam)
  S.normInv = function (p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var q, r;
    if (p < 0.02425 || p > 0.97575) {
      q = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)));
      r = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
      return p < 0.5 ? r : -r;
    }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  function poly(c, x) { return c.reduce(function (s, k, i) { return s + k * Math.pow(x, i); }, 0); }
  // Royston (AS R94)؛ برای ۳ تا ۵۰۰۰ داده
  S.shapiro = function (values) {
    var x = values.slice().sort(function (a, b) { return a - b; }), n = x.length;
    if (n < 3 || n > 5000 || x[0] === x[n - 1]) return null;
    var m = [], mm = 0, a = [], i;
    for (i = 0; i < n; i++) { m.push(S.normInv((i + 1 - 0.375) / (n + 0.25))); mm += m[i] * m[i]; }
    var u = 1 / Math.sqrt(n);
    if (n === 3) a = [-Math.SQRT1_2, 0, Math.SQRT1_2];
    else {
      var an = poly([m[n - 1] / Math.sqrt(mm), 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], u), an1 = poly([m[n - 2] / Math.sqrt(mm), 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], u);
      var skip = n > 5 ? 2 : 1;
      var phi = n > 5 ? (mm - 2 * m[n - 1] * m[n - 1] - 2 * m[n - 2] * m[n - 2]) / (1 - 2 * an * an - 2 * an1 * an1) : (mm - 2 * m[n - 1] * m[n - 1]) / (1 - 2 * an * an);
      for (i = 0; i < n; i++) a.push(m[i] / Math.sqrt(phi));
      a[n - 1] = an; a[0] = -an;
      if (skip === 2) { a[n - 2] = an1; a[1] = -an1; }
    }
    var mean = S.mean(x), num = 0, den = 0;
    for (i = 0; i < n; i++) { num += a[i] * x[i]; den += (x[i] - mean) * (x[i] - mean); }
    var W = Math.min(1, num * num / den), p, z, L = Math.log(n);
    if (n === 3) p = Math.max(0, 6 / Math.PI * (Math.asin(Math.sqrt(W)) - Math.asin(Math.sqrt(0.75))));
    else {
      if (n <= 11) z = (-Math.log(poly([-2.273, 0.459], n) - Math.log(1 - W)) - poly([0.544, -0.39978, 0.025054, -0.0006714], n)) / Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
      else z = (Math.log(1 - W) - poly([-1.5861, -0.31082, -0.083751, 0.0038915], L)) / Math.exp(poly([-0.4803, -0.082676, 0.0030302], L));
      p = isFinite(z) ? S.normUpper(z) : 0;
    }
    return { W: W, p: p, n: n };
  };

  /* ---------- باز کردن فایل Excel و CSV ---------- */
  S.csvRows = function (text) {
    text = String(text).replace(/^\uFEFF/, "");
    var first = text.split(/\r?\n/)[0], d = first.indexOf("\t") >= 0 ? "\t" : first.split(";").length > first.split(",").length ? ";" : ",";
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === d) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };
  // فقط برگه‌ی اول؛ تاریخ‌ها به‌صورت عدد داخلی Excel می‌آیند
  S.xlsxRows = async function (buf) {
    var Z = await PT.zip(), zip = await Z.loadAsync(buf);
    var xml = async function (n) { var f = zip.file(n); return f ? new DOMParser().parseFromString(await f.async("string"), "application/xml") : null; };
    var tags = function (e, n) { return Array.prototype.slice.call(e.getElementsByTagNameNS("*", n)); };
    var path = "", wb = await xml("xl/workbook.xml"), rels = await xml("xl/_rels/workbook.xml.rels");
    if (wb && rels && tags(wb, "sheet")[0]) {
      var rid = tags(wb, "sheet")[0].getAttribute("r:id");
      tags(rels, "Relationship").forEach(function (r) { if (r.getAttribute("Id") === rid) path = r.getAttribute("Target").replace(/^\/?(xl\/)?/, "xl/"); });
    }
    var sheet = await xml(path || "xl/worksheets/sheet1.xml");
    if (!sheet) throw new Error("برگه‌ای در فایل Excel پیدا نشد.");
    var ss = await xml("xl/sharedStrings.xml");
    var strings = ss ? tags(ss, "si").map(function (si) { return tags(si, "t").filter(function (t) { return t.parentNode.localName !== "rPh"; }).map(function (t) { return t.textContent; }).join(""); }) : [];
    return tags(sheet, "row").map(function (r) {
      var out = [];
      tags(r, "c").forEach(function (c) {
        var ref = (c.getAttribute("r") || "").replace(/\d+/g, ""), col = 0;
        for (var i = 0; i < ref.length; i++) col = col * 26 + ref.charCodeAt(i) - 64;
        var t = c.getAttribute("t"), v = tags(c, "v")[0], text = t === "inlineStr" ? tags(c, "t").map(function (x) { return x.textContent; }).join("") : v ? v.textContent : "";
        if (t === "s") text = strings[+text] || "";
        out[col ? col - 1 : out.length] = text;
      });
      for (var k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = "";
      return out;
    });
  };
  // انتخاب ستون‌ها از فایل و ریختن در کادر داده؛ one = فقط یک ستون
  function wireFile(input) {
    var target = PX.$(input.getAttribute("data-into")), one = input.hasAttribute("data-one"), box = PX.el("div", { "class": "colpick" });
    input.parentNode.appendChild(box);
    input.addEventListener("change", function () {
      var f = input.files[0]; if (!f) return;
      box.textContent = "";
      var read = /\.xlsx$/i.test(f.name) ? PT.readBuf(f).then(S.xlsxRows) : /\.xls$/i.test(f.name) ? Promise.reject(new Error("فایل .xls قدیمی است؛ در Excel آن را با پسوند .xlsx ذخیره کن.")) : f.text().then(S.csvRows);
      read.then(function (rows) {
        rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
        if (!rows.length) throw new Error("داده‌ای در فایل نیست.");
        var k = Math.min(200, rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0));
        var head = rows[0].some(function (c) { return c !== "" && S.num(c) === null; }), data = head ? rows.slice(1) : rows;
        var clean = function (s) { return String(s == null ? "" : s).replace(/[\t\r\n]+/g, " ").trim(); };
        var names = [], numeric = [];
        for (var j = 0; j < k; j++) {
          names.push(clean(head && rows[0][j]) || "ستون " + PX.fa(j + 1));
          var vals = data.map(function (r) { return clean(r[j]); }).filter(Boolean);
          // ستون زمان ثبت و شماره‌ی ردیف پیش‌فرض انتخاب نمی‌شود (تاریخ Excel عددی حدود ۴۵ هزار است)
          var meta = /^(timestamp|date|time|id|row|ردیف|شناسه|تاریخ|زمان|مهر زمانی|تاریخ و زمان|زمان ثبت|تاریخ ثبت)$/i.test(names[j]) || (vals.length > 0 && vals.every(function (v) { var n = S.num(v); return n > 30000 && n < 60000 && n % 1; }));
          numeric.push(!meta && vals.length > 0 && vals.every(function (v) { return S.num(v) !== null; }));
        }
        var any = numeric.some(Boolean), checks = names.map(function (n, j) {
          var c = PX.el("input", { type: one ? "radio" : "checkbox", name: input.id + "-col" });
          c.checked = one ? j === 0 : any ? numeric[j] : true;
          return c;
        });
        function apply() {
          var cols = checks.map(function (c, j) { return c.checked ? j : -1; }).filter(function (j) { return j >= 0; });
          // جداکننده‌ی تب؛ خانه‌ی خالی سر جایش می‌ماند
          var lines = data.map(function (r) { return cols.map(function (j) { return clean(r[j]); }); });
          if (head) lines.unshift(cols.map(function (j) { return names[j]; }));
          target.value = lines.map(function (r) { return r.join("\t"); }).join("\n");
          PX.fire(target);
        }
        box.appendChild(PX.el("p", { "class": "muted", text: PX.fa(data.length) + " سطر خوانده شد. ستون‌های لازم را انتخاب کن:" }));
        box.appendChild(PX.el("div", { "class": "cols" }, names.map(function (n, j) { checks[j].addEventListener("change", apply); return PX.el("label", {}, [checks[j], PX.el("span", { text: n, dir: "auto" })]); })));
        apply(); PX.msg("");
      }).catch(function (e) { PX.msg(/zip|central directory/i.test(e.message) ? "این فایل Excel سالم نیست." : e.message, "err"); }).then(function () { input.value = ""; });
    });
  }
  if (typeof document !== "undefined") Array.prototype.forEach.call(document.querySelectorAll("input[data-into]"), wireFile);

  S.pText = function (p) { return p < 0.001 ? "p کمتر از ۰٫۰۰۱" : "p = " + S.f(p, 3); };
  // بخش «متن گزارش» که همراه جدول‌ها کپی و Word می‌شود
  S.report = function (sentences) { return { title: "متن پیشنهادی گزارش (بازبینی کن)", note: sentences.join("\n") }; };

  /* ---------- نمایش و خروجی ---------- */
  S.f = function (x, d) {
    if (x === null || x === undefined || !isFinite(x)) return "—";
    var p = Math.pow(10, d == null ? 3 : d), r = Math.round(x * p) / p;
    // نشانه‌ی LRM تا منفی در متن راست‌به‌چپ (مثل Word) سمت درست بماند
    return PX.fa(String(r === 0 ? 0 : r)).replace(".", "٫").replace("-", "\u200e−");
  };
  S.p = function (p) { return !isFinite(p) ? "—" : p < 0.001 ? "کمتر از ۰٫۰۰۱" : S.f(p, 3); };
  var last = [];
  // sections: [{title, head, rows, note}]
  S.render = function (sections) {
    last = sections || [];
    var box = PX.$("res"); box.textContent = "";
    last.forEach(function (s) {
      if (s.title) box.appendChild(PX.el("h3", { text: s.title }));
      if (s.head) {
        var tr = function (cells, tag) { return PX.el("tr", {}, cells.map(function (c) { return PX.el(tag, { text: String(c), dir: "auto" }); })); };
        box.appendChild(PX.el("div", { "class": "tablewrap" }, [PX.el("table", {}, [PX.el("thead", {}, [tr(s.head, "th")]), PX.el("tbody", {}, s.rows.map(function (r) { return tr(r, "td"); }))])]));
      }
      if (s.note) box.appendChild(PX.el("p", { "class": "note", text: s.note }));
    });
  };
  function flat(sep) {
    var out = [];
    last.forEach(function (s) {
      if (s.title) out.push([s.title]);
      if (s.head) out.push(s.head), out.push.apply(out, s.rows);
      if (s.note) out.push([s.note]);
      out.push([""]);
    });
    return out;
  }
  function has() { if (last.length) return true; PX.msg("هنوز نتیجه‌ای برای خروجی نیست.", "err"); return false; }
  S.wire = function (name) {
    var $ = PX.$;
    $("cp").onclick = function () { if (has()) PX.copy(flat().map(function (r) { return r.join("\t"); }).join("\n")); };
    $("csv").onclick = function () { if (has()) PX.download(name + ".csv", TX.csv(flat()), "text/csv", true); };
    $("docx").onclick = function () {
      if (!has()) return;
      var blocks = [];
      last.forEach(function (s) {
        if (s.title) blocks.push({ h: s.title });
        if (s.head) blocks.push({ table: { head: s.head.map(String), rows: s.rows } });
        if (s.note) blocks.push({ p: s.note });
      });
      PR.docx(name + ".docx", blocks, last.some(function (s) { return s.head && s.head.length > 7; }));
    };
  };
  // دکمه‌های «نمونه» و «پاک کردن»
  S.sample = function (map, after) {
    PX.$("smp").onclick = function () { Object.keys(map).forEach(function (id) { PX.$(id).value = map[id]; }); PX.msg(""); after(); };
    PX.$("clr").onclick = function () { Object.keys(map).forEach(function (id) { PX.$(id).value = ""; }); PX.msg(""); after(); };
  };
})();
