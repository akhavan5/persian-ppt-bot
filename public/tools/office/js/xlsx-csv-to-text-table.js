/* تبدیل XLSX و CSV به جدول متنی (Markdown، متن ستون‌بندی‌شده، HTML، TSV). XLSX با JSZip و CSV با تحلیلگر داخلی خوانده می‌شود؛ مقدارهای محاسبه‌شده‌ی فرمول‌ها، تاریخ‌ها و رشته‌های مشترک پشتیبانی می‌شوند. */
(function () {
  var $ = PT.$, sheets = [], cur = 0, name = "table";
  var L = OT.files({ list: "list", info: "info", multiple: false, icon: "📈", accept: /\.(xlsx|csv|tsv|txt)$/i, bad: "فقط XLSX، CSV یا TSV قابل‌قبول است (فایل قدیمی XLS را در اکسل با Save As به XLSX یا CSV تبدیل کن).", onChange: function (it) { it.length ? load(it[0]) : (sheets = [], $("opts").hidden = true, $("res").value = ""); } });
  function load(f) {
    name = PT.base(f.name);
    PT.run(async function () {
      PT.msg("در حال خواندن…"); var isX = /\.xlsx$/i.test(f.name);
      sheets = isX ? await readXlsx(f) : [{ name: "CSV", rows: await readCsv(f) }];
      var s = $("sheet"); s.textContent = ""; sheets.forEach(function (x, i) { s.appendChild(PT.el("option", { value: i, text: x.name + " (" + PT.fa(x.rows.length) + " ردیف)" })); });
      $("g-sheet").hidden = sheets.length < 2; cur = 0; $("opts").hidden = false; render(); PT.msg("");
    });
  }
  /* ---- CSV ---- */
  async function readCsv(f) {
    var buf = new Uint8Array(await PT.readBuf(f)), enc = $("enc").value, text;
    if (enc === "auto") { try { text = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { text = new TextDecoder("windows-1256").decode(buf); PT.msg("فایل UTF-8 نبود؛ با رمزگذاری ویندوز-۱۲۵۶ (فارسی اکسل) خوانده شد.", "ok"); } }
    else text = new TextDecoder(enc).decode(buf);
    text = text.replace(/^\uFEFF/, "");
    var first = text.split(/\r?\n/, 1)[0], best = ",", bc = -1; [",", ";", "\t", "|"].forEach(function (d) { var c = first.split(d).length; if (c > bc) { bc = c; best = d; } });
    var rows = [], row = [], cell = "", q = false, i = 0, n = text.length;
    for (; i < n; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && cell === "") q = true;
      else if (ch === best) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  /* ---- XLSX ---- */
  var colIdx = function (ref) { var m = /^([A-Z]+)/i.exec(ref), n = 0; if (!m) return 0; m[1].toUpperCase().split("").forEach(function (c) { n = n * 26 + c.charCodeAt(0) - 64; }); return n - 1; };
  function dateFmt(id, code) {
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
    if (!code) return false; var c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""); return /[ymdhs]/i.test(c) && !/^general$/i.test(code);
  }
  function serial(v) {
    var d = new Date(Math.round((v - 25569) * 86400000)), p = function (x) { return (x < 10 ? "0" : "") + x; };
    var date = d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()), time = p(d.getUTCHours()) + ":" + p(d.getUTCMinutes());
    return v < 1 ? time : v % 1 ? date + " " + time : date;
  }
  async function readXlsx(f) {
    var zip = await OT.open(f), wb = await OT.dom(zip, "xl/workbook.xml"); if (!wb) throw new Error("این فایل XLSX معتبر نیست.");
    var rels = await OT.rels(zip, "xl/workbook.xml"), map = {}; rels.forEach(function (r) { map[r.id] = r.target; });
    var sst = [], sd = await OT.dom(zip, "xl/sharedStrings.xml");
    if (sd) [].forEach.call(sd.getElementsByTagName("si"), function (si) { var s = ""; [].forEach.call(si.getElementsByTagName("t"), function (t) { if (t.parentNode.localName !== "rPh") s += t.textContent; }); sst.push(s); });
    var fmts = {}, xfs = [], st = await OT.dom(zip, "xl/styles.xml");
    if (st) { [].forEach.call(st.getElementsByTagName("numFmt"), function (n) { fmts[n.getAttribute("numFmtId")] = n.getAttribute("formatCode"); }); var cx = st.getElementsByTagName("cellXfs")[0]; if (cx) [].forEach.call(cx.getElementsByTagName("xf"), function (x) { var id = +x.getAttribute("numFmtId"); xfs.push(dateFmt(id, fmts[id])); }); }
    var out = [], list = [].slice.call(wb.getElementsByTagName("sheet"));
    for (var i = 0; i < list.length; i++) {
      PT.progress(i, list.length); PT.tick();
      var sh = list[i], path = map[sh.getAttributeNS(OT.NS.r, "id")], d = path && (await OT.dom(zip, path)); if (!d) continue;
      var rows = [], maxc = 0;
      [].forEach.call(d.getElementsByTagName("row"), function (r) {
        var ri = (+r.getAttribute("r") || rows.length + 1) - 1; if (ri > 200000) return; var arr = [];
        [].forEach.call(r.getElementsByTagName("c"), function (c) {
          var ci = c.getAttribute("r") ? colIdx(c.getAttribute("r")) : arr.length, t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0], val = "";
          if (t === "inlineStr") { var is = c.getElementsByTagName("is")[0]; val = is ? [].map.call(is.getElementsByTagName("t"), function (x) { return x.textContent; }).join("") : ""; }
          else if (v) { var raw = v.textContent; if (t === "s") val = sst[+raw] || ""; else if (t === "b") val = raw === "1" ? "TRUE" : "FALSE"; else if (t === "str" || t === "e") val = raw; else { var num = parseFloat(raw); val = isNaN(num) ? raw : xfs[+c.getAttribute("s")] ? serial(num) : String(+num.toPrecision(15)); } }
          arr[ci] = val; if (ci + 1 > maxc) maxc = ci + 1;
        });
        while (rows.length < ri) rows.push([]); rows[ri] = arr;
      });
      for (var k = 0; k < rows.length; k++) { for (var j = 0; j < maxc; j++) if (rows[k][j] == null) rows[k][j] = ""; }
      while (rows.length && rows[rows.length - 1].every(function (x) { return x === ""; })) rows.pop();
      out.push({ name: sh.getAttribute("name") + (sh.getAttribute("state") === "hidden" ? " (مخفی)" : ""), rows: rows });
    }
    if (!out.length) throw new Error("هیچ برگه‌ای در فایل پیدا نشد.");
    return out;
  }
  /* ---- ساخت جدول ---- */
  var md = function (s) { return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>"); };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var len = function (s) { return String(s).replace(/[\u200c\u200d\u200e\u200f]/g, "").length; };
  function letters(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function digits(s) { var d = $("dig").value; return d === "fa" ? PT.fa(s) : d === "en" ? PT.en(s) : s; }
  function build() {
    var s = sheets[cur], rows = s.rows.slice(), limit = IT.num("lim", 500, 1, 100000), hdr = $("hdr").checked, fmt = $("fmt").value;
    var cols = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0); if (!cols) return { text: "", total: 0, shown: 0 };
    var head = hdr && rows.length ? rows.shift() : null; if (!head) head = []; for (var i = 0; i < cols; i++) if (head[i] == null || (!hdr)) head[i] = hdr ? (head[i] || "") : letters(i);
    var total = rows.length, body = rows.slice(0, limit).map(function (r) { var o = []; for (var i = 0; i < cols; i++) o.push(digits(r[i] == null ? "" : r[i])); return o; }); head = head.map(digits);
    var text;
    if (fmt === "md") text = "| " + head.map(md).join(" | ") + " |\n| " + head.map(function () { return "---"; }).join(" | ") + " |\n" + body.map(function (r) { return "| " + r.map(md).join(" | ") + " |"; }).join("\n");
    else if (fmt === "tsv") text = [head].concat(body).map(function (r) { return r.map(function (c) { return String(c).replace(/[\t\r\n]+/g, " "); }).join("\t"); }).join("\n");
    else if (fmt === "html") text = "<table>\n  <thead>\n    <tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>\n  </thead>\n  <tbody>\n" + body.map(function (r) { return "    <tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("\n") + "\n  </tbody>\n</table>";
    else {
      var all = [head].concat(body).map(function (r) { return r.map(function (c) { return String(c).replace(/\r?\n/g, " "); }); }), w = head.map(function (_, i) { return Math.max.apply(null, all.map(function (r) { return len(r[i]); })); });
      var line = "+" + w.map(function (x) { return "-".repeat(x + 2); }).join("+") + "+", row = function (r) { return "| " + r.map(function (c, i) { return c + " ".repeat(w[i] - len(c)); }).join(" | ") + " |"; };
      text = [line, row(all[0]), line].concat(all.slice(1).map(row), [line]).join("\n");
    }
    return { text: text + "\n", total: total, shown: body.length };
  }
  function render() {
    if (!sheets.length) return; var r = build(), f = $("fmt").value; $("res").value = r.text; $("res").className = "codebox ltr";
    $("hint").textContent = r.total > r.shown ? "فقط " + PT.fa(r.shown) + " ردیف از " + PT.fa(r.total) + " ردیف نمایش داده می‌شود؛ «حداکثر ردیف» را بیشتر کن." : PT.fa(r.total) + " ردیف داده" + (f === "text" ? " — در حالت ستون‌بندی‌شده، ستون‌های فارسی در ویرایشگرهای راست‌به‌چپ ممکن است کمی ناهم‌تراز دیده شوند." : "");
    $("hint").className = r.total > r.shown ? "warn" : "muted";
  }
  ["fmt", "hdr", "lim", "dig"].forEach(function (id) { $(id).addEventListener("input", render); $(id).addEventListener("change", render); });
  $("sheet").addEventListener("change", function () { cur = +this.value; render(); });
  $("enc").addEventListener("change", function () { var it = L.items()[0]; if (it && /\.(csv|tsv|txt)$/i.test(it.name)) load(it); });
  $("cp").addEventListener("click", function () { if (sheets.length) IT.copy($("res").value).then(function (ok) { PT.msg(ok ? "✅ جدول کپی شد." : "کپی انجام نشد؛ متن را انتخاب و کپی کن.", ok ? "ok" : "err"); }); });
  $("dl").addEventListener("click", function () { if (!sheets.length) return; var e = { md: "md", text: "txt", html: "html", tsv: "tsv" }[$("fmt").value]; OT.saveText($("res").value, name + "-table." + e, false); });
})();
