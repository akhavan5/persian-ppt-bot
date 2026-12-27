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
    var gray = o.mode === "gray", defs = "", body = "";
    function text(x, y, s, size, anchor, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + (anchor || "middle") + '" ' + (extra || "") + ">" + E(s) + "</text>"; }
    function palette(n) { return gray ? CH.grays(n) : Array.from({ length: n }, function (_, i) { return CH.COLORS[i % CH.COLORS.length]; }); }
    var pie = o.type === "pie", scatter = o.type === "scatter";
    var names = pie ? data.labels : scatter ? [] : data.series.map(function (s) { return s.name; });
    var colors = palette(Math.max(1, names.length));
    function fill(i) {
      if (!gray || o.type === "line") return colors[i];
      defs += CH.pattern("p" + i, i, colors[i]); return "url(#p" + i + ")";
    }
    var top = 24;
    if (o.title) { body += text(W / 2, 36, o.title, 22, "middle", 'font-weight="700"'); top = 58; }
    // راهنما
    var legend = pie || names.length > 1;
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
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" direction="rtl" font-family="' + o.font + ', Tahoma, sans-serif" fill="#111">' +
      (o.fontCss ? "<style>" + o.fontCss + "</style>" : "") + "<defs>" + defs + '</defs><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + body + "</svg>";
  }
  // شکل نشانگر برای تفکیک خط‌ها در چاپ سیاه‌وسفید
  function marker(x, y, i, color, gray) {
    var s = 'fill="' + color + '" stroke="#fff" stroke-width="1"', k = gray ? i % 4 : 0;
    if (k === 1) return '<rect x="' + (x - 5) + '" y="' + (y - 5) + '" width="10" height="10" ' + s + "/>";
    if (k === 2) return '<path d="M' + x + " " + (y - 7) + "l7 12h-14z" + '" ' + s + "/>";
    if (k === 3) return '<path d="M' + x + " " + (y - 7) + "l7 7l-7 7l-7-7z" + '" ' + s + "/>";
    return '<circle cx="' + x + '" cy="' + y + '" r="5" ' + s + "/>";
  }
  function prepare(text, type) {
    var d = read(text);
    if (d.error !== undefined) return d;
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
    }
    return d;
  }
  PX.logic.chart = { prepare: prepare, build: build, ticks: ticks };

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
  var seq = 0;
  function go() {
    var mine = ++seq, type = $("type").value, d = prepare($("src").value, type);
    if (d.error !== undefined) { svg = ""; $("chart").textContent = ""; return PX.msg(d.error, "err"); }
    PX.msg(d.bad && type !== "scatter" ? PX.fa(d.bad) + " خانه عدد نبود و رسم نشد." : "", "err");
    loadFont($("font").value).then(function (font) {
      if (mine !== seq) return;
      var ctx = document.createElement("canvas").getContext("2d");
      svg = build(d, { type: type, title: $("title").value.trim(), xlabel: $("xlabel").value.trim(), ylabel: $("ylabel").value.trim(), mode: $("colors").value, values: $("values").checked, fa: $("fa").checked, rtl: $("rtl").checked, font: font.family, fontCss: font.css,
        measure: function (s, size) { ctx.font = size + "px " + font.family; return ctx.measureText(s).width; } });
      $("chart").innerHTML = svg; // همه‌ی متن‌های کاربر در build ایمن‌سازی می‌شوند
    });
  }
  TX.persist("chart", ["type", "colors", "font"]);
  PX.watch(["src", "type", "colors", "font", "title", "xlabel", "ylabel", "values", "fa", "rtl"], go, 250);
  function has() { if (svg) return true; PX.msg("اول داده را وارد کن.", "err"); return false; }
  $("png").onclick = function () { if (has()) CH.png("chart.png", svg, W, H, 3); };
  $("svg").onclick = function () { if (has()) CH.save("chart.svg", new Blob([svg], { type: "image/svg+xml;charset=utf-8" })); };
  var SAMPLE = "سال,دختر,پسر\n۱۳۹۹,42,38\n۱۴۰۰,48,41\n۱۴۰۱,55,47\n۱۴۰۲,61,50";
  $("smp").onclick = function () { $("src").value = $("type").value === "scatter" ? "ساعت مطالعه,نمره\n2,11\n4,13\n5,14\n3,12.5\n8,18\n7,16\n6,17\n1,10" : SAMPLE; go(); };
  $("clr").onclick = function () { $("src").value = ""; go(); };
  if (!$("src").value) $("src").value = SAMPLE;
  go();
})();
