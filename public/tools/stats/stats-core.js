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
