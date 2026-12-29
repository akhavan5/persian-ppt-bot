/* حذف کامنت‌ها و پذیرفتن یا رد تغییرات ردیابی‌شده در DOCX. */
(function () {
  "use strict";
  var CHANGES = ["rPrChange", "pPrChange", "sectPrChange", "tblPrChange", "tblPrExChange", "trPrChange", "tcPrChange", "tblGridChange"];
  // w:ins و w:del درون rPr پاراگراف یا trPr فقط نشانه‌اند، نه محتوا
  function marker(e) { return /^(rPr|trPr)$/.test(e.parentNode.localName); }
  function comments(doc) {
    var n = 0;
    ["commentRangeStart", "commentRangeEnd"].forEach(function (k) { FL.all(doc, k).forEach(FL.remove); });
    FL.all(doc, "commentReference").forEach(function (e) {
      var r = e.parentNode; FL.remove(e); n++;
      if (r.localName === "r" && Array.from(r.children).every(function (c) { return c.localName === "rPr"; })) FL.remove(r);
    });
    return n;
  }
  function mergeParagraph(p) {
    var next = p.nextElementSibling;
    if (next && next.localName === "p") {
      var at = FL.kid(next, "pPr"); at = at ? at.nextSibling : next.firstChild;
      Array.from(p.children).forEach(function (c) { if (c.localName !== "pPr") next.insertBefore(c, at); });
      FL.remove(p);
    } else if (!Array.from(p.children).some(function (c) { return c.localName !== "pPr"; }) && next) FL.remove(p);
  }
  // accept: true پذیرفتن، false رد
  function revisions(doc, accept) {
    var n = 0, drop = accept ? ["del", "moveFrom"] : ["ins", "moveTo"], keep = accept ? ["ins", "moveTo"] : ["del", "moveFrom"], merge = [];
    // ۱) نشانه‌های پایان پاراگراف و سطر و خانه‌ی جدول
    drop.concat(keep).forEach(function (name) {
      FL.all(doc, name).filter(marker).forEach(function (e) {
        var holder = e.parentNode, gone = drop.indexOf(name) >= 0; n++;
        if (gone && holder.localName === "trPr") FL.remove(holder.parentNode);
        else if (gone && holder.parentNode.localName === "pPr") merge.push(holder.parentNode.parentNode);
        FL.remove(e);
      });
    });
    FL.all(doc, accept ? "cellDel" : "cellIns").forEach(function (e) { n++; FL.remove(e.parentNode.parentNode); });
    ["cellDel", "cellIns", "cellMerge"].forEach(function (k) { FL.all(doc, k).forEach(FL.remove); });
    // ۲) محتوا
    drop.forEach(function (name) { FL.all(doc, name).forEach(function (e) { n++; FL.remove(e); }); });
    keep.forEach(function (name) { FL.all(doc, name).forEach(function (e) { n++; FL.unwrap(e); }); });
    if (!accept) [["delText", "t"], ["delInstrText", "instrText"]].forEach(function (pair) {
      FL.all(doc, pair[0]).forEach(function (e) {
        var x = doc.createElementNS(FL.W, "w:" + pair[1]);
        Array.from(e.attributes).forEach(function (a) { x.setAttributeNS(a.namespaceURI, a.name, a.value); });
        x.textContent = e.textContent; e.parentNode.replaceChild(x, e);
      });
    });
    // ۳) تغییرات قالب‌بندی
    CHANGES.forEach(function (name) {
      FL.all(doc, name).forEach(function (e) {
        var parent = e.parentNode; n++;
        if (!accept) {
          var old = e.firstElementChild;
          if (old) {
            // rPr پایان پاراگراف، sectPr و سرصفحه‌ها در نسخه‌ی قدیمی ثبت نمی‌شوند و باید بمانند
            var stay = { pPrChange: ["rPr", "sectPr"], sectPrChange: ["headerReference", "footerReference"] }[name] || [];
            Array.from(parent.children).forEach(function (c) { if (c !== e && stay.indexOf(c.localName) < 0) FL.remove(c); });
            var before = Array.from(parent.children).find(function (c) { return c !== e && (c.localName === "rPr" || c.localName === "sectPr"); }) || null;
            Array.from(old.children).forEach(function (c) { parent.insertBefore(c, name === "sectPrChange" ? null : before); });
          }
        }
        FL.remove(e);
      });
    });
    merge.forEach(mergeParagraph);
    ["moveFromRangeStart", "moveFromRangeEnd", "moveToRangeStart", "moveToRangeEnd", "customXmlInsRangeStart", "customXmlInsRangeEnd", "customXmlDelRangeStart", "customXmlDelRangeEnd", "numberingChange"].forEach(function (k) { FL.all(doc, k).forEach(FL.remove); });
    // خانه‌ی جدول باید دست‌کم یک پاراگراف داشته باشد؛ جدول بی‌سطر حذف می‌شود
    FL.all(doc, "tc").forEach(function (c) { if (!Array.from(c.children).some(function (x) { return x.localName === "p" || x.localName === "tbl" || x.localName === "sdt"; })) c.appendChild(doc.createElementNS(FL.W, "w:p")); });
    FL.all(doc, "tbl").forEach(function (t) { if (!FL.all(t, "tr").length) FL.remove(t); });
    return n;
  }
  // کامنت‌ها همراه متنی که به آن اشاره دارند و سرتیتر بالای آن؛ پاسخ‌ها زیر نظر اصلی می‌آیند
  async function collect(zip) {
    var cf = zip.file("word/comments.xml");
    if (!cf) return [];
    var cdoc = FL.parse(await cf.async("string")), byId = {}, byPara = {}, list = [];
    FL.all(cdoc, "comment").forEach(function (c) {
      var ps = FL.all(c, "p"), item = { id: c.getAttributeNS(FL.W, "id"), author: c.getAttributeNS(FL.W, "author") || "", text: ps.map(function (p) { return FL.all(p, "t").map(function (t) { return t.textContent; }).join(""); }).join(" ").trim(), quote: "", section: "", replies: [], order: 1e9 };
      var last = ps[ps.length - 1];
      if (last) Array.from(last.attributes).forEach(function (a) { if (a.localName === "paraId") byPara[a.value] = item; });
      byId[item.id] = item; list.push(item);
    });
    var ext = zip.file("word/commentsExtended.xml"), parents = new Set();
    if (ext) Array.from(FL.parse(await ext.async("string")).getElementsByTagName("*")).forEach(function (e) {
      var v = {}; Array.from(e.attributes).forEach(function (a) { v[a.localName] = a.value; });
      var child = byPara[v.paraId], parent = byPara[v.paraIdParent];
      if (child && parent && child !== parent) { parent.replies.push(child); parents.add(child); }
    });
    var headings = new Set(), sf = zip.file("word/styles.xml");
    if (sf) FL.all(FL.parse(await sf.async("string")), "style").forEach(function (s) {
      var name = FL.kid(s, "name");
      if (/^(heading|title|سرتیتر|عنوان)/i.test(name ? name.getAttributeNS(FL.W, "val") : "") || FL.all(s, "outlineLvl").length) headings.add(s.getAttributeNS(FL.W, "styleId"));
    });
    var order = 0, names = Object.keys(zip.files).filter(function (n) { return /^word\/(document|footnotes|endnotes)\.xml$/.test(n); }).sort();
    for (var i = 0; i < names.length; i++) {
      var d = FL.parse(await zip.file(names[i]).async("string")), open = new Set(), section = "";
      Array.from(d.getElementsByTagName("*")).forEach(function (e) {
        if (e.namespaceURI !== FL.W) return;
        var k = e.localName, item = byId[e.getAttributeNS(FL.W, "id")];
        if (k === "p") {
          var st = FL.all(e, "pStyle")[0], text = FL.all(e, "t").map(function (t) { return t.textContent; }).join("").trim();
          if (text && ((st && headings.has(st.getAttributeNS(FL.W, "val"))) || FL.all(e, "outlineLvl").length)) section = text;
          open.forEach(function (c) { c.quote += " "; });
        } else if (k === "commentRangeStart" && item) { open.add(item); item.section = section; item.order = Math.min(item.order, order++); }
        else if (k === "commentRangeEnd" && item) open.delete(item);
        else if (k === "t") open.forEach(function (c) { if (c.quote.length < 300) c.quote += e.textContent; });
        else if (k === "commentReference" && item && item.order === 1e9) {
          var p = e; while (p && p.localName !== "p") p = p.parentNode;
          item.section = section; item.order = order++;
          if (p) item.quote = FL.all(p, "t").map(function (t) { return t.textContent; }).join("").slice(0, 300);
        }
      });
    }
    return list.filter(function (c) { return !parents.has(c); }).sort(function (a, b) { return a.order - b.order; });
  }
  function table(list) {
    var cut = function (s) { s = s.replace(/\s+/g, " ").trim(); return s.length > 220 ? s.slice(0, 217) + "…" : s; };
    return {
      head: ["ردیف", "بخش", "متن مورد اشاره", "نظر", "صاحب نظر", "پاسخ و اقدام انجام‌شده", "صفحه"],
      widths: [0.8, 1.6, 2.6, 3.1, 1.2, 2.7, 0.9], size: 20,
      rows: list.map(function (c, i) {
        var text = [c.text].concat(c.replies.map(function (r) { return "↳ " + (r.author ? r.author + ": " : "") + r.text; })).join("\n");
        return [PT.fa(i + 1), cut(c.section), cut(c.quote), text, c.author, "", ""];
      }),
    };
  }
  PT.logic = { comments: comments, revisions: revisions, collect: collect, table: table };

  if (!PT.$("run")) return;
  var $ = PT.$, cur = null;
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /\.docx$|wordprocessingml/i, bad: "فقط فایل DOCX قابل‌قبول است.",
    onFiles: function (files) {
      cur = files[0]; $("fname").textContent = cur.name + " — " + PT.bytes(cur.size);
      $("opts").hidden = false; PT.runOff(false); $("out").textContent = "";
    },
  });
  $("reply").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل DOCX را انتخاب کن.", "err");
    PT.run(async function () {
      var list = await collect(await FL.open(cur));
      if (!list.length) return PT.msg("این فایل کامنتی ندارد.", "err");
      await PR.docx("response-to-comments.docx", [{ h: "پاسخ به نظرهای استاد و داوران" }, { p: "فایل: " + cur.name }, { table: table(list) }], true);
      PT.msg("جدول " + PT.fa(list.length) + " نظر ساخته شد؛ ستون‌های «پاسخ» و «صفحه» را پر کن.", "ok");
    });
  });
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل DOCX را انتخاب کن.", "err");
    var delC = $("comments").checked, mode = $("changes").value;
    if (!delC && mode === "keep") return PT.msg("دست‌کم یکی از دو کار را انتخاب کن.", "err");
    PT.run(async function () {
      var zip = await FL.open(cur), c = 0, r = 0;
      var parts = Object.keys(zip.files).filter(function (n) { return /^word\/(document|header\d*|footer\d*|footnotes|endnotes|styles|numbering)\.xml$/.test(n); });
      for (var i = 0; i < parts.length; i++) await FL.edit(zip, parts[i], function (d) {
        if (delC) c += comments(d);
        if (mode !== "keep") r += revisions(d, mode === "accept");
      });
      if (delC) await FL.dropParts(zip, /^word\/comments(Extended|Ids|Extensible)?\.xml$/);
      if (mode !== "keep") await FL.edit(zip, "word/settings.xml", function (d) { FL.all(d, "trackRevisions").forEach(FL.remove); });
      var box = PT.done([{ blob: await FL.save(zip), name: FL.fileName(cur, "-clean") }], "فایل تمیز");
      var list = [];
      if (delC) list.push("کامنت حذف‌شده: " + PT.fa(c));
      if (mode !== "keep") list.push((mode === "accept" ? "تغییر پذیرفته‌شده: " : "تغییر ردشده: ") + PT.fa(r));
      box.appendChild(PT.el("ul", { "class": "report" }, list.map(function (t) { return PT.el("li", { text: t }); })));
    });
  });
  PT.runOff(true);
})();
