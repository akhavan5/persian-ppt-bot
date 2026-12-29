/* استخراج پالت رنگ از عکس: خوشه‌بندی k-means در فضای Lab (دقیق‌تر برای چشم) روی نسخه‌ی کوچک‌شده + قطره‌چکان با کلیک روی عکس. */
(function () {
  var $ = PT.$, cur = null, cv = $("pv"), pal = [], picked = null;
  var L = IT.files({ list: "list", info: "info", multiple: false, onChange: function (it) { it.length ? open(it[0].file) : (cur = null, $("opts").hidden = true, PT.runOff(true)); } });
  async function open(f) {
    try {
      cur = await IT.load(f); var k = Math.min(1, 640 / Math.max(cur.w, cur.h)); cv.width = Math.round(cur.w * k); cv.height = Math.round(cur.h * k);
      var x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(cur.img, 0, 0, cv.width, cv.height);
      $("opts").hidden = false; PT.runOff(false); picked = null; extract();
    } catch (e) { PT.msg(e.message, "err"); }
  }
  function lab(r, g, b) {
    var f = function (v) { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }; r = f(r); g = f(g); b = f(b);
    var X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, Y = r * 0.2126 + g * 0.7152 + b * 0.0722, Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    var h = function (t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }; X = h(X); Y = h(Y); Z = h(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  }
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s, l];
  }
  function nameOf(r, g, b) {
    var a = hsl(r, g, b), h = a[0], s = a[1], l = a[2];
    if (l < 0.1) return "مشکی"; if (l > 0.94) return "سفید";
    if (s < 0.12) return l < 0.35 ? "خاکستری تیره" : l > 0.7 ? "خاکستری روشن" : "خاکستری";
    var n = h < 15 || h >= 345 ? "قرمز" : h < 40 ? (l < 0.42 ? "قهوه‌ای" : "نارنجی") : h < 65 ? "زرد" : h < 150 ? "سبز" : h < 190 ? "فیروزه‌ای" : h < 255 ? "آبی" : h < 290 ? "بنفش" : "صورتی";
    if (n === "قهوه‌ای") return n; return (l < 0.3 ? n + " تیره" : l > 0.72 ? n + " روشن" : n);
  }
  function kmeans(px, k) {
    var seed = 7, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var n = px.length, cen = [px[Math.floor(rnd() * n)].l], d2 = new Float64Array(n).fill(Infinity);
    function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; }
    while (cen.length < k) {
      var tot = 0, c = cen[cen.length - 1]; for (var i = 0; i < n; i++) { var d = dist(px[i].l, c); if (d < d2[i]) d2[i] = d; tot += d2[i]; }
      if (!tot) break; var t = rnd() * tot, j = 0; for (; j < n - 1; j++) { t -= d2[j]; if (t <= 0) break; } cen.push(px[j].l);
    }
    var asg = new Int32Array(n), sum;
    for (var it = 0; it < 12; it++) {
      sum = cen.map(function () { return { c: 0, l: [0, 0, 0], rgb: [0, 0, 0] }; });
      for (var p = 0; p < n; p++) {
        var best = 0, bd = Infinity; for (var q = 0; q < cen.length; q++) { var dd = dist(px[p].l, cen[q]); if (dd < bd) { bd = dd; best = q; } }
        asg[p] = best; var s = sum[best]; s.c++; for (var u = 0; u < 3; u++) { s.l[u] += px[p].l[u]; s.rgb[u] += px[p].rgb[u]; }
      }
      cen = cen.map(function (c, i) { var s = sum[i]; return s.c ? [s.l[0] / s.c, s.l[1] / s.c, s.l[2] / s.c] : c; });
    }
    return sum.filter(function (s) { return s.c; }).map(function (s) { return { n: s.c, rgb: s.rgb.map(function (v) { return v / s.c; }) }; });
  }
  function extract() {
    if (!cur) return;
    var k = Math.min(1, 110 / Math.max(cur.w, cur.h)), w = Math.max(1, Math.round(cur.w * k)), h = Math.max(1, Math.round(cur.h * k)), c = IT.canvas(w, h), x = c.getContext("2d");
    x.drawImage(cur.img, 0, 0, w, h); var d = x.getImageData(0, 0, w, h).data, px = [];
    for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 125) px.push({ rgb: [d[i], d[i + 1], d[i + 2]], l: lab(d[i], d[i + 1], d[i + 2]) });
    PT.free(c); if (!px.length) { PT.msg("عکس کاملاً شفاف است.", "err"); return; }
    var cl = kmeans(px, Math.min(IT.num("count", 6, 2, 12), px.length)); cl.sort(function (a, b) { return b.n - a.n; });
    pal = cl.map(function (c) { return { rgb: c.rgb.map(Math.round), share: c.n / px.length }; }); render();
  }
  function render() {
    var box = $("pal"); box.textContent = "";
    var list = pal.concat(picked ? [{ rgb: picked, share: null, pick: true }] : []);
    list.forEach(function (p) {
      var hex = IT.hex(p.rgb[0], p.rgb[1], p.rgb[2]), a = hsl(p.rgb[0], p.rgb[1], p.rgb[2]);
      var b = PT.el("button", { type: "button", "class": "sw", "aria-label": "کپی " + hex, "data-nogate": "", "data-noresume": "" }, [
        PT.el("span", { "class": "col", style: "background:" + hex }),
        PT.el("span", { "class": "tx" }, [PT.el("b", { text: hex }), PT.el("span", { text: "rgb(" + p.rgb.join(", ") + ")" }), PT.el("span", { text: "hsl(" + Math.round(a[0]) + ", " + Math.round(a[1] * 100) + "%, " + Math.round(a[2] * 100) + "%)" }),
          PT.el("em", { style: "font-style:normal;color:var(--muted)", text: nameOf(p.rgb[0], p.rgb[1], p.rgb[2]) + (p.pick ? " · رنگ انتخابی" : " · " + PT.fa(Math.max(1, Math.round(p.share * 100))) + "٪") })])]);
      b.addEventListener("click", function () { IT.copy(hex).then(function () { PT.msg("✅ " + hex + " کپی شد.", "ok"); }); });
      box.appendChild(b);
    });
    // ترکیب‌های خوانا برای اسلاید: رنگ‌های پالت به‌علاوه‌ی سفید و تیره، تضاد دست‌کم ۴٫۵
    var cols = pal.map(function (p) { return p.rgb; }).concat([[255, 255, 255], [17, 24, 39]]), pairs = [];
    cols.forEach(function (bg, i) {
      cols.forEach(function (fg, j) {
        if (i === j || (i >= pal.length && j >= pal.length)) return;
        var a = IT.lum(bg), b = IT.lum(fg), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (cr >= 4.5) pairs.push({ bg: IT.hex(bg[0], bg[1], bg[2]), fg: IT.hex(fg[0], fg[1], fg[2]), cr: cr });
      });
    });
    pairs.sort(function (a, b) { return b.cr - a.cr; });
    var pb = $("pairs"); pb.textContent = "";
    pairs.slice(0, 8).forEach(function (p) {
      var el = PT.el("button", { type: "button", "data-nogate": "", "data-noresume": "", "aria-label": "کپی رنگ‌ها", style: "background:" + p.bg + ";color:" + p.fg + ";border:1px solid #ccc;border-radius:10px;padding:10px 14px;font:inherit;cursor:pointer" }, [PT.el("b", { text: "عنوان اسلاید" }), PT.el("br"), PT.el("span", { dir: "ltr", style: "font-size:.75rem", text: p.fg + " / " + p.bg })]);
      el.onclick = function () { IT.copy("زمینه " + p.bg + " · نوشته " + p.fg).then(function () { PT.msg("✅ رنگ زمینه و نوشته کپی شد.", "ok"); }); };
      pb.appendChild(el);
    });
    var hexes = pal.map(function (p) { return IT.hex(p.rgb[0], p.rgb[1], p.rgb[2]); });
    $("code").value = ":root {\n" + hexes.map(function (h, i) { return "  --color-" + (i + 1) + ": " + h + ";"; }).join("\n") + "\n}\n\n/* " + hexes.join(", ") + " */";
  }
  cv.addEventListener("click", function (e) {
    if (!cur) return; var r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * cv.width / r.width), y = Math.floor((e.clientY - r.top) * cv.height / r.height);
    var d = cv.getContext("2d").getImageData(Math.max(0, Math.min(cv.width - 1, x)), Math.max(0, Math.min(cv.height - 1, y)), 1, 1).data; picked = [d[0], d[1], d[2]]; render();
  });
  $("count").addEventListener("change", extract);
  $("run").addEventListener("click", extract);
  $("cp-hex").addEventListener("click", function () { IT.copy(pal.map(function (p) { return IT.hex(p.rgb[0], p.rgb[1], p.rgb[2]); }).join(", ")).then(function () { PT.msg("✅ کدهای HEX کپی شد.", "ok"); }); });
  $("cp-css").addEventListener("click", function () { IT.copy($("code").value).then(function () { PT.msg("✅ کد CSS کپی شد.", "ok"); }); });
  $("cp-json").addEventListener("click", function () { IT.copy(JSON.stringify(pal.map(function (p) { return { hex: IT.hex(p.rgb[0], p.rgb[1], p.rgb[2]), rgb: p.rgb, share: Math.round(p.share * 1000) / 1000 }; }), null, 2)).then(function () { PT.msg("✅ JSON کپی شد.", "ok"); }); });
  $("dl-img").addEventListener("click", async function () {
    if (!pal.length) return; var W = 1200, H = 360, c = IT.canvas(W, H), x = c.getContext("2d"), n = pal.length, w = W / n;
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    pal.forEach(function (p, i) { var hex = IT.hex(p.rgb[0], p.rgb[1], p.rgb[2]); x.fillStyle = hex; x.fillRect(i * w, 0, w, 300); x.fillStyle = "#0f1b33"; x.font = "700 " + Math.min(26, w / 5) + "px Arial,sans-serif"; x.textAlign = "center"; x.fillText(hex, i * w + w / 2, 335); });
    var b = await IT.encode(c, "png"); PT.free(c); IT.save(b, "palette.png");
  });
})();
