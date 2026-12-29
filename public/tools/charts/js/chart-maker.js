/* نمودارساز: میله‌ای، خطی، دایره‌ای و پراکنش؛ خروجی SVG (با فونت درونی) و PNG. */
(function () {
  "use strict";
  var W = 900, H = 560;
  var E = function (s) { return CH.esc(s); };
  // نخستین ستون برچسب است و بقیه سری‌ها؛ سطر اولِ غیرعددی نام سری‌هاست
  function read(text) {
    var rows = CH.parse(text);
    if (!rows.length) return { error: "" };
    var k = rows[0].length, head = null;
    if (k > 1 && rows[0].slice(1).every(function (c) { return CH.num(c) === null; })) head = rows.shift();
    else if (k === 1 && CH.num(rows[0][0]) === null) head = rows.shift();
    if (!rows.length) return { error: "داده‌ای زیر سطر عنوان نیست." };
    var labelled = k > 1;
    var labels = rows.map(function (r, i) { return labelled ? r[0] : String(i + 1); }), series = [], bad = 0;
    for (var j = labelled ? 1 : 0; j < k; j++) {
      series.push({ name: head ? head[j] : "سری " + PX.fa(series.length + 1), values: rows.map(function (r) { var v = CH.num(r[j]); if (v === null && r[j] !== "") bad++; return v; }) });
    }
    return { labels: labels, series: series, head: head, rows: rows, bad: bad };
  }
  /* ---------- داده‌ی خام (پاسخ‌ها) ---------- */
  var ORDER = ["کاملا مخالفم|خیلی کم|بسیار کم|کاملا ناراضی|هرگز", "مخالفم|کم|ناراضی|بهندرت|به ندرت", "نظری ندارم|متوسط|بی نظر|ممتنع|تا حدی|گاهی", "موافقم|زیاد|راضی|اغلب|بیشتر اوقات", "کاملا موافقم|خیلی زیاد|بسیار زیاد|کاملا راضی|همیشه"];
  function rank(s) {
    s = String(s).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u0652\u200c]/g, "").trim();
    for (var i = 0; i < ORDER.length; i++) if (ORDER[i].split("|").indexOf(s) >= 0) return i;
    return -1;
  }
  // ترتیب دسته‌ها: عددی، سپس طیف لیکرت فارسی، وگرنه بیشترین فراوانی
  function order(cats, count) {
    if (cats.every(function (c) { return CH.num(c) !== null; })) return cats.sort(function (a, b) { return CH.num(a) - CH.num(b); });
    if (cats.every(function (c) { return rank(c) >= 0; })) return cats.sort(function (a, b) { return rank(a) - rank(b); });
    return cats.sort(function (a, b) { return count[b] - count[a]; });
  }
  function columns(text) {
    var rows = CH.parse(text);
    if (rows.length < 2) return [];
    return rows[0].map(function (name, j) { return { name: name || "ستون " + PX.fa(j + 1), values: rows.slice(1).map(function (r) { return r[j].trim(); }).filter(Boolean) }; }).filter(function (c) { return c.values.length; });
  }
  function freq(col) {
    var count = Object.create(null);
    col.values.forEach(function (v) { count[v] = (count[v] || 0) + 1; });
    var cats = order(Object.keys(count), count);
    return { name: col.name, n: col.values.length, cats: cats, counts: cats.map(function (c) { return count[c]; }) };
  }
  // کدهای مختلف داده‌ی خام را به همان ساختار داده‌ی جمع‌بندی تبدیل می‌کند
  function fromRaw(text, mode, type, percent) {
    var cols = columns(text);
    if (!cols.length) return { error: "سطر اول نام ستون‌ها و سطرهای بعد پاسخ‌ها باشند." };
    if (mode === "mean") {
      var nums = cols.map(function (c) { var v = c.values.map(CH.num).filter(function (x) { return x !== null; }); return v.length === c.values.length ? { name: c.name, mean: v.reduce(function (s, x) { return s + x; }, 0) / v.length } : null; }).filter(Boolean);
      if (!nums.length) return { error: "برای میانگین، دست‌کم یک ستون تماماً عددی لازم است." };
      return { labels: nums.map(function (c) { return c.name; }), series: [{ name: "میانگین", values: nums.map(function (c) { return +c.mean.toFixed(2); }) }], cols: cols, skipped: cols.length - nums.length };
    }
    if (mode === "likert") {
      var count = Object.create(null);
      cols.forEach(function (c) { c.values.forEach(function (v) { count[v] = (count[v] || 0) + 1; }); });
      var cats = order(Object.keys(count), count);
      if (cats.length > 8) return { error: "بیش از ۸ گزینه‌ی متفاوت پیدا شد؛ فقط ستون‌های گویه‌ها را انتخاب کن." };
      return { labels: cols.map(function (c) { return c.name; }), series: cats.map(function (k) { return { name: k, values: cols.map(function (c) { return c.values.filter(function (v) { return v === k; }).length; }) }; }), cols: cols };
    }
    var f = freq(cols[0]);
    if (f.cats.length > (type === "pie" ? 12 : 40)) return { error: "ستون «" + cols[0].name + "» " + PX.fa(f.cats.length) + " مقدار متفاوت دارد؛ برای داده‌ی پیوسته «هیستوگرام» را انتخاب کن." };
    return { labels: f.cats, series: [{ name: percent ? "درصد" : "فراوانی", values: f.counts.map(function (c) { return percent ? +(100 * c / f.n).toFixed(1) : c; }) }], cols: cols, freq: f };
  }
  function histogram(text) {
    var rows = CH.parse(text), best = null, k = rows.length ? rows[0].length : 0;
    for (var j = 0; j < k && !best; j++) {
      var head = rows.length > 1 && CH.num(rows[0][j]) === null ? rows[0][j] : "";
      var v = rows.slice(head ? 1 : 0).map(function (r) { return CH.num(r[j]); }).filter(function (x) { return x !== null; });
      if (v.length >= 5 && new Set(v).size > 1) best = { name: head, v: v };
    }
    if (!best) return { error: "هیستوگرام یک ستون عددی با دست‌کم ۵ مقدار لازم دارد." };
    var n = best.v.length, mean = best.v.reduce(function (s, x) { return s + x; }, 0) / n;
    var sd = Math.sqrt(best.v.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / (n - 1));
    var min = Math.min.apply(null, best.v), max = Math.max.apply(null, best.v);
    var t = ticksCount(min, max, Math.ceil(Math.log2(n)) + 1), w = t[1] - t[0];
    var bins = t.slice(1).map(function () { return 0; });
    best.v.forEach(function (x) { bins[Math.min(bins.length - 1, Math.max(0, Math.floor((x - t[0]) / w + 1e-9)))]++; });
    return { hist: { edges: t, bins: bins, n: n, mean: mean, sd: sd, width: w, name: best.name }, labels: [], series: [] };
  }
  function ticksCount(min, max, want) {
    var step = Math.pow(10, Math.floor(Math.log10((max - min) / want))), r = (max - min) / want / step;
    step *= r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1;
    var out = [], a = Math.floor(min / step + 1e-9), b = Math.ceil(max / step - 1e-9);
    for (var i = a; i <= b; i++) out.push(+(i * step).toPrecision(12));
    return out;
  }
  function ticks(min, max) {
    if (min === max) { max = min + 1; }
    var step = Math.pow(10, Math.floor(Math.log10((max - min) / 5))), r = (max - min) / 5 / step;
    step *= r > 5 ? 10 : r > 2 ? 5 : r > 1 ? 2 : 1;
    var out = [], a = Math.floor(min / step + 1e-9), b = Math.ceil(max / step - 1e-9);
    for (var i = a; i <= b; i++) out.push(+(i * step).toPrecision(12));
    return out;
  }
  // o: {type, title, xlabel, ylabel, mode: "color"|"gray", values, fa, rtl, font, fontCss, measure}
  function build(data, o) {
    var digits = function (s) { return o.fa ? PX.fa(String(s)).replace(/(\d|[۰-۹])\.(?=[۰-۹])/g, "$1٫").replace(/^-/, "\u200e−") : String(s); };
    var num = function (v) { return digits(+v.toFixed(2)); };
    var width = o.measure || function (s, size) { return String(s).length * size * 0.55; };
    var gray = o.mode === "gray", defs = "", body = "", height = H;
    function text(x, y, s, size, anchor, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + (anchor || "middle") + '" ' + (extra || "") + ">" + E(s) + "</text>"; }
    function palette(n) { return gray ? CH.grays(n) : Array.from({ length: n }, function (_, i) { return CH.COLORS[i % CH.COLORS.length]; }); }
    var pie = o.type === "pie", scatter = o.type === "scatter", stack = o.type === "stack", horiz = stack || o.type === "hbar", hist = o.type === "hist";
    var names = pie ? data.labels : scatter || hist ? [] : data.series.map(function (s) { return s.name; });
    var colors = palette(Math.max(1, names.length));
    function fill(i) {
      if (!gray || o.type === "line") return colors[i];
      defs += CH.pattern("p" + i, i, colors[i]); return "url(#p" + i + ")";
    }
    var top = 24;
    if (o.title) { body += text(W / 2, 36, o.title, 22, "middle", 'font-weight="700"'); top = 58; }
    // راهنما
    var legend = pie || stack || names.length > 1;
    if (legend) {
      var lines = [[]], used = 0;
      names.forEach(function (n, i) {
        var label = pie ? n + " (" + digits((100 * (data.series[0].values[i] || 0) / total()).toFixed(1)) + (o.fa ? "٪)" : "%)") : n, w = width(label, 15) + 56;
        if (used + w > W - 40 && lines[lines.length - 1].length) { lines.push([]); used = 0; }
        lines[lines.length - 1].push({ label: label, w: w, i: i }); used += w;
      });
      lines.forEach(function (row) {
        var total = row.reduce(function (s, it) { return s + it.w; }, 0), x = (W + total) / 2;
        row.forEach(function (it) {
          if (o.type === "line") body += '<path d="M' + (x - 30) + " " + (top + 9) + 'h30" stroke="' + colors[it.i] + '" stroke-width="3" stroke-dasharray="' + (gray ? CH.DASHES[it.i % 8] : "") + '"/>' + marker(x - 15, top + 9, it.i, colors[it.i], gray);
          else body += '<rect x="' + (x - 18) + '" y="' + top + '" width="18" height="18" fill="' + (gray ? "url(#p" + it.i + ")" : colors[it.i]) + '" stroke="#333" stroke-width=".6"/>';
          body += text(x - (o.type === "line" ? 36 : 24), top + 14, it.label, 15, "start");
          x -= it.w;
        });
        top += 26;
      });
      top += 8;
    }
    function total() { return data.series[0].values.reduce(function (s, v) { return s + (v || 0); }, 0) || 1; }

    if (pie) {
      var cx = W / 2, cy = (top + H - 14) / 2, R = Math.min((H - top - 14) / 2, W / 2 - 40), a = -Math.PI / 2, sum = total();
      data.series[0].values.forEach(function (v, i) {
        if (!v) return;
        var frac = v / sum, b = a + frac * 2 * Math.PI, f = fill(i);
        var P = function (t, r) { return (cx + r * Math.cos(t)).toFixed(2) + " " + (cy + r * Math.sin(t)).toFixed(2); };
        body += frac > 0.9999 ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="' + f + '"/>' : '<path d="M' + cx + " " + cy + "L" + P(a, R) + "A" + R + " " + R + " 0 " + (frac > 0.5 ? 1 : 0) + " 1 " + P(b, R) + 'Z" fill="' + f + '" stroke="#fff" stroke-width="2"/>';
        if (o.values && frac >= 0.04) {
          var m = P((a + b) / 2, R * 0.66).split(" "), label = digits((100 * frac).toFixed(1)) + (o.fa ? "٪" : "%"), w = width(label, 15) + 12;
          body += '<rect x="' + (m[0] - w / 2) + '" y="' + (m[1] - 13) + '" width="' + w + '" height="22" rx="4" fill="#fff" fill-opacity=".9"/>' + text(m[0], +m[1] + 3, label, 15);
        }
        a = b;
      });
    } else if (hist) {
      var h = data.hist, e = h.edges, nl = 70, nr = W - 30, nb = H - (o.xlabel || h.name ? 62 : 34), x0 = e[0], x1 = e[e.length - 1];
      var peak = h.sd > 0 ? h.n * h.width / (h.sd * Math.sqrt(2 * Math.PI)) : 0;
      var ht = ticks(0, Math.max(peak, Math.max.apply(null, h.bins)) * 1.08), top1 = ht[ht.length - 1];
      var HX = function (v) { return nl + (v - x0) / (x1 - x0) * (nr - nl); }, HY = function (v) { return nb - v / top1 * (nb - top); };
      ht.forEach(function (v) { body += '<path d="M' + nl + " " + HY(v) + "H" + nr + '" stroke="#ddd"/>' + text(nl - 8, HY(v) + 5, num(v), 14, "start"); });
      h.bins.forEach(function (c, i) {
        body += '<rect x="' + HX(e[i]) + '" y="' + HY(c) + '" width="' + (HX(e[i + 1]) - HX(e[i])) + '" height="' + (nb - HY(c)) + '" fill="' + (gray ? "#c8c8c8" : "#9cc7e4") + '" stroke="#222" stroke-width=".8"/>';
        if (o.values && c) body += text((HX(e[i]) + HX(e[i + 1])) / 2, HY(c) - 6, num(c), 13);
      });
      e.forEach(function (v) { body += text(HX(v), nb + 20, num(v), 14); });
      var curve = "";
      for (var q = 0; q <= 120; q++) { var cv = x0 + (x1 - x0) * q / 120; curve += (q ? "L" : "M") + HX(cv).toFixed(1) + " " + HY(h.n * h.width * Math.exp(-0.5 * Math.pow((cv - h.mean) / h.sd, 2)) / (h.sd * Math.sqrt(2 * Math.PI))).toFixed(1); }
      body += '<path d="' + curve + '" fill="none" stroke="' + (gray ? "#000" : "#d55e00") + '" stroke-width="2.5"/>';
      body += '<path d="M' + nl + " " + top + "V" + nb + "H" + nr + '" stroke="#333" stroke-width="1.4" fill="none"/>';
      body += text(W - 30, top + 14, "n = " + num(h.n) + "   میانگین = " + num(h.mean) + "   انحراف معیار = " + num(h.sd), 14, "start");
      body += text(20, (top + nb) / 2, o.ylabel || "فراوانی", 15, "middle", 'transform="rotate(-90 20 ' + (top + nb) / 2 + ')"');
      if (o.xlabel || h.name) body += text((nl + nr) / 2, H - 12, o.xlabel || h.name, 15);
    } else if (horiz) {
      var m = data.labels.length, ks = data.series.length, rtlH = o.rtl;
      var clip = function (l) { return l.length > 48 ? l.slice(0, 47) + "…" : l; };
      var labW = Math.min(330, Math.max.apply(null, data.labels.map(function (l) { return width(digits(clip(l)), 14); })) + 20);
      var thick = stack ? 28 : Math.max(16, Math.min(30, 90 / ks)), row = (stack ? thick : thick * ks) + 16;
      var vals = [];
      data.series.forEach(function (s) { s.values.forEach(function (v) { if (v !== null) vals.push(v); }); });
      var ticksH = stack ? [0, 20, 40, 60, 80, 100] : ticks(Math.min(0, Math.min.apply(null, vals)), Math.max(0, Math.max.apply(null, vals)));
      var a0 = ticksH[0], a1 = ticksH[ticksH.length - 1];
      var pl = rtlH ? 50 : labW + 10, pr = rtlH ? W - labW - 10 : W - 50, hb = top + m * row;
      var VX = function (v) { var t = (v - a0) / (a1 - a0); return rtlH ? pr - t * (pr - pl) : pl + t * (pr - pl); };
      height = Math.round(hb + (o.xlabel || o.ylabel ? 62 : 36));
      ticksH.forEach(function (v) { body += '<path d="M' + VX(v) + " " + top + "V" + hb + '" stroke="#ddd"/>' + text(VX(v), hb + 20, num(v) + (stack ? (o.fa ? "٪" : "%") : ""), 14); });
      var fills = data.series.map(function (_, j) { return fill(j); });
      data.labels.forEach(function (l, i) {
        var y = top + i * row + 8, mid = y + (row - 16) / 2;
        body += text(rtlH ? pr + 8 : pl - 8, mid + 5, digits(clip(l)), 14, rtlH ? "end" : "start");
        var sum = data.series.reduce(function (s, x) { return s + (x.values[i] || 0); }, 0) || 1, acc = 0;
        data.series.forEach(function (s, j) {
          var v = s.values[i];
          if (v === null || (stack && !v)) return;
          var from = stack ? acc : 0, to = stack ? acc + 100 * v / sum : v, x = Math.min(VX(from), VX(to)), w = Math.abs(VX(to) - VX(from)), yy = stack ? y : y + j * thick;
          if (stack) acc = to;
          body += '<rect x="' + x + '" y="' + yy + '" width="' + w + '" height="' + thick + '" fill="' + fills[j] + '" stroke="' + (gray ? "#222" : "#fff") + '" stroke-width=".8"/>';
          if (!o.values) return;
          if (stack) {
            var pc = num(Math.round(100 * v / sum)) + (o.fa ? "٪" : "%"), pw = width(pc, 13) + 8;
            if (w >= pw + 2) body += '<rect x="' + (x + w / 2 - pw / 2) + '" y="' + (yy + thick / 2 - 9) + '" width="' + pw + '" height="18" rx="3" fill="#fff" fill-opacity=".9"/>' + text(x + w / 2, yy + thick / 2 + 5, pc, 13);
          } else {
            var end = VX(v), outward = (v >= 0) !== rtlH ? 1 : -1;
            body += text(end + outward * (width(num(v), 13) / 2 + 6), yy + thick / 2 + 5, num(v), 13);
          }
        });
      });
      body += '<path d="M' + VX(Math.max(a0, 0)) + " " + top + "V" + hb + '" stroke="#333" stroke-width="1.4"/>';
      if (o.xlabel || o.ylabel) body += text((pl + pr) / 2, height - 12, o.xlabel || o.ylabel, 15);
    } else {
      var xs, all = [];
      if (scatter) {
        xs = data.points.map(function (p) { return p[0]; }); all = data.points.map(function (p) { return p[1]; });
      } else data.series.forEach(function (s) { s.values.forEach(function (v) { if (v !== null) all.push(v); }); });
      var min = Math.min.apply(null, all), max = Math.max.apply(null, all);
      if (o.type === "bar" || (!scatter && min >= 0 && min < max * 0.5)) min = Math.min(0, min);
      if (o.type === "bar") max = Math.max(0, max);
      var yt = ticks(min, max);
      // جا برای عدد زیر پایین‌ترین میله‌ی منفی
      if (o.type === "bar" && o.values && min < 0 && min - yt[0] < (yt[1] - yt[0]) * 0.4) yt.unshift(+(yt[0] - (yt[1] - yt[0])).toPrecision(12));
      var y0 = yt[0], y1 = yt[yt.length - 1];
      var rtl = o.rtl && !scatter;
      var axisW = Math.max.apply(null, yt.map(function (v) { return width(num(v), 14); })) + 14 + (o.ylabel ? 30 : 0);
      var left = rtl ? 24 : axisW + 8, right = W - (rtl ? axisW + 8 : 24);
      var n = scatter ? 0 : data.labels.length, band = n ? (right - left) / n : 0;
      var short = function (l) { return l.length > 32 ? l.slice(0, 31) + "…" : l; };
      var longest = n ? Math.max.apply(null, data.labels.map(function (l) { return width(digits(short(l)), 14); })) : 0;
      var tilt = n && longest > band - 8;
      // برچسب کج به سمت چپ ادامه پیدا می‌کند؛ برای آخرین برچسب جا باز می‌شود
      if (tilt) { left = Math.max(left, Math.min(230, longest * 0.82 - band / 2 + 18)); band = (right - left) / n; }
      var bottom = H - (tilt ? Math.min(180, longest * 0.58 + 30) : 30) - (o.xlabel ? 30 : 6);
      var Y = function (v) { return bottom - (v - y0) / (y1 - y0) * (bottom - top); };
      yt.forEach(function (v) {
        body += '<path d="M' + left + " " + Y(v) + "H" + right + '" stroke="#ddd"/>' + text(rtl ? right + 8 : left - 8, Y(v) + 5, num(v), 14, rtl ? "end" : "start");
      });
      body += '<path d="M' + (rtl ? right : left) + " " + top + "V" + bottom + " M" + left + " " + (o.type === "bar" ? Y(0) : bottom) + "H" + right + '" stroke="#333" stroke-width="1.4" fill="none"/>';
      if (o.ylabel) { var lx = rtl ? W - 14 : 20, ly = (top + bottom) / 2; body += text(lx, ly, o.ylabel, 15, "middle", 'transform="rotate(-90 ' + lx + " " + ly + ')"'); }
      if (o.xlabel) body += text((left + right) / 2, H - 12, o.xlabel, 15);
      if (scatter) {
        var xt = ticks(Math.min.apply(null, xs), Math.max.apply(null, xs)), x0 = xt[0], x1 = xt[xt.length - 1];
        var X = function (v) { return left + (v - x0) / (x1 - x0) * (right - left); };
        xt.forEach(function (v) { body += text(X(v), bottom + 20, num(v), 14); });
        data.points.forEach(function (p) { body += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="5" fill="' + (gray ? "#222" : CH.COLORS[0]) + '" fill-opacity=".75"/>'; });
      } else {
        var cxAt = function (i) { return rtl ? right - band * (i + 0.5) : left + band * (i + 0.5); };
        data.labels.forEach(function (l, i) {
          var x = cxAt(i), y = bottom + 20;
          body += tilt ? text(x, y, digits(short(l)), 14, "start", 'transform="rotate(-35 ' + x + " " + y + ')"') : text(x, y, digits(short(l)), 14);
        });
        var k = data.series.length, bw = Math.min(70, band * 0.8 / k);
        data.series.forEach(function (s, j) {
          if (o.type === "bar") {
            var f = fill(j);
            s.values.forEach(function (v, i) {
              if (v === null) return;
              var offset = (j - (k - 1) / 2) * bw, x = cxAt(i) + (rtl ? -offset : offset) - bw / 2;
              body += '<rect x="' + x + '" y="' + Math.min(Y(v), Y(0)) + '" width="' + bw + '" height="' + Math.abs(Y(v) - Y(0)) + '" fill="' + f + '"' + (gray ? ' stroke="#222" stroke-width=".8"' : "") + "/>";
              if (o.values && bw >= 18) body += text(x + bw / 2, v >= 0 ? Y(v) - 6 : Y(v) + 16, num(v), 13);
            });
          } else {
            var d = "", pen = false;
            s.values.forEach(function (v, i) { if (v === null) { pen = false; return; } d += (pen ? "L" : "M") + cxAt(i) + " " + Y(v); pen = true; });
            body += '<path d="' + d + '" fill="none" stroke="' + colors[j] + '" stroke-width="2.5" stroke-dasharray="' + (gray ? CH.DASHES[j % 8] : "") + '"/>';
            s.values.forEach(function (v, i) {
              if (v === null) return;
              body += marker(cxAt(i), Y(v), j, colors[j], gray);
              if (o.values) body += text(cxAt(i), Y(v) - 10, num(v), 13);
            });
          }
        });
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + height + '" width="' + W + '" height="' + height + '" direction="rtl" font-family="' + o.font + ', Tahoma, sans-serif" fill="#111">' +
      (o.fontCss ? "<style>" + o.fontCss + "</style>" : "") + "<defs>" + defs + '</defs><rect width="' + W + '" height="' + height + '" fill="#fff"/>' + body + "</svg>";
  }
  // شکل نشانگر برای تفکیک خط‌ها در چاپ سیاه‌وسفید
  function marker(x, y, i, color, gray) {
    var s = 'fill="' + color + '" stroke="#fff" stroke-width="1"', k = gray ? i % 4 : 0;
    if (k === 1) return '<rect x="' + (x - 5) + '" y="' + (y - 5) + '" width="10" height="10" ' + s + "/>";
    if (k === 2) return '<path d="M' + x + " " + (y - 7) + "l7 12h-14z" + '" ' + s + "/>";
    if (k === 3) return '<path d="M' + x + " " + (y - 7) + "l7 7l-7 7l-7-7z" + '" ' + s + "/>";
    return '<circle cx="' + x + '" cy="' + y + '" r="5" ' + s + "/>";
  }
  function prepare(text, type, mode, percent) {
    if (type === "hist") return histogram(text);
    mode = mode || "sum";
    var d = mode === "sum" || type === "scatter" ? read(text) : fromRaw(text, mode, type, percent);
    if (d.error !== undefined) return d;
    if (mode === "likert" && type !== "stack" && type !== "hbar" && type !== "bar") return { error: "برای گویه‌های لیکرت، نوع «انباشته‌ی ۱۰۰٪» یا «میله‌ای» را انتخاب کن." };
    if (type === "scatter") {
      var rows = d.rows, numericFirst = rows.every(function (r) { return CH.num(r[0]) !== null; }), at = numericFirst ? 0 : 1;
      d.points = rows.map(function (r) { return [CH.num(r[at] || ""), CH.num(r[at + 1] || "")]; }).filter(function (p) { return p[0] !== null && p[1] !== null; });
      if (d.points.length < 2) return { error: "نمودار پراکنش دو ستون عددی (x و y) و دست‌کم دو سطر لازم دارد." };
    } else {
      if (!d.series.some(function (s) { return s.values.some(function (v) { return v !== null; }); })) return { error: "عددی در داده پیدا نشد." };
      if (type === "pie") {
        var v = d.series[0].values;
        if (v.some(function (x) { return x < 0; }) || !v.some(function (x) { return x > 0; })) return { error: "نمودار دایره‌ای فقط مقدارهای مثبت می‌پذیرد." };
        if (v.length > 12) return { error: "برای دایره‌ای حداکثر ۱۲ بخش؛ نمودار میله‌ای مناسب‌تر است." };
      } else if (d.labels.length > 60 || d.series.length > 8) return { error: "حداکثر ۶۰ سطر و ۸ سری." };
      if (type === "stack" && d.series.some(function (s) { return s.values.some(function (v) { return v < 0; }); })) return { error: "نمودار انباشته عدد منفی نمی‌پذیرد." };
    }
    return d;
  }
  function sortDesc(d) {
    var idx = d.labels.map(function (_, i) { return i; }).sort(function (a, b) { return (d.series[0].values[b] || 0) - (d.series[0].values[a] || 0); });
    d.labels = idx.map(function (i) { return d.labels[i]; });
    d.series.forEach(function (s) { s.values = idx.map(function (i) { return s.values[i]; }); });
  }
  PX.logic.chart = { prepare: prepare, build: build, ticks: ticks, freq: freq, columns: columns };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, svg = "", fonts = {};
  var FILES = { Vazirmatn: ["/fonts/Vazirmatn-Regular.woff2", "/fonts/Vazirmatn-Bold.woff2", "woff2"], "B Nazanin": ["/fonts/BNazanin.ttf", "/fonts/BNazanin-Bold.ttf", "truetype"] };
  // فونت درون SVG گذاشته می‌شود تا در Word و PNG همان‌طور دیده شود
  function loadFont(name) {
    if (fonts[name]) return fonts[name];
    var f = FILES[name], family = "Chart " + name.replace(" ", "");
    return (fonts[name] = Promise.all([f[0], f[1]].map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(); return r.blob(); }).then(function (b) {
        return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(b); });
      });
    })).then(function (urls) {
      var css = urls.map(function (u, i) { return "@font-face{font-family:'" + family + "';font-weight:" + (i ? 700 : 400) + ";src:url(" + u + ") format('" + f[2] + "')}"; }).join("");
      return Promise.all(urls.map(function (u, i) { var face = new FontFace(family, "url(" + u + ")", { weight: i ? "700" : "400" }); return face.load().then(function (x) { document.fonts.add(x); }); })).then(function () { return { family: "'" + family + "'", css: css }; });
    }).catch(function () { delete fonts[name]; return { family: "Vazirmatn", css: "" }; }));
  }
  var seq = 0, H0 = H;
  function options(font) {
    var ctx = document.createElement("canvas").getContext("2d");
    return { title: $("title").value.trim(), xlabel: $("xlabel").value.trim(), ylabel: $("ylabel").value.trim(), mode: $("colors").value, values: $("values").checked, fa: $("fa").checked, rtl: $("rtl").checked, font: font.family, fontCss: font.css,
      measure: function (s, size) { ctx.font = size + "px " + font.family; return ctx.measureText(s).width; } };
  }
  var size = function () { var m = /viewBox="0 0 \d+ (\d+)"/.exec(svg); return m ? +m[1] : H0; };
  function go() {
    var mine = ++seq, type = $("type").value, mode = $("data").value, d = prepare($("src").value, type, mode, $("percent").checked);
    $("report").hidden = !(mode === "freq" && type !== "hist" && type !== "scatter");
    if (d.error !== undefined) { svg = ""; $("chart").textContent = ""; return PX.msg(d.error, "err"); }
    var notes = [];
    if (d.bad && type !== "scatter") notes.push(PX.fa(d.bad) + " خانه عدد نبود و رسم نشد.");
    if (d.skipped) notes.push(PX.fa(d.skipped) + " ستون غیرعددی در میانگین‌گیری کنار گذاشته شد.");
    if (mode === "freq" && d.cols && d.cols.length > 1) notes.push("نمودار ستون «" + d.cols[0].name + "» نشان داده شده؛ دکمه‌ی گزارش برای همه‌ی " + PX.fa(d.cols.length) + " ستون خروجی می‌دهد.");
    PX.msg(notes.join(" "), d.bad ? "err" : "ok");
    if ($("sort").checked && mode !== "likert" && /^(bar|hbar|pie)$/.test(type)) sortDesc(d);
    loadFont($("font").value).then(function (font) {
      if (mine !== seq) return;
      var o = options(font); o.type = type;
      svg = build(d, o);
      $("chart").innerHTML = svg; // همه‌ی متن‌های کاربر در build ایمن‌سازی می‌شوند
    });
  }
  var picker = CH.filePicker($("file"), function () { return { freq: "category", likert: "category", mean: "numeric" }[$("data").value] || ($("type").value === "hist" || $("type").value === "scatter" ? "numeric" : "all"); }, function () { go(); });
  TX.persist("chart", ["type", "colors", "font", "chapter"]);
  PX.watch(["src", "type", "data", "colors", "font", "title", "xlabel", "ylabel", "values", "fa", "rtl", "sort", "percent"], go, 250);
  ["data", "type"].forEach(function (i) { $(i).addEventListener("change", function () { picker.reset(); }); });
  function has() { if (svg) return true; PX.msg("اول داده را وارد کن.", "err"); return false; }
  $("png").onclick = function () { if (has()) CH.png("chart.png", svg, W, size(), 3); };
  $("svg").onclick = function () { if (has()) CH.save("chart.svg", new Blob([svg], { type: "image/svg+xml;charset=utf-8" })); };
  var fig = function (markup, caption) {
    var h = +/viewBox="0 0 \d+ (\d+)"/.exec(markup)[1];
    return CH.raster(markup, W, h, 2).then(PT.readBuf).then(function (buf) { return { figure: { png: buf, w: W, h: h, caption: caption } }; });
  };
  var chapter = function () { return PX.fa(PX.en($("chapter").value).replace(/\D/g, "") || "4"); };
  $("docx").onclick = function () {
    if (!has()) return;
    var cap = "شکل " + chapter() + "-" + PX.fa(1) + ". " + ($("title").value.trim() || "عنوان نمودار");
    fig(svg.replace(/<text x="450" y="36" font-size="22"[^>]*>[\s\S]*?<\/text>/, ""), cap).then(function (b) { return CH.docxBlocks("figure.docx", [b]); }, function () { PX.msg("ساخت تصویر ناموفق بود.", "err"); });
  };
  // جدول فراوانی، نمودار و جمله‌ی گزارش برای همه‌ی ستون‌های انتخاب‌شده
  $("report").onclick = function () {
    var cols = columns($("src").value).filter(function (c) { return new Set(c.values).size <= 40; }), skipped = columns($("src").value).length - cols.length;
    if (!cols.length) return PX.msg("ستونی با دسته‌های محدود پیدا نشد.", "err");
    if (cols.length > 30) return PX.msg("در هر گزارش حداکثر ۳۰ ستون را انتخاب کن.", "err");
    PX.msg("در حال ساخت گزارش…", "ok");
    loadFont($("font").value).then(function (font) {
      var ch = chapter(), blocks = [], chain = Promise.resolve();
      var fa = function (x) { return PX.fa(String(x)).replace(".", "٫"); };
      cols.forEach(function (c, i) {
        chain = chain.then(function () {
          var f = freq(c), pct = f.counts.map(function (k) { return +(100 * k / f.n).toFixed(1); }), max = Math.max.apply(null, f.counts);
          var top = f.cats.filter(function (_, j) { return f.counts[j] === max; }), id = ch + "-" + PX.fa(i + 1);
          blocks.push({ p: "توزیع پاسخ‌دهندگان بر اساس «" + f.name + "» در جدول " + id + " و شکل " + id + " آمده است. " + (top.length === f.cats.length && top.length > 1 ? "فراوانی همه‌ی دسته‌ها برابر است." : "بیشترین فراوانی مربوط به «" + top.join("» و «") + "» با " + fa(max) + " نفر (" + fa(+(100 * max / f.n).toFixed(1)) + " درصد) است.") });
          blocks.push({ table: { caption: "جدول " + id + ". توزیع فراوانی " + f.name, head: [f.name, "فراوانی", "درصد"], rows: f.cats.map(function (k, j) { return [PX.fa(k), fa(f.counts[j]), fa(pct[j])]; }).concat([["جمع", fa(f.n), fa(100)]]), note: "" } });
          var type = $("type").value, o = options(font);
          o.type = type === "pie" && f.cats.length > 8 || type === "line" || type === "stack" ? "bar" : type;
          o.title = ""; o.xlabel = ""; o.ylabel = "";
          var d = { labels: f.cats.slice(), series: [{ name: "فراوانی", values: f.counts.slice() }] };
          if ($("sort").checked) sortDesc(d);
          return fig(build(d, o), "شکل " + id + ". نمودار " + f.name).then(function (b) { blocks.push(b); });
        });
      });
      return chain.then(function () { return CH.docxBlocks("frequency-report.docx", blocks); }).then(function () {
        if (skipped) PX.msg("گزارش ساخته شد؛ " + PX.fa(skipped) + " ستون با بیش از ۴۰ مقدار متفاوت کنار گذاشته شد.", "ok");
      });
    }).catch(function () { PX.msg("ساخت گزارش ناموفق بود.", "err"); });
  };
  var SAMPLES = {
    sum: "سال,دختر,پسر\n۱۳۹۹,42,38\n۱۴۰۰,48,41\n۱۴۰۱,55,47\n۱۴۰۲,61,50",
    freq: "جنسیت,تحصیلات\nزن,کارشناسی\nمرد,کارشناسی\nزن,ارشد\nزن,کارشناسی\nمرد,دکتری\nزن,ارشد\nمرد,کارشناسی\nزن,کارشناسی",
    likert: "آموزش کافی بود,امکانات مناسب است,پیشنهاد می‌کنم\nموافقم,مخالفم,کاملاً موافقم\nکاملاً موافقم,نظری ندارم,موافقم\nموافقم,مخالفم,موافقم\nنظری ندارم,موافقم,کاملاً موافقم\nمخالفم,کاملاً مخالفم,نظری ندارم\nموافقم,موافقم,موافقم",
    mean: "محتوا,تدریس,امکانات\n4,5,3\n5,4,2\n3,4,3\n4,5,2\n5,5,4",
    scatter: "ساعت مطالعه,نمره\n2,11\n4,13\n5,14\n3,12.5\n8,18\n7,16\n6,17\n1,10",
    hist: "نمره\n12\n14\n15\n11\n17\n13\n14.5\n16\n18\n10\n14\n15.5\n13\n12.5\n14\n19\n16\n13.5\n15\n14"
  };
  $("smp").onclick = function () { picker.clear(); var t = $("type").value; $("src").value = SAMPLES[t === "scatter" || t === "hist" ? t : $("data").value]; go(); };
  $("clr").onclick = function () { picker.clear(); $("src").value = ""; go(); };
  if (!$("src").value) $("src").value = SAMPLES.sum;
  go();
})();
