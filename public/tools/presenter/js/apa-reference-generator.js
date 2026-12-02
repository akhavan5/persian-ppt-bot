/* ساخت فهرست ارجاع APA (ویرایش ۷) از فرم: مقاله‌ی نشریه، کتاب، فصل کتاب و صفحه‌ی وب؛ فارسی یا انگلیسی، با ارجاع درون‌متنی و فهرست الفبایی. خروجی هم متن ساده است و هم HTML با حروف کج. */
(function () {
  "use strict";
  var E = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  var MONTHS = { en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], fa: ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"] };
  var T = { en: { and: "&", etal: "et al.", nd: "n.d.", pp: "pp. ", ed: "ed.", eds: "Eds.", Ed: "Ed.", In: "In ", comma: ", ", sep: ", " }, fa: { and: "و", etal: "و همکاران", nd: "بدون تاریخ", pp: "صص ", ed: "نسخه", eds: "ویراستاران", Ed: "ویراستار", In: "در ", comma: "، ", sep: "، " } };
  function initials(given) { return given.trim().split(/\s+/).filter(Boolean).map(function (p) { return p.split("-").map(function (q) { return Array.from(q)[0] + "."; }).join("-"); }).join(" "); }
  // «Last, First Middle» ← {last, ini, org}
  function author(line) {
    line = line.trim(); if (!line) return null;
    var i = line.search(/[,،]/); if (i < 0) return { org: line, last: line, ini: "" };
    return { last: line.slice(0, i).trim(), ini: initials(line.slice(i + 1)), full: line.slice(i + 1).trim() };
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
    var L = f.lang === "fa" ? "fa" : "en", t = T[L], au = authors(f.authors || "", L), html = "", i = function (s) { return "<i>" + E(s) + "</i>"; }, iEnd = function (s) { s = s.trim(); return i(s) + (/[.?!]$/.test(s) ? "" : "."); };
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
    return { html: html, plain: plain, cite: intext(au, year, L, f.digits === "fa", title), au: au.a };
  }
  function intext(au, year, L, fa, title) {
    var t = T[L], a = au.a, name = a.length === 0 ? "\"" + title.split(/\s+/).slice(0, 4).join(" ") + "\"" : a.length === 1 ? a[0].last : a.length === 2 ? a[0].last + " " + t.and + " " + a[1].last : a[0].last + " " + t.etal;
    var par = "(" + name + t.comma + year + ")", nar = name + " (" + year + ")";
    var fix = function (s) { return fa ? s.replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }) : s; };
    return { par: fix(par), nar: fix(nar) };
  }
  PX.logic.apa = { build: build, authors: authors, initials: initials };

  if (typeof document === "undefined" || !PX.$("ctype")) return;
  var $ = PX.$, list = [], cur = null;
  var SHOW = { journal: ["fcont", "fvol", "fiss", "fpg", "fdoi"], book: ["fedi", "fpub", "fdoi"], chapter: ["fcont", "fedt", "fpg", "fpub", "fdoi"], web: ["fmon", "fsite"] };
  var ALL = ["fcont", "fvol", "fiss", "fpg", "fdoi", "fedi", "fpub", "fedt", "fmon", "fsite"];
  function form() {
    return { type: $("ctype").value, lang: $("lang").value, digits: $("dig").value, authors: $("au").value, year: $("yr").value, month: +$("mo").value || 0, day: $("dy").value.trim(), title: $("ttl").value, container: $("cont").value, volume: $("vol").value, issue: $("iss").value, pages: $("pg").value, edition: $("edi").value, publisher: $("pub").value, editors: $("edt").value, site: $("site").value, url: $("url").value, doi: $("doi").value };
  }
  function run() {
    var f = form(); ALL.forEach(function (id) { $(id).hidden = SHOW[f.type].indexOf(id) < 0; });
    $("cont").previousElementSibling.textContent = f.type === "chapter" ? "عنوان کتاب" : "نام نشریه";
    if (!f.title.trim()) { $("ref").textContent = ""; $("cite").textContent = ""; cur = null; return; }
    cur = build(f); var r = $("ref"); r.textContent = ""; r.className = "refbox" + (f.lang === "fa" ? " fa" : ""); var p = document.createElement("p"); p.innerHTML = cur.html; r.appendChild(p);
    $("cite").textContent = "ارجاع درون‌متنی: " + cur.cite.par + "  ·  " + cur.cite.nar;
    PX.msg("");
  }
  function renderList() {
    var s = list.slice().sort(function (a, b) { return a.plain.localeCompare(b.plain, "fa"); });
    $("lst").value = s.map(function (x) { return x.plain; }).join("\n\n"); $("lcnt").textContent = PX.fa(list.length) + " منبع در فهرست";
    return s;
  }
  PX.watch(["ctype", "lang", "dig", "au", "yr", "mo", "dy", "ttl", "cont", "vol", "iss", "pg", "edi", "pub", "edt", "site", "url", "doi"], run, 60);
  $("cp").onclick = function () { if (cur) PX.copy(cur.plain); else PX.msg("ابتدا عنوان اثر را بنویس.", "err"); };
  $("cph").onclick = function () {
    if (!cur) return PX.msg("ابتدا عنوان اثر را بنویس.", "err");
    try { navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob(["<p>" + cur.html + "</p>"], { type: "text/html" }), "text/plain": new Blob([cur.plain], { type: "text/plain" }) })]).then(function () { PX.msg("با حروف کج کپی شد ✓", "ok"); }, function () { PX.copy(cur.plain); }); } catch (e) { PX.copy(cur.plain); }
  };
  $("add").onclick = function () { if (!cur) return PX.msg("ابتدا عنوان اثر را بنویس.", "err"); list.push(cur); renderList(); PX.msg("به فهرست افزوده شد ✓", "ok"); };
  $("lcp").onclick = function () { if (list.length) PX.copy($("lst").value); else PX.msg("فهرست خالی است.", "err"); };
  $("lclr").onclick = function () { list = []; renderList(); };
  $("fclr").onclick = function () { ["au", "yr", "dy", "ttl", "cont", "vol", "iss", "pg", "edi", "pub", "edt", "site", "url", "doi"].forEach(function (id) { $(id).value = ""; }); $("mo").value = ""; run(); };
  $("smp").onclick = function () { $("ctype").value = "journal"; $("lang").value = "en"; $("au").value = "Smith, John A.\nLee, Mary"; $("yr").value = "2021"; $("ttl").value = "Effective slide design for classroom presentations"; $("cont").value = "Journal of Learning Technology"; $("vol").value = "12"; $("iss").value = "3"; $("pg").value = "45-60"; $("doi").value = "10.1000/jlt.2021.123"; run(); };
  run();
})();
