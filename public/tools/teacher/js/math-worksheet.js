/* برگه‌ی تمرین چهار عمل اصلی، قابل چاپ، با پاسخ‌نامه. */
(function () {
  "use strict";
  // o: {ops:["+","−","×","÷"], max, count, negative, mulMax: بزرگ‌ترین عامل ضرب و مقسوم‌علیه}
  function make(o, rand) {
    var out = [];
    function int(a, b) { return a + rand(b - a + 1); }
    for (var i = 0; i < o.count; i++) {
      var op = o.ops[rand(o.ops.length)], a, b, r;
      if (op === "÷") { b = int(Math.min(2, o.max), Math.max(2, Math.min(o.max, o.mulMax || 12))); r = int(1, Math.max(1, Math.floor(o.max / b))); a = b * r; }
      else {
        var top = op === "×" && o.mulMax ? Math.min(o.max, o.mulMax) : o.max;
        a = int(1, top); b = int(1, top);
        if (op === "−" && !o.negative && b > a) { var t = a; a = b; b = t; }
        r = op === "+" ? a + b : op === "−" ? a - b : a * b;
      }
      out.push({ a: a, b: b, op: op, r: r });
    }
    return out;
  }
  PX.logic.math = { make: make };

  if (typeof document === "undefined" || !PX.$("sheet")) return;
  var $ = PX.$, seed = 0;
  function el(tag, attrs, kids) { return PX.el(tag, attrs, kids); }
  function num(v, fa) { var s = String(v).replace("-", "−"); return fa ? PX.fa(s) : s; }
  function options() {
    var ops = [["add", "+"], ["sub", "−"], ["mul", "×"], ["div", "÷"]].filter(function (x) { return $(x[0]).checked; }).map(function (x) { return x[1]; });
    return { ops: ops, max: Math.floor(TX.num($("max").value, 20)), count: Math.floor(TX.num($("count").value, 30)), mulMax: Math.floor(TX.num($("mulmax").value, 0)), negative: $("negative").checked };
  }
  // برگه و پاسخ‌نامه‌ی یک نسخه
  function build(o, code, label) {
    var cols = +$("cols").value, fa = $("fa").checked, vertical = $("layout").value === "v", missing = $("layout").value === "m";
    var list = make(o, TE.seeded(code)), title = ($("title").value.trim() || "برگه‌ی تمرین ریاضی") + label;
    function item(q, i, answers) {
      var n = el("span", { "class": "n", text: num(i + 1, fa) + ")" });
      if (vertical) return el("div", { "class": "v", dir: "ltr" }, [n, el("div", { text: num(q.a, fa) }), el("div", { "class": "b" }, [el("span", { text: q.op }), el("span", { text: num(q.b, fa) })]), el("div", { "class": "r", text: answers ? num(q.r, fa) : "" })]);
      if (missing) return el("div", { dir: "ltr" }, [n, num(q.a, fa) + " " + q.op + " ", el("span", { "class": "gap", text: answers ? num(q.b, fa) : "" }), " = " + num(q.r, fa)]);
      return el("div", { dir: "ltr" }, [n, num(q.a, fa) + " " + q.op + " " + num(q.b, fa) + " = " + (answers ? num(q.r, fa) : "")]);
    }
    function grid(answers) { return el("div", { "class": "ws", style: "grid-template-columns:repeat(" + cols + ",minmax(0,1fr))" }, list.map(function (q, i) { return item(q, i, answers); })); }
    var tag = "کد برگه: " + num(code, fa);
    return {
      sheet: [el("h3", { text: title }), el("div", { "class": "meta" }, [el("span", { text: "نام: ……………………" }), el("span", { text: "کلاس: …………" }), el("span", { text: "تاریخ: …………" }), el("span", { text: tag })]), grid(false)],
      key: [el("h3", { text: "پاسخ‌نامه — " + title }), el("p", { text: tag }), grid(true)],
    };
  }
  function valid(o) {
    if (!o.ops.length) return "دست‌کم یک عمل را انتخاب کن.";
    if (!(o.max >= 2 && o.max <= 10000) || !(o.count >= 1 && o.count <= 200)) return "بزرگ‌ترین عدد باید ۲ تا ۱۰۰۰۰ و تعداد سؤال ۱ تا ۲۰۰ باشد.";
    return "";
  }
  function go() {
    var o = options(), sheet = $("sheet"), key = $("key"); sheet.textContent = key.textContent = ""; key.hidden = true;
    var err = valid(o); if (err) return PX.msg(err, "err");
    PX.msg("");
    var p = build(o, seed, "");
    p.sheet.forEach(function (x) { sheet.appendChild(x); });
    if ($("answers").checked) { key.hidden = false; p.key.forEach(function (x) { key.appendChild(x); }); }
  }
  function fresh() { seed = 1000 + TE.rand(9000); $("seed").value = seed; go(); }
  $("new").onclick = fresh;
  $("print").onclick = function () {
    var o = options(); if (valid(o) || !$("sheet").firstChild) return;
    var k = Math.min(40, Math.max(1, Math.floor(TX.num($("versions").value, 1)))), sheets = [], keys = [];
    for (var i = 0; i < k; i++) {
      var p = build(o, seed + i, k > 1 ? " — نسخه‌ی " + PX.fa(i + 1) : "");
      sheets.push(el("div", { "class": "sheet" }, p.sheet)); if ($("answers").checked) keys.push(el("div", { "class": "sheet" }, p.key));
    }
    TE.print(sheets.concat(keys));
  };
  // پیشنهادِ تقریبیِ عمل‌ها و اندازه‌ی عدد برای هر پایه
  var GRADES = { 1: [["add", "sub"], 20, 10], 2: [["add", "sub"], 100, 10], 3: [["add", "sub", "mul"], 100, 10], 4: [["add", "sub", "mul", "div"], 1000, 10], 5: [["add", "sub", "mul", "div"], 10000, 25], 6: [["add", "sub", "mul", "div"], 10000, 100] };
  $("grade").addEventListener("change", function () {
    var g = GRADES[$("grade").value]; if (!g) return;
    ["add", "sub", "mul", "div"].forEach(function (k) { $(k).checked = g[0].indexOf(k) >= 0; $(k).dispatchEvent(new Event("change", { bubbles: true })); });
    $("max").value = g[1]; $("mulmax").value = g[2]; PX.fire($("max")); PX.fire($("mulmax")); go();
  });
  $("layout").addEventListener("change", go);
  TX.persist("math", ["title", "max", "mulmax", "layout", "versions", "grade", "count", "cols", "add", "sub", "mul", "div", "negative", "fa", "answers"]);
  PX.watch(["title", "max", "mulmax", "layout", "versions", "grade", "count", "cols", "add", "sub", "mul", "div", "negative", "fa", "answers"], go, 200);
  $("seed").addEventListener("input", function () { var v = Math.floor(TX.num($("seed").value, 0)); if (v > 0) { seed = v; go(); } });
  fresh();
})();
