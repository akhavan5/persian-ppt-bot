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
  PT.logic = { comments: comments, revisions: revisions };

  if (!PT.$("run")) return;
  var $ = PT.$, cur = null;
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /\.docx$|wordprocessingml/i, bad: "فقط فایل DOCX قابل‌قبول است.",
    onFiles: function (files) {
      cur = files[0]; $("fname").textContent = cur.name + " — " + PT.bytes(cur.size);
      $("opts").hidden = false; PT.runOff(false); $("out").textContent = "";
    },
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
