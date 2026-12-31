(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa, cv = $("cv"), g = cv.getContext("2d"), seed = 7;
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function colors() { return ["c1", "c2", "c3", "c4"].slice(0, +$("n").value).map(function (i) { return $(i).value; }); }
  function size() {
    if ($("size").value !== "custom") return $("size").value.split("x").map(Number);
    return ["w", "h"].map(function (i) { return Math.max(16, Math.min(6000, Math.round(+PX.en($(i).value)) || 1000)); });
  }
  function render(ctx, W, H) {
    var c = colors(), type = $("type").value, ang = +$("angle").value;
    if (type === "linear") { ctx.fillStyle = M.linear(ctx, W, H, ang, c); ctx.fillRect(0, 0, W, H); }
    else if (type === "radial") { var gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2); c.forEach(function (x, i) { gr.addColorStop(i / (c.length - 1), x); }); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    else {
      var r = rng(seed);
      ctx.fillStyle = c[0]; ctx.fillRect(0, 0, W, H);
      for (var i = 0; i < c.length * 2; i++) {
        var col = c[(i + 1) % c.length], x = r() * W, y = r() * H, rad = (0.35 + r() * 0.45) * Math.max(W, H), q = ctx.createRadialGradient(x, y, 0, x, y, rad);
        q.addColorStop(0, col); q.addColorStop(1, col + "00"); ctx.fillStyle = q; ctx.fillRect(0, 0, W, H);
      }
    }
    var noise = +$("noise").value;
    if (noise) {
      var d = ctx.getImageData(0, 0, W, H), a = d.data, n = rng(seed + 1);
      for (var p = 0; p < a.length; p += 4) { var v = (n() - 0.5) * noise * 2; a[p] += v; a[p + 1] += v; a[p + 2] += v; }
      ctx.putImageData(d, 0, 0);
    }
  }
  function draw() {
    var s = size(), k = Math.min(1, 900 / Math.max(s[0], s[1]));
    cv.width = Math.round(s[0] * k); cv.height = Math.round(s[1] * k);
    render(g, cv.width, cv.height);
    $("custom").hidden = $("size").value !== "custom";
    var c = colors(), type = $("type").value;
    $("css").value = type === "linear" ? "background: linear-gradient(" + $("angle").value + "deg, " + c.join(", ") + ");" : type === "radial" ? "background: radial-gradient(circle farthest-corner at center, " + c.join(", ") + ");" : "";
    $("cssbox").hidden = type === "mesh";
    ["c3", "c4"].forEach(function (i, j) { $(i).parentNode.hidden = +$("n").value < j + 3; });
    M.note("state", "خروجی " + fa(s[0]) + "×" + fa(s[1]) + " پیکسل");
  }
  PX.watch(["type", "n", "c1", "c2", "c3", "c4", "angle", "size", "w", "h", "noise"], draw, 80);
  M.on("rand", function () {
    var h = Math.random() * 360;
    ["c1", "c2", "c3", "c4"].forEach(function (id, i) {
      var hh = (h + i * (25 + Math.random() * 40)) % 360, s = 0.6 + Math.random() * 0.3, l = 0.35 + Math.random() * 0.35, a = s * Math.min(l, 1 - l);
      var f = function (n) { var k = (n + hh / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
      $(id).value = M.hex(f(0), f(8), f(4)).toLowerCase();
    });
    seed = 1 + Math.floor(Math.random() * 100000); $("angle").value = Math.floor(Math.random() * 360); draw();
  });
  M.on("dl", function () {
    var s = size(), c = document.createElement("canvas"); c.width = s[0]; c.height = s[1];
    render(c.getContext("2d"), s[0], s[1]); M.png(c, "background-" + s[0] + "x" + s[1] + ".png");
  });
  M.on("cp", function () { PX.copy($("css").value); });
  draw();
})();
