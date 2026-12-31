(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa, results = [], fileBuf = null, token = 0;
  function hex(b) { return Array.prototype.map.call(b, function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join(""); }
  function uuid(v7) {
    var b = crypto.getRandomValues(new Uint8Array(16));
    if (v7) { var t = Date.now(); for (var i = 5; i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); } }
    b[6] = (b[6] & 15) | (v7 ? 0x70 : 0x40); b[8] = (b[8] & 63) | 128;
    var h = hex(b); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function md5(d) {
    var n = d.length, len = ((n + 8 >> 6) + 1) * 64, buf = new Uint8Array(len), i, v = new DataView(buf.buffer);
    buf.set(d); buf[n] = 128; v.setUint32(len - 8, (n * 8) >>> 0, true); v.setUint32(len - 4, Math.floor(n / 536870912), true);
    var S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], K = [];
    for (i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476, M = new Int32Array(16);
    for (var o = 0; o < len; o += 64) {
      for (i = 0; i < 16; i++) M[i] = v.getInt32(o + i * 4, true);
      var A = a0, B = b0, C = c0, D = d0;
      for (i = 0; i < 64; i++) {
        var F, g, r = i >> 4;
        if (r === 0) { F = (B & C) | (~B & D); g = i; } else if (r === 1) { F = (D & B) | (~D & C); g = (5 * i + 1) & 15; } else if (r === 2) { F = B ^ C ^ D; g = (3 * i + 5) & 15; } else { F = C ^ (B | ~D); g = (7 * i) & 15; }
        var x = (A + F + K[i] + M[g]) | 0, s = S[r * 4 + (i & 3)];
        A = D; D = C; C = B; B = (B + ((x << s) | (x >>> (32 - s)))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var out = new Uint8Array(16), ov = new DataView(out.buffer);
    [a0, b0, c0, d0].forEach(function (w, j) { ov.setInt32(j * 4, w, true); });
    return hex(out);
  }
  var ALG = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
  function digest(data, secret) {
    if (!secret) return Promise.all(ALG.map(function (a) { return crypto.subtle.digest(a, data).then(function (h) { return [a, hex(new Uint8Array(h))]; }); })).then(function (l) { return [["MD5", md5(new Uint8Array(data))]].concat(l); });
    return Promise.all(ALG.map(function (a) { return crypto.subtle.importKey("raw", V.utf8(secret), { name: "HMAC", hash: a }, false, ["sign"]).then(function (k) { return crypto.subtle.sign("HMAC", k, data); }).then(function (h) { return ["HMAC-" + a, hex(new Uint8Array(h))]; }); }));
  }
  function compare() {
    var want = $("expect").value.trim().toLowerCase().split(/\s+/)[0] || "";
    if (!want || !results.length) return V.note("cmp", "");
    var hit = results.filter(function (r) { return r[1] === want; })[0];
    V.note("cmp", hit ? "✓ با " + hit[0] + " یکسان است." : "✗ با هیچ‌کدام از هش‌ها یکسان نیست.", hit ? "good" : "bad");
  }
  function show() {
    var box = $("hashes"); box.textContent = "";
    results.forEach(function (r) {
      var b = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", text: "کپی" }); b.onclick = function () { PX.copy(r[1]); };
      box.appendChild(PX.el("div", { "class": "hrow" }, [PX.el("b", { text: r[0] }), PX.el("code", { text: r[1] }), b]));
    });
    compare();
  }
  function hash() {
    var my = ++token, data = fileBuf || V.utf8($("text").value);
    if (!fileBuf && !$("text").value) { results = []; return show(); }
    digest(data, $("secret").value).then(function (l) { if (my === token) { results = l; show(); } }, function () { V.note("cmp", "محاسبه‌ی هش در این مرورگر ممکن نشد (HTTPS لازم است).", "bad"); });
  }
  function gen() {
    var n = Math.min(1000, Math.max(1, +PX.en($("count").value) || 1)), v7 = $("ver").value === "7", l = [];
    for (var i = 0; i < n; i++) l.push(uuid(v7));
    if (v7) l.sort();
    var t = l.join("\n"); if ($("upper").checked) t = t.toUpperCase(); if ($("nodash").checked) t = t.replace(/-/g, "");
    $("uuids").value = t;
  }
  V.on("gen", gen); PX.watch(["ver", "count", "upper", "nodash"], gen, 200);
  V.copy("ucp", "uuids"); V.dl("udl", "uuids", "uuid.txt");
  PX.watch(["text", "secret"], function () { if ($("text").value) { fileBuf = null; $("file").value = ""; V.note("finfo", ""); } hash(); }, 250);
  PX.watch(["expect"], compare, 150);
  $("file").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 300 * 1048576) return V.note("finfo", "فایل بزرگ‌تر از ۳۰۰ مگابایت است.", "bad");
    V.note("finfo", "در حال محاسبه…");
    f.arrayBuffer().then(function (b) { $("text").value = ""; fileBuf = b; V.note("finfo", f.name + " — " + V.size(f.size), "good"); hash(); });
  });
  PX.logic.md5 = md5;
  gen();
})();
