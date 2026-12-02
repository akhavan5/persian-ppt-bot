/* تبدیل CSV (یا TSV و داده‌ی کپی‌شده از اکسل) به جدول Markdown: تشخیص خودکار جداکننده، گیومه و خط جدید داخل سلول، هم‌ترازی ستون، مرتب‌سازی عرض ستون‌ها و تبدیل ارقام. */
(function () {
  "use strict";
  var DELIMS = [",", ";", "\t", "|"];
  function detect(text) {
    var best = ",", bn = -1;
    var first = text.split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 5).join("\n");
    DELIMS.forEach(function (d) { var n = 0, q = false; for (var i = 0; i < first.length; i++) { var c = first[i]; if (c === "\"") q = !q; else if (c === d && !q) n++; } if (n > bn) { bn = n; best = d; } });
    return best;
  }
  function parse(text, d) {
    var rows = [], row = [], cell = "", q = false, i = 0, c;
    text = text.replace(/^\uFEFF/, "");
    for (; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === "\"") { if (text[i + 1] === "\"") { cell += "\""; i++; } else q = false; } else cell += c; }
      else if (c === "\"" && cell === "") q = true;
      else if (c === d) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || (r[0] || "").trim() !== ""; });
  }
  var NUMRE = /^[-+−]?[\d۰-۹٠-٩][\d۰-۹٠-٩,٬.٫\/]*%?$/;
  function conv(s, digits) { return digits === "fa" ? s.replace(/\d/g, function (x) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+x); }) : digits === "en" ? PX.en(s) : s; }
  // o: {delim: auto|,|;|\t|\||، , header, align: none|auto|left|center|right, pad, trim, digits: keep|fa|en}
  function toMd(text, o) {
    if (!text.trim()) return { md: "", rows: [], cols: 0, delim: "," };
    var d = o.delim === "auto" ? detect(text) : o.delim, rows = parse(text, d);
    if (!rows.length) return { md: "", rows: [], cols: 0, delim: d };
    var cols = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    rows = rows.map(function (r) {
      var x = r.slice(); while (x.length < cols) x.push("");
      return x.map(function (c) { c = o.trim ? c.trim() : c; c = conv(c, o.digits); return c.replace(/\r\n?|\n/g, "<br>").replace(/\|/g, "\\|"); });
    });
    var head, body;
    if (o.header) { head = rows[0]; body = rows.slice(1); } else { head = []; for (var k = 0; k < cols; k++) head.push("ستون " + PX.fa(k + 1)); body = rows; }
    var al = [], j;
    for (j = 0; j < cols; j++) {
      var a = o.align;
      if (a === "auto") { var vals = body.map(function (r) { return r[j]; }).filter(function (v) { return v.trim(); }); a = vals.length && vals.every(function (v) { return NUMRE.test(v.trim()); }) ? "right" : "none"; }
      al.push(a);
    }
    var w = [], len = function (s) { return Array.from(s).length; };
    for (j = 0; j < cols; j++) { var m = 3; if (o.pad) [head].concat(body).forEach(function (r) { m = Math.max(m, len(r[j])); }); w.push(m); }
    var pad = function (s, n) { return o.pad ? s + new Array(Math.max(0, n - len(s)) + 1).join(" ") : s; };
    var line = function (r) { return "| " + r.map(function (c, i) { return pad(c, w[i]); }).join(" | ") + " |"; };
    var sep = "| " + al.map(function (a, i) {
      var n = o.pad ? w[i] : 3, dash = function (x) { return new Array(Math.max(1, x) + 1).join("-"); };
      return a === "left" ? ":" + dash(n - 1) : a === "right" ? dash(n - 1) + ":" : a === "center" ? ":" + dash(n - 2) + ":" : dash(n);
    }).join(" | ") + " |";
    return { md: [line(head), sep].concat(body.map(line)).join("\n"), rows: [head].concat(body), cols: cols, delim: d, header: o.header, bodyN: body.length };
  }
  PX.logic.csv = { toMd: toMd, parse: parse, detect: detect };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, NAMES = { ",": "کاما (,)", ";": "نقطه‌ویرگول (;)", "\t": "تب (Tab)", "|": "خط عمودی (|)" };
  var SAMPLE = "نام,شهر,امتیاز\nسارا,تهران,۱۸٫۵\nعلی,\"شیراز, فارس\",۱۷\nمریم,اصفهان,۱۹";
  function preview(r, hdr) {
    var box = $("prev"); box.textContent = "";
    if (!r.rows.length) return;
    var th = PX.el("tr", {}, r.rows[0].map(function (c) { return PX.el("th", { text: c.replace(/<br>/g, " ").replace(/\\\|/g, "|") }); }));
    var tb = r.rows.slice(1).map(function (x) { return PX.el("tr", {}, x.map(function (c) { return PX.el("td", { text: c.replace(/<br>/g, " ").replace(/\\\|/g, "|") }); })); });
    box.appendChild(PX.el("table", {}, [PX.el("thead", {}, [th]), PX.el("tbody", {}, tb.slice(0, 50))]));
    if (tb.length > 50) box.appendChild(PX.el("p", { "class": "muted", text: "پیش‌نمایش فقط ۵۰ سطر اول است؛ خروجی کامل در کادر بالاست." }));
  }
  function go() {
    var o = { delim: $("delim").value, header: $("hdr").checked, align: $("align").value, pad: $("pad").checked, trim: $("trim").checked, digits: $("dig").value };
    var r = toMd($("src").value, o); $("dst").value = r.md; PX.msg("");
    if (r.rows.length) PX.stats("stat", [["ستون", PX.fa(r.cols)], ["سطر داده", PX.fa(o.header ? r.rows.length - 1 : r.rows.length)], ["جداکننده‌ی تشخیص‌داده‌شده", NAMES[r.delim] || r.delim]]); else PX.stats("stat", []);
    preview(r, o.header);
  }
  PX.watch(["src", "delim", "hdr", "align", "pad", "trim", "dig"], go, 120);
  PX.std({ file: "table.md", mime: "text/markdown", sample: SAMPLE, clear: function () { $("dst").value = ""; $("prev").textContent = ""; } });
  go();
})();
