/* برگه‌ی تمرین چهار عمل اصلی، قابل چاپ، با پاسخ‌نامه. */
(function () {
  "use strict";
  // o: {ops:["+","−","×","÷"], max, count, negative}
  function make(o, rand) {
    var out = [];
    function int(a, b) { return a + rand(b - a + 1); }
    for (var i = 0; i < o.count; i++) {
      var op = o.ops[rand(o.ops.length)], a, b, r;
      if (op === "÷") { b = int(Math.min(2, o.max), Math.max(2, Math.min(o.max, 12))); r = int(1, Math.max(1, Math.floor(o.max / b))); a = b * r; }
      else {
        a = int(1, o.max); b = int(1, o.max);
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
  function go() {
    var ops = [["add", "+"], ["sub", "−"], ["mul", "×"], ["div", "÷"]].filter(function (x) { return $(x[0]).checked; }).map(function (x) { return x[1]; });
    var max = Math.floor(TX.num($("max").value, 20)), count = Math.floor(TX.num($("count").value, 30)), cols = +$("cols").value, fa = $("fa").checked;
    var sheet = $("sheet"), key = $("key"); sheet.textContent = key.textContent = ""; key.hidden = true;
    if (!ops.length) return PX.msg("دست‌کم یک عمل را انتخاب کن.", "err");
    if (!(max >= 2 && max <= 10000) || !(count >= 1 && count <= 200)) return PX.msg("بزرگ‌ترین عدد باید ۲ تا ۱۰۰۰۰ و تعداد سؤال ۱ تا ۲۰۰ باشد.", "err");
    PX.msg("");
    var list = make({ ops: ops, max: max, count: count, negative: $("negative").checked }, TE.seeded(seed));
    var code = "کد برگه: " + PX.fa(seed);
    function grid(answers) {
      return el("div", { "class": "ws", style: "grid-template-columns:repeat(" + cols + ",minmax(0,1fr))" }, list.map(function (q, i) {
        return el("div", { dir: "ltr" }, [el("span", { "class": "n", text: num(i + 1, fa) + ")" }), num(q.a, fa) + " " + q.op + " " + num(q.b, fa) + " = " + (answers ? num(q.r, fa) : "")]);
      }));
    }
    var title = $("title").value.trim() || "برگه‌ی تمرین ریاضی";
    sheet.append(el("h3", { text: title }), el("div", { "class": "meta" }, [el("span", { text: "نام: ……………………" }), el("span", { text: "کلاس: …………" }), el("span", { text: "تاریخ: …………" }), el("span", { text: code })]), grid(false));
    if ($("answers").checked) { key.hidden = false; key.append(el("h3", { text: "پاسخ‌نامه — " + title }), el("p", { text: code }), grid(true)); }
  }
  function fresh() { seed = 1000 + TE.rand(9000); $("seed").value = seed; go(); }
  $("new").onclick = fresh;
  $("print").onclick = function () { if ($("sheet").firstChild) TE.print($("answers").checked ? [$("sheet"), $("key")] : [$("sheet")]); };
  TX.persist("math", ["title", "max", "count", "cols", "add", "sub", "mul", "div", "negative", "fa", "answers"]);
  PX.watch(["title", "max", "count", "cols", "add", "sub", "mul", "div", "negative", "fa", "answers"], go, 200);
  $("seed").addEventListener("input", function () { var v = Math.floor(TX.num($("seed").value, 0)); if (v > 0) { seed = v; go(); } });
  fresh();
})();
