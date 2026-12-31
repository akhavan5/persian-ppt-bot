(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa, ops = [];
  // الگوریتم Myers: فهرست [نوع، اندیس الف، اندیس ب]؛ 0 یکسان، -1 حذف، 1 اضافه
  function diff(a, b) {
    var pre = 0, n = a.length, m = b.length, out = [], i;
    while (pre < n && pre < m && a[pre] === b[pre]) pre++;
    while (n > pre && m > pre && a[n - 1] === b[m - 1]) { n--; m--; }
    for (i = 0; i < pre; i++) out.push([0, i, i]);
    var A = a.slice(pre, n), B = b.slice(pre, m), N = A.length, M = B.length, max = N + M, mid = [];
    if (!N) for (i = 0; i < M; i++) mid.push([1, pre, pre + i]);
    else if (!M) for (i = 0; i < N; i++) mid.push([-1, pre + i, pre]);
    else {
      var v = {}, trace = [], d, k, x, y, done = false, LIM = 4000;
      v[1] = 0;
      for (d = 0; d <= max && !done; d++) {
        if (d > LIM) return null;
        var snap = {};
        for (k = -d; k <= d; k += 2) {
          x = k === -d || (k !== d && v[k - 1] < v[k + 1]) ? v[k + 1] : v[k - 1] + 1; y = x - k;
          while (x < N && y < M && A[x] === B[y]) { x++; y++; }
          v[k] = x; snap[k] = x;
          if (x >= N && y >= M) { done = true; break; }
        }
        trace.push(snap);
      }
      x = N; y = M;
      for (d = trace.length - 1; d > 0; d--) {
        var p = trace[d - 1]; k = x - y;
        var pk = k === -d || (k !== d && p[k - 1] < p[k + 1]) ? k + 1 : k - 1, px = p[pk], py = px - pk;
        while (x > px && y > py && A[x - 1] === B[y - 1]) { x--; y--; mid.push([0, pre + x, pre + y]); }
        if (x === px) { y--; mid.push([1, pre + x, pre + y]); } else { x--; mid.push([-1, pre + x, pre + y]); }
        x = px; y = py;
      }
      while (x > 0 && y > 0) { x--; y--; mid.push([0, pre + x, pre + y]); }
      mid.reverse();
    }
    out = out.concat(mid);
    for (i = 0; i < a.length - n; i++) out.push([0, n + i, m + i]);
    return out;
  }
  PX.logic.diff = diff;
  function key(s) {
    if ($("fa").checked) s = s.replace(/ي|ى/g, "ی").replace(/ك/g, "ک").replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); });
    if ($("zw").checked) s = s.replace(/\u200c/g, " ");
    if ($("sp").checked) s = s.replace(/\s+/g, " ").trim();
    if ($("cs").checked) s = s.toLowerCase();
    return s;
  }
  function split(t) { return t ? t.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n") : []; }
  function words(s) { return s.match(/\s+|[\p{L}\p{M}\p{N}\u200c]+|[^\s]/gu) || []; }
  function inline(cls, a, b) {
    var w1 = words(a), w2 = words(b), d = diff(w1.map(key), w2.map(key)), box = PX.el("span", {});
    if (!d) { box.textContent = cls === "del" ? a : b; return box; }
    d.forEach(function (o) {
      if (o[0] === 0) box.appendChild(document.createTextNode(cls === "del" ? w1[o[1]] : w2[o[2]]));
      else if (o[0] === -1 && cls === "del") box.appendChild(PX.el("del", { text: w1[o[1]] }));
      else if (o[0] === 1 && cls === "ins") box.appendChild(PX.el("ins", { text: w2[o[2]] }));
    });
    return box;
  }
  function line(cls, no, content) { return PX.el("div", { "class": "dl " + cls }, [PX.el("span", { "class": "no", text: no }), PX.el("span", { "class": "tx", dir: "auto" }, [typeof content === "string" ? document.createTextNode(content || " ") : content])]); }
  var A = [], B = [];
  function render() {
    var box = $("out"); box.textContent = ""; ops = [];
    A = split($("a").value); B = split($("b").value);
    if (!A.length && !B.length) return V.note("state", "");
    ops = diff(A.map(key), B.map(key));
    if (!ops) { ops = []; return V.note("state", "تفاوت دو متن خیلی زیاد است؛ بخش کوچک‌تری را مقایسه کن.", "bad"); }
    var add = 0, del = 0, i = 0, only = $("only").checked, skipped = 0;
    ops.forEach(function (o) { if (o[0] === 1) add++; else if (o[0] === -1) del++; });
    V.note("state", add || del ? fa(del) + " خط حذف و " + fa(add) + " خط اضافه" : "دو متن (با تنظیم‌های فعلی) یکسان‌اند ✓", add || del ? "warn" : "good");
    function flush() { if (skipped) { box.appendChild(PX.el("div", { "class": "dl gap", text: "… " + fa(skipped) + " خط یکسان …" })); skipped = 0; } }
    while (i < ops.length && box.childNodes.length < 3000) {
      if (ops[i][0] === 0) {
        var near = !only || [i - 2, i - 1, i + 1, i + 2].some(function (j) { return ops[j] && ops[j][0]; });
        if (near) { flush(); box.appendChild(line("", fa(ops[i][2] + 1), B[ops[i][2]])); } else skipped++;
        i++; continue;
      }
      flush();
      var ds = [], is = [];
      while (i < ops.length && ops[i][0]) { (ops[i][0] < 0 ? ds : is).push(ops[i]); i++; }
      ds.forEach(function (o, j) { box.appendChild(line("del", fa(o[1] + 1), is[j] ? inline("del", A[o[1]], B[is[j][2]]) : A[o[1]])); });
      is.forEach(function (o, j) { box.appendChild(line("ins", fa(o[2] + 1), ds[j] ? inline("ins", A[ds[j][1]], B[o[2]]) : B[o[2]])); });
    }
    flush();
    if (i < ops.length) box.appendChild(PX.el("div", { "class": "dl gap", text: "فقط بخش اول نمایش داده شد؛ فایل تفاوت کامل است." }));
  }
  function patch() { return ["--- a.txt", "+++ b.txt", "@@ -" + (A.length ? 1 : 0) + "," + A.length + " +" + (B.length ? 1 : 0) + "," + B.length + " @@"].concat(ops.map(function (o) { return o[0] < 0 ? "-" + A[o[1]] : o[0] > 0 ? "+" + B[o[2]] : " " + A[o[1]]; })).join("\n") + "\n"; }
  PX.watch(["a", "b", "fa", "zw", "sp", "cs", "only"], render, 350);
  V.on("swap", function () { var t = $("a").value; $("a").value = $("b").value; $("b").value = t; render(); });
  V.on("clr", function () { $("a").value = $("b").value = ""; render(); });
  V.on("dl", function () { ops.length ? PX.download("changes.diff", patch()) : PX.msg("اول دو متن را وارد کن.", "err"); });
  V.on("print", function () { ops.length ? window.print() : PX.msg("اول دو متن را وارد کن.", "err"); });
  ["a", "b"].forEach(function (id) { $("file" + id).addEventListener("change", function () { var f = this.files[0]; if (f) f.text().then(function (t) { $(id).value = t; render(); }); }); });
})();
