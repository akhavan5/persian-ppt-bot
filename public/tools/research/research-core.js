/* هسته‌ی ابزارهای منابع: قالب‌بندی ارجاع (APA، MLA، IEEE، ونکوور، هاروارد)، خواندن و نوشتن BibTeX و RIS، نمایش و خروجی.
   رکورد: {type, authors:[{family,given}], editors:[], title, container, publisher, year, month, day, volume, issue, pages, doi, url, accessed}
   درون متنِ قالب‌بندی‌شده \u0001…\u0002 یعنی ایتالیک. */
(function () {
  "use strict";
  var R = (window.RF = {});
  var I = function (s) { return s ? "\u0001" + s + "\u0002" : ""; };
  var FA_RE = /[\u0600-\u06FF]/;
  R.plain = function (s) { return s.replace(/[\u0001\u0002]/g, ""); };
  R.isFa = function (r) { return FA_RE.test(r.title || (r.authors[0] && r.authors[0].family) || ""); };

  // «نام خانوادگی، نام»؛ بدون ویرگول = نام سازمان (یا در BibTeX «نام نام‌خانوادگی»)
  R.name = function (s, split) {
    s = String(s).trim().replace(/\s+/g, " ");
    var m = /^([^,،]+)[,،]\s*(.*)$/.exec(s);
    if (m) return { family: m[1].trim(), given: m[2].trim() };
    if (split && s.indexOf(" ") > 0 && !/^\{.*\}$/.test(s)) { var i = s.lastIndexOf(" "); return { family: s.slice(i + 1), given: s.slice(0, i) }; }
    return { family: s.replace(/^\{|\}$/g, ""), given: "" };
  };
  function initials(g, dot, sp) {
    return g.split(/[\s.]+/).filter(Boolean).map(function (w) { return w.split("-").map(function (p) { return p.charAt(0).toUpperCase() + dot; }).join(dot ? "-" : ""); }).join(sp);
  }
  function inv(a) { return a.given ? a.family + ", " + initials(a.given, ".", " ") : a.family; }
  function fwd(a) { return a.given ? initials(a.given, ".", " ") + " " + a.family : a.family; }
  function full(a) { return a.given ? a.given + " " + a.family : a.family; }
  function van(a) { return a.given ? a.family + " " + initials(a.given, "", "") : a.family; }
  function list(a, and, comma) {
    if (a.length < 2) return a[0] || "";
    return a.slice(0, -1).join(", ") + (a.length > 2 && comma ? "," : "") + " " + and + " " + a[a.length - 1];
  }
  function dot(s) { s = String(s).trim(); return !s ? "" : /[.?!؟…][\u0002"”]*$/.test(s) ? s : s + "."; }
  function join(parts, sep) { return parts.filter(Boolean).join(sep == null ? " " : sep); }
  function pages(p) { return String(p || "").replace(/\s*-{1,3}\s*|\s*[–—]\s*/g, "–"); }
  function pp(p) { return p ? (/–/.test(p) ? "pp. " : "p. ") + p : ""; }
  function doiUrl(r) { var d = String(r.doi || "").replace(/^\s*(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, "").trim(); return d ? "https://doi.org/" + d : (r.url || ""); }
  function bareDoi(r) { return r.doi ? doiUrl(r).replace("https://doi.org/", "") : ""; }
  var EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // «2024-03-05» ← تاریخ خوانا
  function date(s, kind) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(PX.en(s || "").trim());
    if (!m || +m[2] < 1 || +m[2] > 12) return String(s || "").trim();
    var y = m[1], mo = +m[2] - 1, d = +m[3], short = EN[mo].length > 4 ? EN[mo].slice(0, 3) + "." : EN[mo];
    if (kind === "mla") return d + " " + short + " " + y;
    if (kind === "ieee") return short + " " + d + ", " + y;
    if (kind === "van") return y + " " + EN[mo].slice(0, 3) + " " + d;
    return d + " " + EN[mo] + " " + y;
  }
  var THESIS = { phdthesis: "Doctoral dissertation", mastersthesis: "Master's thesis" };

  /* ---------- ارجاع فارسی ---------- */
  function persian(r, style) {
    var names = r.authors.map(function (a) { return a.given ? a.family + "، " + a.given : a.family; });
    var who = names.length > 1 ? names.slice(0, -1).join("؛ ") + " و " + names[names.length - 1] : names[0] || "";
    var year = r.year || "بی‌تا", vol = r.volume ? r.volume + (r.issue ? "(" + r.issue + ")" : "") : r.issue ? "(" + r.issue + ")" : "";
    var kind = r.type === "phdthesis" ? "رساله‌ی دکتری" : r.type === "mastersthesis" ? "پایان‌نامه‌ی کارشناسی ارشد" : "";
    var title = /article|chapter|inproceedings/.test(r.type) ? r.title : I(r.title);
    var src = r.type === "article" ? join([I(r.container), vol, pages(r.pages)], "، ") :
      r.type === "chapter" || r.type === "inproceedings" ? "در " + join([r.editors.length ? r.editors.map(full).join(" و ") + " (ویراستار)" : "", I(r.container), r.publisher, r.pages ? "صص " + pages(r.pages) : ""], "، ") :
      kind ? join([kind, r.publisher], "، ") : r.type === "web" ? r.container : r.publisher;
    var link = doiUrl(r), seen = r.accessed && !r.doi && r.url ? "(دسترسی در " + r.accessed + ")" : "";
    // اعداد متن فارسی، فارسی می‌شوند؛ نشانی اینترنتی دست‌نخورده می‌ماند
    var body;
    if (style === "ieee" || style === "vancouver" || style === "mla") body = join([dot(who), dot(title), dot(join([src, year], "، "))]);
    else body = join([who ? who + " (" + year + ")." : "", dot(title), who ? "" : "(" + year + ").", dot(src)]);
    return join([PX.fa(body), link, PX.fa(seen)]);
  }

  /* ---------- سبک‌های انگلیسی ---------- */
  var FMT = {
    apa: function (r) {
      var a = r.authors.map(inv);
      if (a.length > 20) a = a.slice(0, 19).concat(["… " + a[a.length - 1]]);
      var who = a.length > 20 || (a.length === 20 && a[19].charAt(0) === "…") ? a.join(", ") : list(a, "&", true);
      if (a.length === 2) who = a[0] + ", & " + a[1];
      var d = "(" + (r.year || "n.d.") + (r.type === "web" && r.month ? ", " + r.month + (r.day ? " " + r.day : "") : "") + ").";
      var t = r.title, src = "", link = doiUrl(r);
      if (r.type === "article") src = join([I(r.container), join([I(r.volume), r.issue ? "(" + r.issue + ")" : ""], ""), pages(r.pages)], ", ");
      else if (r.type === "chapter" || r.type === "inproceedings") {
        var eds = r.editors.length ? list(r.editors.map(fwd), "&") + (r.editors.length > 1 ? " (Eds.), " : " (Ed.), ") : "";
        src = join([dot("In " + eds + I(r.container) + (r.pages ? " (" + pp(pages(r.pages)) + ")" : "")), dot(r.publisher)]);
      } else if (THESIS[r.type]) { t = I(t) + " [" + THESIS[r.type] + (r.publisher ? ", " + r.publisher : "") + "]"; }
      else { t = I(t); src = r.type === "web" ? r.container : r.publisher; }
      return join([who ? dot(who) : dot(t), d, who ? dot(t) : "", dot(src), link]);
    },
    mla: function (r) {
      var a = r.authors, who = "";
      if (a.length) {
        var first = a[0].given ? a[0].family + ", " + a[0].given : a[0].family;
        who = a.length === 1 ? first : a.length === 2 ? first + ", and " + full(a[1]) : first + ", et al.";
      }
      var quoted = /article|chapter|inproceedings|web/.test(r.type), t = quoted ? "\u201c" + dot(r.title) + "\u201d" : dot(I(r.title)), rest;
      var link = doiUrl(r);
      if (r.type === "article") rest = [I(r.container), r.volume ? "vol. " + r.volume : "", r.issue ? "no. " + r.issue : "", r.year, pp(pages(r.pages)), link];
      else if (r.type === "chapter" || r.type === "inproceedings") rest = [I(r.container), r.editors.length ? "edited by " + list(r.editors.map(full), "and") : "", r.publisher, r.year, pp(pages(r.pages)), link];
      else if (THESIS[r.type]) rest = null;
      else if (r.type === "web") rest = [I(r.container), join([r.day, r.month, r.year]), link];
      else rest = [r.publisher, r.year, link];
      var tail = rest ? dot(join(rest, ", ")) : join([dot(r.year), dot(join([r.publisher, r.type === "phdthesis" ? "PhD dissertation" : "Master's thesis"], ", ")), link ? dot(link) : ""]);
      return join([who ? dot(who) : "", t, tail, r.type === "web" && r.accessed ? "Accessed " + date(r.accessed, "mla") + "." : ""]);
    },
    ieee: function (r) {
      var a = r.authors.map(fwd);
      var who = a.length > 6 ? a[0] + " et al." : a.length === 2 ? a[0] + " and " + a[1] : list(a, "and", true);
      var t = /article|chapter|inproceedings|web/.test(r.type) || THESIS[r.type] ? "\u201c" + r.title + ",\u201d" : "";
      var doi = bareDoi(r) ? "doi: " + bareDoi(r) : "", body;
      if (r.type === "article") body = join([t, dot(join([I(r.container), r.volume ? "vol. " + r.volume : "", r.issue ? "no. " + r.issue : "", r.pages ? pp(pages(r.pages)) : "", r.year, doi], ", "))]);
      else if (r.type === "chapter") body = join([t, "in", dot(join([I(r.container), r.editors.length ? list(r.editors.map(fwd), "and") + (r.editors.length > 1 ? ", Eds." : ", Ed.") : ""], ", ")), dot(join([r.publisher, r.year, pp(pages(r.pages)), doi], ", "))]);
      else if (r.type === "inproceedings") body = join([t, "in", dot(join([I(r.container), r.year, pp(pages(r.pages)), doi], ", "))]);
      else if (THESIS[r.type]) body = join([t, dot(join([r.type === "phdthesis" ? "Ph.D. dissertation" : "M.S. thesis", r.publisher, r.year], ", "))]);
      else if (r.type === "web") body = join(["\u201c" + dot(r.title) + "\u201d", dot(join([r.container, r.year], ", ")), r.accessed ? "Accessed: " + date(r.accessed, "ieee") + "." : "", r.url || doiUrl(r) ? "[Online]. Available: " + (r.url || doiUrl(r)) : ""]);
      else body = join([dot(I(r.title)), dot(join([r.publisher, r.year, doi], ", "))]);
      return join([who ? who + "," : "", body]);
    },
    vancouver: function (r) {
      var a = r.authors.map(van);
      var who = a.length > 6 ? a.slice(0, 6).join(", ") + ", et al." : a.join(", ");
      var doi = bareDoi(r) ? "doi: " + bareDoi(r) : "", p = pages(r.pages).replace("–", "-"), body;
      if (r.type === "article") body = [dot(r.title), dot(r.container), dot(join([r.year, r.volume || r.issue ? ";" + (r.volume || "") + (r.issue ? "(" + r.issue + ")" : "") : "", p ? ":" + p : ""], "")), doi];
      else if (r.type === "chapter" || r.type === "inproceedings") body = [dot(r.title), "In:", r.editors.length ? dot(r.editors.map(van).join(", ") + (r.editors.length > 1 ? ", editors" : ", editor")) : "", dot(r.container), dot(join([r.publisher, r.year], "; ")), p ? "p. " + p + "." : "", doi];
      else if (THESIS[r.type]) body = [dot(r.title + " [" + (r.type === "phdthesis" ? "dissertation" : "master's thesis") + "]"), dot(join([r.publisher, r.year], "; "))];
      else if (r.type === "web") body = [dot(r.title + " [Internet]"), dot(join([r.container, r.year], "; ") + (r.accessed ? " [cited " + date(r.accessed, "van") + "]" : "")), r.url || doiUrl(r) ? "Available from: " + (r.url || doiUrl(r)) : ""];
      else body = [dot(r.title), dot(join([r.publisher, r.year], "; ")), doi];
      return join([who ? dot(who) : ""].concat(body));
    },
    harvard: function (r) {
      var a = r.authors.map(inv);
      var who = a.length > 3 ? a[0] + " et al." : list(a, "and");
      var y = "(" + (r.year || "no date") + ")", link = doiUrl(r), body = [];
      var quoted = /article|chapter|inproceedings/.test(r.type), t = quoted ? "\u2018" + r.title + "\u2019" : I(r.title);
      var avail = link ? "Available at: " + link + (r.accessed && !r.doi ? " (Accessed: " + date(r.accessed) + ")" : "") : "";
      if (r.type === "article") body = [t + ",", dot(join([I(r.container), join([r.volume, r.issue ? "(" + r.issue + ")" : ""], ""), pp(pages(r.pages))], ", "))];
      else if (r.type === "chapter" || r.type === "inproceedings") body = [t + ",", "in", r.editors.length ? list(r.editors.map(inv), "and") + (r.editors.length > 1 ? " (eds)" : " (ed.)") : "", dot(join([I(r.container), r.publisher, pp(pages(r.pages))], ", "))];
      else if (THESIS[r.type]) body = [dot(t), dot(r.type === "phdthesis" ? "PhD thesis" : "Master's thesis"), dot(r.publisher || "")];
      else body = [dot(t), dot(r.type === "web" ? r.container : r.publisher)];
      return join([who ? who + " " + y : t + " " + y].concat(who ? body : body.slice(1), [avail ? dot(avail) : ""]));
    },
  };
  R.STYLES = [["apa", "APA 7"], ["mla", "MLA 9"], ["ieee", "IEEE"], ["vancouver", "ونکوور"], ["harvard", "هاروارد"]];
  R.format = function (rec, style) { var r = R.record(rec); return R.isFa(r) ? persian(r, style) : FMT[style](r); };
  // فهرست کامل: IEEE و ونکوور به ترتیب ورود و شماره‌دار، بقیه الفبایی
  R.bibliography = function (records, style) {
    var out = records.map(function (r) { return R.format(r, style); });
    if (style === "ieee") return out.map(function (s, i) { return "[" + (i + 1) + "] " + s; });
    if (style === "vancouver") return out.map(function (s, i) { return (i + 1) + ". " + s; });
    return out.sort(function (a, b) { return R.compare(R.plain(a), R.plain(b)); });
  };
  R.compare = function (a, b) {
    var x = FA_RE.test(a.charAt(0)), y = FA_RE.test(b.charAt(0));
    return x !== y ? (x ? -1 : 1) : a.localeCompare(b, x ? "fa" : "en", { sensitivity: "base", numeric: true });
  };
  R.record = function (r) {
    var o = { type: r.type || "article", authors: r.authors || [], editors: r.editors || [] };
    ["title", "container", "publisher", "year", "month", "day", "volume", "issue", "pages", "doi", "url", "accessed"].forEach(function (k) { o[k] = String(r[k] == null ? "" : r[k]).trim(); });
    return o;
  };

  /* ---------- ارجاع درون‌متنی ---------- */
  R.inText = function (rec, style, n) {
    var r = R.record(rec), a = r.authors.map(function (x) { return x.family; });
    if (style === "ieee") return "[" + n + "]";
    if (style === "vancouver") return "(" + n + ")";
    var short = a[0] || r.title.split(/\s+/).slice(0, 4).join(" ");
    if (R.isFa(r)) {
      var who = a.length > 2 ? a[0] + " و همکاران" : a.length === 2 ? a[0] + " و " + a[1] : short;
      return "(" + who + (style === "mla" ? "" : "، " + PX.fa(r.year || "بی‌تا")) + ")";
    }
    var max = style === "harvard" ? 3 : 2, and = style === "apa" ? " & " : " and ";
    var names = a.length > max ? a[0] + " et al." : a.length > 1 ? a.slice(0, -1).join(", ") + and + a[a.length - 1] : short;
    return "(" + names + (style === "mla" ? "" : ", " + (r.year || (style === "apa" ? "n.d." : "no date"))) + ")";
  };

  /* ---------- دریافت مشخصات از DOI (Crossref) ---------- */
  R.doiOf = function (s) { var m = /10\.\d{4,9}\/\S+/.exec(PX.en(String(s))); return m ? m[0].replace(/[.,;)\]]+$/, "") : ""; };
  R.fromCrossref = function (m) {
    var T = { "journal-article": "article", book: "book", monograph: "book", "edited-book": "book", "reference-book": "book", "book-chapter": "chapter", "proceedings-article": "inproceedings", dissertation: "phdthesis" };
    var one = function (x) {
      var s = String((Array.isArray(x) ? x[0] : x) || "").replace(/<[^>]*>/g, "");
      return s.replace(/&(amp|lt|gt|quot|#39);/g, function (_, c) { return { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[c]; }).replace(/\s+/g, " ").trim();
    };
    var person = function (p) { return { family: one(p.family || p.name), given: one(p.given) }; };
    var d = ((m.issued || {})["date-parts"] || [[]])[0];
    return R.record({ type: T[m.type] || "web", authors: (m.author || []).map(person).filter(function (p) { return p.family; }), editors: (m.editor || []).map(person),
      title: one(m.title) + (m.subtitle && m.subtitle[0] ? ": " + one(m.subtitle) : ""), container: one(m["container-title"]), publisher: one(m.publisher), year: d && d[0] ? String(d[0]) : "",
      volume: one(m.volume), issue: one(m.issue), pages: one(m.page), doi: one(m.DOI) });
  };
  R.fetchDoi = function (doi) {
    return fetch("https://api.crossref.org/works/" + encodeURIComponent(doi)).then(function (r) {
      if (r.status === 404) throw new Error("این DOI در Crossref پیدا نشد.");
      if (!r.ok) throw new Error("پاسخ Crossref دریافت نشد.");
      return r.json();
    }, function () { throw new Error("اتصال به Crossref برقرار نشد؛ اینترنت یا فیلترشکن را بررسی کن."); }).then(function (j) { return R.fromCrossref(j.message); });
  };

  /* ---------- BibTeX ---------- */
  var ACC = { '"': "\u0308", "'": "\u0301", "`": "\u0300", "^": "\u0302", "~": "\u0303", c: "\u0327", v: "\u030c", "=": "\u0304" };
  function detex(s) {
    return s.replace(/\\([&%_$#])/g, "$1").replace(/\\(["'`^~=]|[cv](?=[\s{]))\s*\{?\\?([A-Za-z])\}?/g, function (_, a, c) { return (c + ACC[a]).normalize("NFC"); }).replace(/---/g, "—").replace(/--/g, "–").replace(/~/g, " ").replace(/\s+/g, " ").trim();
  }
  function splitNames(v) {
    var out = [], depth = 0, last = 0, re = /[{}]|\s+and\s+/g, m;
    while ((m = re.exec(v))) { if (m[0] === "{") depth++; else if (m[0] === "}") depth--; else if (!depth) { out.push(v.slice(last, m.index)); last = re.lastIndex; } }
    out.push(v.slice(last));
    return out.filter(function (x) { return x.trim() && x.trim() !== "others"; }).map(function (x) {
      x = detex(x);
      if (/^\{.*\}$/.test(x)) return { family: x.replace(/[{}]/g, ""), given: "" };
      var n = R.name(x.replace(/[{}]/g, ""), true); return n;
    });
  }
  var BIB_TYPE = { article: "article", book: "book", incollection: "chapter", inbook: "chapter", inproceedings: "inproceedings", conference: "inproceedings", phdthesis: "phdthesis", mastersthesis: "mastersthesis", online: "web", misc: "web", electronic: "web" };
  R.parseBib = function (text) {
    var out = [], i = 0, n = text.length, macros = {};
    function ws() { while (i < n && /\s/.test(text[i])) i++; }
    function value(close) {
      var parts = "";
      for (;;) {
        ws();
        var c = text[i], start, depth;
        if (c === "{") { start = ++i; depth = 1; while (i < n && depth) { if (text[i] === "{" && text[i - 1] !== "\\") depth++; else if (text[i] === "}" && text[i - 1] !== "\\") depth--; i++; } parts += text.slice(start, i - 1); }
        else if (c === '"') { start = ++i; depth = 0; while (i < n && (depth || text[i] !== '"' || text[i - 1] === "\\")) { if (text[i] === "{") depth++; if (text[i] === "}") depth--; i++; } parts += text.slice(start, i); i++; }
        else { start = i; while (i < n && text[i] !== "," && text[i] !== "#" && text[i] !== close) i++; var w = text.slice(start, i).trim(); parts += macros[w.toLowerCase()] != null ? macros[w.toLowerCase()] : w; }
        ws();
        if (text[i] === "#") { i++; continue; }
        return parts;
      }
    }
    while ((i = text.indexOf("@", i)) >= 0) {
      var head = /^@\s*([A-Za-z]+)\s*([{(])/.exec(text.slice(i, i + 60));
      if (!head) { i++; continue; }
      i += head[0].length;
      var type = head[1].toLowerCase(), close = head[2] === "{" ? "}" : ")", f = {};
      if (type === "comment" || type === "preamble") continue;
      if (type !== "string") { while (i < n && text[i] !== "," && text[i] !== close) i++; if (text[i] === ",") i++; }
      for (;;) {
        ws();
        var key = /^([^\s=,{}()"#]+)\s*=/.exec(text.slice(i, i + 80));
        if (!key) break;
        i += key[0].length;
        f[key[1].toLowerCase()] = value(close);
        if (text[i] === ",") i++;
      }
      if (type === "string") { Object.keys(f).forEach(function (k) { macros[k] = f[k]; }); continue; }
      var g = function (k) { return f[k] ? detex(f[k]).replace(/[{}]/g, "") : ""; };
      var t = BIB_TYPE[type] || "book";
      var rec = R.record({ type: t, authors: f.author ? splitNames(f.author) : [], editors: f.editor ? splitNames(f.editor) : [], title: g("title"), container: g("journal") || g("journaltitle") || g("booktitle") || g("howpublished"), publisher: g("publisher") || g("school") || g("institution") || g("organization"), year: g("year") || g("date").slice(0, 4), month: g("month"), volume: g("volume"), issue: g("number") || g("issue"), pages: g("pages"), doi: g("doi"), url: g("url"), accessed: g("urldate") });
      if (rec.title || rec.authors.length) out.push(rec);
    }
    return out;
  };
  /* ---------- RIS ---------- */
  var RIS_TYPE = { JOUR: "article", BOOK: "book", CHAP: "chapter", CONF: "inproceedings", CPAPER: "inproceedings", THES: "mastersthesis", ELEC: "web", WEB: "web" };
  R.parseRis = function (text) {
    var out = [], f = null, last = "";
    function add() {
      if (!f) return;
      var g = function () { for (var i = 0; i < arguments.length; i++) if (f[arguments[i]]) return f[arguments[i]][0]; return ""; };
      var type = RIS_TYPE[g("TY")] || "book", sp = g("SP"), ep = g("EP"), y = g("PY", "Y1", "DA");
      if (g("TY") === "THES" && /ph\.?\s?d|doctor|دکتر/i.test(g("M3"))) type = "phdthesis";
      var rec = R.record({ type: type, authors: (f.AU || f.A1 || []).map(function (x) { return R.name(x); }), editors: (f.ED || f.A2 || []).map(function (x) { return R.name(x); }), title: g("TI", "T1", "CT"), container: g("JO", "JF", "T2", "BT", "JA"), publisher: g("PB"), year: (/\d{4}|[۰-۹]{4}/.exec(y) || [""])[0], volume: g("VL"), issue: g("IS"), pages: sp && ep ? sp + "-" + ep : sp, doi: g("DO"), url: g("UR"), accessed: g("Y2").replace(/\//g, "-").replace(/-+$/, "") });
      if (rec.title || rec.authors.length) out.push(rec);
      f = null;
    }
    PX.lines(String(text).replace(/^\uFEFF/, "")).forEach(function (line) {
      var m = /^\s*([A-Z][A-Z0-9]) {1,2}-(?: (.*))?$/.exec(line);
      if (!m) { if (f && last && line.trim()) f[last][f[last].length - 1] += " " + line.trim(); return; }
      var tag = m[1], v = (m[2] || "").trim();
      if (tag === "ER") { add(); last = ""; return; }
      if (tag === "TY") { add(); f = {}; }
      if (!f) return;
      last = tag; if (v) (f[tag] = f[tag] || []).push(v); else last = "";
    });
    add();
    return out;
  };
  R.parse = function (text) { return /^\s*TY {1,2}- /m.test(text) ? R.parseRis(text) : R.parseBib(text); };
  function person(a) { return a.given ? a.family + ", " + a.given : "{" + a.family + "}"; }
  R.toBib = function (records) {
    var used = {};
    return records.map(function (r) {
      var type = r.type === "chapter" ? "incollection" : r.type === "web" ? "misc" : r.type;
      var base = ((r.authors[0] && r.authors[0].family) || "ref").replace(/[^\p{L}\p{N}]/gu, "") + PX.en(r.year), key = base, k = 0;
      while (used[key]) key = base + String.fromCharCode(98 + k++);
      used[key] = 1;
      var f = [["author", r.authors.map(person).join(" and ")], ["editor", r.editors.map(person).join(" and ")], ["title", r.title]];
      f.push([r.type === "article" ? "journal" : r.type === "chapter" || r.type === "inproceedings" ? "booktitle" : "howpublished", r.container]);
      f.push([/thesis/.test(r.type) ? "school" : "publisher", r.publisher], ["year", r.year], ["month", r.month], ["volume", r.volume], ["number", r.issue], ["pages", r.pages.replace(/\s*[-–—]+\s*/, "--")], ["doi", r.doi], ["url", r.url], ["urldate", r.accessed]);
      return "@" + type + "{" + key + ",\n" + f.filter(function (x) { return x[1]; }).map(function (x) { return "  " + x[0] + " = {" + (/^(url|doi|author|editor)$/.test(x[0]) ? x[1] : x[1].replace(/([&%#_])/g, "\\$1")) + "}"; }).join(",\n") + "\n}";
    }).join("\n\n");
  };
  R.toRis = function (records) {
    var T = { article: "JOUR", book: "BOOK", chapter: "CHAP", inproceedings: "CONF", phdthesis: "THES", mastersthesis: "THES", web: "ELEC" };
    return records.map(function (r) {
      var out = ["TY  - " + (T[r.type] || "GEN")], p = r.pages.split(/\s*[-–—]+\s*/);
      function add(tag, v) { if (v) out.push(tag + "  - " + v); }
      r.authors.forEach(function (a) { add("AU", a.given ? a.family + ", " + a.given : a.family); });
      r.editors.forEach(function (a) { add("ED", a.given ? a.family + ", " + a.given : a.family); });
      add("TI", r.title); add(r.type === "article" ? "JO" : "T2", r.container); add("PB", r.publisher); add("PY", r.year); add("VL", r.volume); add("IS", r.issue); add("SP", p[0]); add("EP", p[1]); add("DO", r.doi); add("UR", r.url); add("Y2", r.accessed);
      if (r.type === "phdthesis") add("M3", "PhD thesis");
      out.push("ER  - ");
      return out.join("\r\n");
    }).join("\r\n\r\n");
  };

  /* ---------- نمایش، کپی و Word ---------- */
  function segments(s) { return s.split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean).map(function (x) { return x.charAt(0) === "\u0001" ? { t: x.slice(1, -1), i: true } : { t: x }; }); }
  R.show = function (boxId, items) {
    var box = PX.$(boxId); box.textContent = "";
    items.forEach(function (s) {
      box.appendChild(PX.el("li", { dir: FA_RE.test(R.plain(s).replace(/^[\[\]\d. ]+/, "").charAt(0)) ? "rtl" : "ltr" }, segments(s).map(function (x) { return PX.el(x.i ? "em" : "span", { text: x.t }); })));
    });
  };
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  R.html = function (items) {
    return items.map(function (s) { return '<p dir="' + (FA_RE.test(R.plain(s).charAt(0)) ? "rtl" : "ltr") + '">' + segments(s).map(function (x) { return x.i ? "<i>" + esc(x.t) + "</i>" : esc(x.t); }).join("") + "</p>"; }).join("");
  };
  R.copy = function (items) {
    var text = items.map(R.plain).join("\n");
    if (navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([R.html(items)], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })])
        .then(function () { PX.msg("کپی شد (همراه ایتالیک) ✓", "ok"); }, function () { PX.copy(text); });
    } else PX.copy(text);
  };
  R.documentXml = function (items) {
    var body = items.map(function (s) {
      var fa = FA_RE.test(R.plain(s).replace(/^[\[\]\d. ]+/, "").charAt(0));
      return "<w:p><w:pPr>" + (fa ? "<w:bidi/>" : "") + '<w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:ind w:start="720" w:hanging="720"/></w:pPr>' + segments(s).map(function (x) {
        return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="B Nazanin"/>' + (x.i ? "<w:i/><w:iCs/>" : "") + (fa ? "<w:rtl/>" : "") + '<w:sz w:val="24"/><w:szCs w:val="26"/></w:rPr><w:t xml:space="preserve">' + esc(x.t) + "</w:t></w:r>";
      }).join("") + "</w:p>";
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
  };
  R.save = function (name, blob) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  R.docx = function (name, items) {
    return PT.zip().then(function (Z) {
      var z = new Z();
      z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file("word/document.xml", R.documentXml(items));
      return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    }).then(function (b) { R.save(name, b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); });
  };
})();
