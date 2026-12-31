(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa;
  function parseCSV(t, d) {
    var rows = [], row = [], cell = "", q = false, i, c;
    for (i = 0; i < t.length; i++) {
      c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === "") q = true;
      else if (c === d) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (q) throw new Error("یک علامت نقل‌قول (\") بسته نشده است.");
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || r[0] !== ""; });
  }
  function sniff(t) { var line = t.split(/\r?\n/)[0].replace(/"[^"]*"/g, ""), best = ",", n = 0; [",", ";", "\t", "|"].forEach(function (d) { var k = line.split(d).length - 1; if (k > n) { n = k; best = d; } }); return best; }
  function guess(v) {
    if (v === "true") return true; if (v === "false") return false; if (v === "null") return null;
    // صفر ابتدایی (موبایل، کد ملی) و عددهای بزرگ متن می‌مانند
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v) && v.replace(/[-.]/g, "").length <= 15) return Number(v);
    return v;
  }
  function fromCSV(t) {
    var rows = parseCSV(t, sniff(t));
    if (!rows.length) return [];
    var seen = Object.create(null), head = rows[0].map(function (h, i) { h = h.trim() || "column" + (i + 1); if (seen[h]) h += "_" + (++seen[h]); else seen[h] = 1; return h; }), extra = 0;
    var out = rows.slice(1).map(function (r) {
      var o = Object.create(null);
      head.forEach(function (h, i) { var v = r[i] === undefined ? "" : r[i]; o[h] = $("types").checked ? guess(v) : v; });
      if (r.length > head.length) extra++;
      return o;
    });
    if (extra) throw new Error(fa(extra) + " سطر ستون بیشتری از سرستون دارد؛ جداکننده یا نقل‌قول‌ها را بررسی کن.");
    return out;
  }
  function flat(o, pre, into) {
    if (o !== null && typeof o === "object" && Object.keys(o).length) Object.keys(o).forEach(function (k) { flat(o[k], pre ? pre + "." + k : k, into); });
    else into[pre || "value"] = o !== null && typeof o === "object" ? (Array.isArray(o) ? "[]" : "{}") : o;
    return into;
  }
  function toCSV(data) {
    // اگر ریشه یک شیء با تنها یک آرایه‌ی درونی است، همان آرایه جدول می‌شود
    var x = data;
    while (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === 1) { var v = x[Object.keys(x)[0]]; if (v && typeof v === "object") x = v; else break; }
    var list = Array.isArray(x) ? x : [x], head = [], seen = Object.create(null);
    var rows = list.map(function (it) { var f = flat(it, "", Object.create(null)); Object.keys(f).forEach(function (k) { if (!seen[k]) { seen[k] = 1; head.push(k); } }); return f; });
    var d = $("delim").value === "t" ? "\t" : $("delim").value;
    function cell(v) {
      v = v === undefined || v === null ? "" : String(v);
      if ($("guard").checked && /^([=@\t\r]|[+\-](?![\d.]+$))/.test(v)) v = "'" + v;
      return v.indexOf(d) >= 0 || /["\r\n]|^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }
    return [head].concat(rows.map(function (r) { return head.map(function (h) { return r[h]; }); })).map(function (r) { return r.map(cell).join(d); }).join("\r\n");
  }
  function fromXML(t) {
    var doc = new DOMParser().parseFromString(t, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("XML معتبر نیست: " + doc.getElementsByTagName("parsererror")[0].textContent.replace(/\s+/g, " ").slice(0, 200));
    function walk(el, depth) {
      if (depth > 200) throw new Error("تودرتویی بیش از حد");
      var o = Object.create(null), text = "", kids = 0;
      Array.prototype.forEach.call(el.attributes, function (a) { o["@" + a.name] = a.value; });
      Array.prototype.forEach.call(el.childNodes, function (n) {
        if (n.nodeType === 1) { kids++; var v = walk(n, depth + 1), k = n.nodeName; if (k in o) { if (!Array.isArray(o[k])) o[k] = [o[k]]; o[k].push(v); } else o[k] = v; }
        else if (n.nodeType === 3 || n.nodeType === 4) text += n.nodeValue;
      });
      if (!kids && !Object.keys(o).length) return text;
      if (text.trim()) o["#text"] = text.trim();
      return o;
    }
    var r = Object.create(null); r[doc.documentElement.nodeName] = walk(doc.documentElement, 0); return r;
  }
  function tag(k) { k = String(k).replace(/[^\p{L}\p{N}_.\-:]/gu, "_"); return /^[\p{L}_]/u.test(k) ? k : "_" + k; }
  function x(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function node(name, v, ind) {
    if (Array.isArray(v)) return v.map(function (i) { return node(name, Array.isArray(i) ? { item: i } : i, ind); }).join("\n");
    var t = tag(name);
    if (v === null || v === undefined || v === "") return ind + "<" + t + "/>";
    if (typeof v !== "object") return ind + "<" + t + ">" + x(v) + "</" + t + ">";
    var attrs = "", kids = [], text = null;
    Object.keys(v).forEach(function (k) {
      if (k.charAt(0) === "@" && (v[k] === null || typeof v[k] !== "object")) attrs += " " + tag(k.slice(1)) + '="' + x(v[k]) + '"';
      else if (k === "#text") text = v[k];
      else if (!(Array.isArray(v[k]) && !v[k].length)) kids.push(node(k, v[k], ind + "  "));
    });
    if (!kids.length) return ind + "<" + t + attrs + (text === null ? "/>" : ">" + x(text) + "</" + t + ">");
    return ind + "<" + t + attrs + ">\n" + (text === null ? "" : ind + "  " + x(text) + "\n") + kids.join("\n") + "\n" + ind + "</" + t + ">";
  }
  function toXML(d) {
    var keys = d && typeof d === "object" && !Array.isArray(d) ? Object.keys(d) : [];
    var body = keys.length === 1 && !Array.isArray(d[keys[0]]) ? node(keys[0], d[keys[0]], "") : node("root", Array.isArray(d) ? { item: d } : d, "");
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + body + "\n";
  }
  function detect(t) { var c = t.charAt(0); return c === "<" ? "xml" : c === "{" || c === "[" ? "json" : "csv"; }
  var outType = "json";
  function run() {
    var t = $("src").value.replace(/^\uFEFF/, "").trim(), to = $("to").value; $("dst").value = ""; V.note("state", "");
    if (!t) return;
    var from = $("from").value === "auto" ? detect(t) : $("from").value;
    try {
      var data = from === "csv" ? fromCSV(t) : from === "xml" ? fromXML(t) : JSON.parse(t);
      var out = to === "json" ? JSON.stringify(data, null, 2) : to === "csv" ? toCSV(data) : toXML(data);
      outType = to; $("dst").value = out;
      V.note("state", from.toUpperCase() + " → " + to.toUpperCase() + (Array.isArray(data) ? " — " + fa(data.length) + " رکورد" : "") + (from === "json" && /[:\[,]\s*-?\d{16,}/.test(t) ? " — توجه: عدد خیلی بزرگ ممکن است گرد شده باشد." : ""), "good");
    } catch (e) { V.note("state", "تبدیل نشد (ورودی " + from.toUpperCase() + "): " + e.message, "bad"); }
  }
  PX.watch(["src", "from", "to", "types", "delim", "guard"], run, 300);
  V.on("clr", function () { $("src").value = ""; $("file").value = ""; run(); });
  $("file").addEventListener("change", function () { var f = this.files[0]; if (f) f.text().then(function (t) { $("src").value = t; run(); }); });
  V.on("smp", function () { $("src").value = 'name,mobile,score\n"رضایی، علی",09120000000,18.5\nسارا,09350000000,20'; run(); });
  V.copy("cp", "dst");
  V.on("dl", function () { var v = $("dst").value; if (!v) return PX.msg("هنوز نتیجه‌ای ساخته نشده است.", "err"); PX.download("data." + outType, v, outType === "json" ? "application/json" : outType === "xml" ? "application/xml" : "text/csv", outType === "csv"); });
})();
