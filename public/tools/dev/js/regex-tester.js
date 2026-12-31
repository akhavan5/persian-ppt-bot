(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa, worker = null, timer = 0, last = [];
  var PRE = {
    mobile: ["^(?:\\+98|0098|0)?9\\d{9}$", "gm", "09121234567\n+989351234567\n9121234567\n0912123456"],
    fa: ["^[\\u0621-\\u063A\\u0641-\\u064A\\u067E\\u0686\\u0698\\u06A9\\u06AF\\u06CC\\u200C ]+$", "gm", "علی رضایی\nمی‌شود\nAli\nعلی۱"],
    digits: ["[۰-۹٠-٩]+", "g", "سال ۱۴۰۵ و ٢٠٢٦ و 2026"],
    email: ["[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+", "g", "تماس: info@example.ir و sales@test.co.ir"],
    date: ["(?<year>1[34]\\d\\d)/(?<month>0[1-9]|1[0-2])/(?<day>0[1-9]|[12]\\d|3[01])", "g", "از 1405/01/15 تا 1405/12/29"],
    postal: ["^(?!(\\d)\\1{9})[13-9]{4}[1346-9][013-9]{5}$", "gm", "1193653471\n1111111111"]
  };
  function flags() { return ["g", "i", "m", "s", "u"].filter(function (f) { return $("f" + f).checked; }).join(""); }
  function stop() { if (worker) { worker.terminate(); worker = null; } clearTimeout(timer); }
  function show(r, text) {
    var box = $("hl"), res = $("out"); box.textContent = ""; res.textContent = ""; $("dst").value = r.rep == null ? "" : r.rep; last = r.list || [];
    if (r.error) { box.textContent = text; return V.note("state", "الگو نامعتبر است: " + r.error, "bad"); }
    var pos = 0;
    r.list.forEach(function (m) {
      if (m.i < pos) return;
      box.appendChild(document.createTextNode(text.slice(pos, m.i)));
      box.appendChild(PX.el("mark", m.v === "" ? { "class": "empty" } : { text: m.v }));
      pos = m.i + m.v.length;
    });
    box.appendChild(document.createTextNode(text.slice(pos)));
    V.note("state", r.total ? fa(r.total) + " تطبیق" : "تطبیقی پیدا نشد.", r.total ? "good" : "warn");
    if (r.list.length) res.appendChild(PX.el("div", { "class": "tablewrap scroll" }, [PX.el("table", {}, [PX.el("thead", {}, [PX.el("tr", {}, ["#", "تطبیق", "گروه‌ها", "جایگاه"].map(function (h) { return PX.el("th", { text: h }); }))]),
      PX.el("tbody", {}, r.list.slice(0, 200).map(function (m, i) {
        var g = m.n ? Object.keys(m.n).map(function (k) { return k + "=" + (m.n[k] == null ? "" : m.n[k]); }) : m.g.map(function (v, j) { return "$" + (j + 1) + "=" + (v == null ? "" : v); });
        return PX.el("tr", {}, [PX.el("td", { text: fa(i + 1) }), PX.el("td", { text: m.v, dir: "auto" }), PX.el("td", { text: g.join("  |  "), dir: "auto" }), PX.el("td", { text: fa(m.i) })]);
      }))])]));
  }
  function run() {
    stop();
    var pattern = $("pattern").value, text = $("src").value;
    if (!pattern) { $("hl").textContent = text; $("out").textContent = ""; $("dst").value = ""; last = []; return V.note("state", ""); }
    worker = new Worker("/tools/dev/js/regex-worker.js");
    worker.onmessage = function (e) { clearTimeout(timer); show(e.data, text); stop(); };
    timer = setTimeout(function () { stop(); $("hl").textContent = text; $("out").textContent = ""; $("dst").value = ""; last = []; V.note("state", "اجرا بیش از ۳ ثانیه طول کشید و متوقف شد؛ الگو احتمالاً پس‌گرد فاجعه‌بار دارد (مثل (a+)+).", "bad"); }, 3000);
    worker.postMessage({ pattern: pattern, flags: flags(), text: text, replace: $("useRep").checked ? $("rep").value : null });
  }
  PX.watch(["pattern", "src", "rep", "useRep", "fg", "fi", "fm", "fs", "fu"], run, 250);
  $("preset").addEventListener("change", function () { var p = PRE[this.value]; if (!p) return; $("pattern").value = p[0]; ["g", "i", "m", "s", "u"].forEach(function (f) { $("f" + f).checked = p[1].indexOf(f) >= 0; }); $("src").value = p[2]; run(); });
  V.on("cpm", function () { last.length ? PX.copy(last.map(function (m) { return m.v; }).join("\n")) : PX.msg("تطبیقی نیست.", "err"); });
  V.on("cpp", function () { $("pattern").value ? PX.copy("/" + $("pattern").value.replace(/(\\.)|\//g, function (m, esc) { return esc || "\\/"; }) + "/" + flags()) : PX.msg("الگو خالی است.", "err"); });
  V.copy("cp", "dst");
})();
