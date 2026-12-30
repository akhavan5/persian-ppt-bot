/* ساخت فهرست ارجاع APA (ویرایش ۷) از فرم: مقاله‌ی نشریه، کتاب، فصل کتاب و صفحه‌ی وب؛ فارسی یا انگلیسی، با ارجاع درون‌متنی و فهرست الفبایی. خروجی هم متن ساده است و هم HTML با حروف کج. */
(function () {
  "use strict";
  var E = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var MONTHS = { en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], fa: ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"] };
  var T = { en: { and: "&", etal: "et al.", nd: "n.d.", pp: "pp. ", ed: "ed.", eds: "Eds.", Ed: "Ed.", In: "In ", comma: ", ", sep: ", " }, fa: { and: "و", etal: "و همکاران", nd: "بدون تاریخ", pp: "صص ", ed: "نسخه", eds: "ویراستاران", Ed: "ویراستار", In: "در ", comma: "، ", sep: "، " } };
  function initials(given) { return given.trim().split(/\s+/).filter(Boolean).map(function (p) { return p.split("-").map(function (q) { return Array.from(q)[0] + "."; }).join("-"); }).join(" "); }
  var FULL = false; // برای منابع فارسی: نام کوچک کامل
  // «Last, First Middle» ← {last, ini, org}
  function author(line) {
    line = line.trim(); if (!line) return null;
    var i = line.search(/[,،]/); if (i < 0) return { org: line, last: line, ini: "" };
    return { last: line.slice(0, i).trim(), ini: FULL ? line.slice(i + 1).trim() : initials(line.slice(i + 1)), full: line.slice(i + 1).trim() };
  }
  function authors(text, L) {
    var a = PX.lines(text).map(author).filter(Boolean), t = T[L], s = a.map(function (x) { return x.org ? x.last : x.last + t.sep.charAt(0) + " " + x.ini; });
    s = s.map(function (x) { return x.replace(/^,\s/, ", "); });
    var out;
    if (a.length > 20) out = s.slice(0, 19).join(t.sep) + t.sep + "... " + s[s.length - 1];
    else if (s.length === 1) out = s[0];
    else out = s.slice(0, -1).join(t.sep) + t.sep + t.and + " " + s[s.length - 1];
    return { a: a, text: out };
  }
  function editors(text, L) {
    var a = PX.lines(text).map(author).filter(Boolean), t = T[L], s = a.map(function (x) { return x.org ? x.last : (L === "en" ? x.ini + " " + x.last : x.ini + " " + x.last); });
    var j = s.length > 2 ? s.slice(0, -1).join(t.sep) + t.sep + t.and + " " + s[s.length - 1] : s.join(" " + t.and + " ");
    return { n: a.length, text: j };
  }
  function endp(s) { s = s.trim(); return /[.?!]$/.test(s) ? s : s + "."; }
  function doiUrl(f) { var d = (f.doi || "").trim(), u = (f.url || "").trim(); if (d) return /^https?:/i.test(d) ? d : "https://doi.org/" + d.replace(/^doi:\s*/i, ""); return u; }
  function dash(p) { return (p || "").trim().replace(/\s*[-–—]\s*/g, "–"); }
  // f: {type, lang, authors, year, month, day, title, container, volume, issue, pages, edition, publisher, editors, site, url, doi, digits}
  function build(f) {
    FULL = f.lang === "fa" && f.names === "full"; var L = f.lang === "fa" ? "fa" : "en", t = T[L], au = authors(f.authors || "", L), html = "", i = function (s) { return "<i>" + E(s) + "</i>"; }, iEnd = function (s) { s = s.trim(); return i(s) + (/[.?!]$/.test(s) ? "" : "."); };
    var year = (f.year || "").trim() || t.nd, link = doiUrl(f), title = (f.title || "").trim(), cont = (f.container || "").trim();
    var date = "(" + E(year) + (f.type === "web" && f.month ? ", " + E(L === "fa" ? (f.day ? f.day + " " : "") + MONTHS.fa[f.month - 1] : MONTHS.en[f.month - 1] + (f.day ? " " + f.day : "")) : "") + ").";
    if (f.type === "web" && !au.a.length) html = iEnd(title) + " " + date;
    else html = (au.text ? E(endp(au.text)) : "") + " " + date;
    if (f.type === "journal") {
      html += " " + E(endp(title)) + " " + i(cont);
      if (f.volume) html += t.comma + i(f.volume);
      if (f.issue) html += "(" + E(f.issue) + ")";
      if (f.pages) html += t.comma + E(dash(f.pages));
      html += ".";
    } else if (f.type === "book") {
      html += " " + i(title) + (f.edition ? " (" + E(f.edition) + (L === "en" ? " ed.)" : " " + t.ed + ")") : "") + ".";
      if (f.publisher) html += " " + E(endp(f.publisher));
    } else if (f.type === "chapter") {
      var ed = editors(f.editors || "", L);
      html += " " + E(endp(title)) + " " + t.In + (ed.n ? E(ed.text) + " (" + (ed.n > 1 ? t.eds : t.Ed) + ")" + t.comma : "") + i(cont) + (f.pages ? " (" + t.pp + E(dash(f.pages)) + ")" : "") + ".";
      if (f.publisher) html += " " + E(endp(f.publisher));
    } else {
      if (au.a.length) html += " " + iEnd(title);
      var site = (f.site || "").trim(); if (site && !(au.a.length === 1 && au.a[0].last === site)) html += " " + E(endp(site));
    }
    if (link) html += " " + E(link);
    html = html.replace(/\s+/g, " ").replace(/\.\./g, ".").trim();
    if (f.digits === "fa") html = html.replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); });
    var plain = html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    return { html: html, plain: plain, cite: intext(au, year, L, f.digits === "fa", title), au: au.a, who: au.text || title, year: year, lang: L, digits: f.digits };
  }
  function intext(au, year, L, fa, title) {
    var t = T[L], a = au.a, name = a.length === 0 ? "\"" + title.split(/\s+/).slice(0, 4).join(" ") + "\"" : a.length === 1 ? a[0].last : a.length === 2 ? a[0].last + " " + t.and + " " + a[1].last : a[0].last + " " + t.etal;
    var par = "(" + name + t.comma + year + ")", nar = name + " (" + year + ")";
    var fix = function (s) { return fa ? s.replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }) : s; };
    return { par: fix(par), nar: fix(nar) };
  }
  var toFa = function (s) { return String(s).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }); };
  // مرتب‌سازی فهرست (فارسی پیش از انگلیسی) و افزودن a/b (الف/ب) به آثار هم‌نویسنده و هم‌سال
  function arrange(items) {
    var s = items.slice().sort(function (a, b) { return (a.lang === b.lang ? 0 : a.lang === "fa" ? -1 : 1) || a.who.localeCompare(b.who, a.lang) || PX.en(a.year).localeCompare(PX.en(b.year)) || a.plain.localeCompare(b.plain, a.lang); });
    var count = {}, seen = {}, key = function (x) { return x.who + "|" + x.year; };
    s.forEach(function (x) { count[key(x)] = (count[key(x)] || 0) + 1; });
    return s.map(function (x) {
      var o = { src: x, html: x.html, plain: x.plain, lang: x.lang };
      if (count[key(x)] < 2) return o;
      var n = seen[key(x)] = (seen[key(x)] || 0) + 1, y = x.digits === "fa" ? toFa(x.year) : x.year;
      var suf = x.lang === "fa" ? ["الف", "ب", "پ", "ت", "ث", "ج", "چ", "ح"][n - 1] || String(n) : String.fromCharCode(96 + n);
      o.html = x.html.replace("(" + y, "(" + y + suf); o.plain = x.plain.replace("(" + y, "(" + y + suf);
      return o;
    });
  }
  // HTML ← تکه‌های متن برای Word
  function runs(html) {
    return html.split(/(<i>|<\/i>)/).reduce(function (a, part) {
      if (part === "<i>") a.it = true; else if (part === "</i>") a.it = false;
      else if (part) a.list.push({ t: part.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"), i: a.it });
      return a;
    }, { it: false, list: [] }).list;
  }
  PX.logic.apa = { build: build, authors: authors, initials: initials, arrange: arrange, runs: runs };

  if (typeof document === "undefined" || !PX.$("ctype")) return;
  var $ = PX.$, list = [], cur = null;
  var SHOW = { journal: ["fcont", "fvol", "fiss", "fpg", "fdoi"], book: ["fedi", "fpub", "fdoi"], chapter: ["fcont", "fedt", "fpg", "fpub", "fdoi"], web: ["fmon", "fsite"] };
  var ALL = ["fcont", "fvol", "fiss", "fpg", "fdoi", "fedi", "fpub", "fedt", "fmon", "fsite"];
  function form() {
    return { type: $("ctype").value, names: $("nm").value, lang: $("lang").value, digits: $("dig").value, authors: $("au").value, year: $("yr").value, month: +$("mo").value || 0, day: $("dy").value.trim(), title: $("ttl").value, container: $("cont").value, volume: $("vol").value, issue: $("iss").value, pages: $("pg").value, edition: $("edi").value, publisher: $("pub").value, editors: $("edt").value, site: $("site").value, url: $("url").value, doi: $("doi").value };
  }
  function run() {
    var f = form(); ALL.forEach(function (id) { $(id).hidden = SHOW[f.type].indexOf(id) < 0; });
    $("nmw").hidden = f.lang !== "fa";
    $("cont").previousElementSibling.textContent = f.type === "chapter" ? "عنوان کتاب" : "نام نشریه";
    if (!f.title.trim()) { $("ref").textContent = ""; $("cite").textContent = ""; cur = null; return; }
    cur = build(f); var r = $("ref"); r.textContent = ""; r.className = "refbox" + (f.lang === "fa" ? " fa" : ""); var p = document.createElement("p"); p.innerHTML = cur.html; r.appendChild(p);
    $("cite").textContent = "ارجاع درون‌متنی: " + cur.cite.par + "  ·  " + cur.cite.nar;
    PX.msg("");
  }
  function renderList() {
    var s = arrange(list), box = $("lst"); box.textContent = "";
    s.forEach(function (x) {
      var p = document.createElement("p"); p.innerHTML = x.html;
      var d = PX.el("button", { type: "button", "class": "alt mini", "data-nogate": "", "aria-label": "حذف این منبع", text: "حذف" });
      d.onclick = function () { list.splice(list.indexOf(x.src), 1); renderList(); };
      box.appendChild(PX.el("div", { "class": "refrow" + (x.lang === "fa" ? " fa" : "") }, [p, d]));
    });
    $("lcnt").textContent = PX.fa(list.length) + " منبع در فهرست";
    try { localStorage.setItem("apalist", JSON.stringify(list)); } catch (e) {}
    return s;
  }
  PX.watch(["nm", "ctype", "lang", "dig", "au", "yr", "mo", "dy", "ttl", "cont", "vol", "iss", "pg", "edi", "pub", "edt", "site", "url", "doi"], run, 60);
  $("cp").onclick = function () { if (cur) PX.copy(cur.plain); else PX.msg("ابتدا عنوان اثر را بنویس.", "err"); };
  $("cph").onclick = function () {
    if (!cur) return PX.msg("ابتدا عنوان اثر را بنویس.", "err");
    try { navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob(["<p>" + cur.html + "</p>"], { type: "text/html" }), "text/plain": new Blob([cur.plain], { type: "text/plain" }) })]).then(function () { PX.msg("با حروف کج کپی شد ✓", "ok"); }, function () { PX.copy(cur.plain); }); } catch (e) { PX.copy(cur.plain); }
  };
  $("add").onclick = function () { if (!cur) return PX.msg("ابتدا عنوان اثر را بنویس.", "err"); if (list.some(function (x) { return x.plain === cur.plain; })) return PX.msg("این منبع از قبل در فهرست است.", "err");
    list.push({ html: cur.html, plain: cur.plain, who: cur.who, year: cur.year, lang: cur.lang, digits: cur.digits }); renderList(); PX.msg("به فهرست افزوده شد ✓", "ok"); };
  $("lcp").onclick = function () { if (list.length) PX.copy(arrange(list).map(function (x) { return x.plain; }).join("\n\n")); else PX.msg("فهرست خالی است.", "err"); };
  $("ldoc").onclick = function () {
    if (!list.length) return PX.msg("فهرست خالی است.", "err");
    var s = arrange(list), rtl = s[0].lang === "fa";
    PX.office.save("references.docx", PX.office.docx([{ center: true, rtl: rtl, runs: [{ t: rtl ? "منابع" : "References", b: true }] }].concat(s.map(function (x) { return { rtl: x.lang === "fa", hang: true, runs: runs(x.html) }; }))));
  };
  $("lclr").onclick = function () { if (list.length && !window.confirm("همه‌ی منابع فهرست پاک شود؟")) return; list = []; renderList(); };
  try { list = JSON.parse(localStorage.getItem("apalist") || "[]").filter(function (x) { return x && x.html && x.plain && x.who !== undefined; }); } catch (e) { list = []; }
  renderList();
  $("fclr").onclick = function () { ["au", "yr", "dy", "ttl", "cont", "vol", "iss", "pg", "edi", "pub", "edt", "site", "url", "doi"].forEach(function (id) { $(id).value = ""; }); $("mo").value = ""; run(); };
  $("smp").onclick = function () { $("ctype").value = "journal"; $("lang").value = "en"; $("au").value = "Smith, John A.\nLee, Mary"; $("yr").value = "2021"; $("ttl").value = "Effective slide design for classroom presentations"; $("cont").value = "Journal of Learning Technology"; $("vol").value = "12"; $("iss").value = "3"; $("pg").value = "45-60"; $("doi").value = "10.1000/jlt.2021.123"; run(); };
  run();
})();
