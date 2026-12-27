/* راست‌چین‌سازی و اصلاح ارقام و حروف در DOCX. پاراگراف‌های انگلیسی دست نمی‌خورند. */
(function () {
  "use strict";
  var FA = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF\uFB50-\uFDFF\uFE70-\uFEFC]/, LATIN = /[A-Za-z]/;
  var PPR = "pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange".split(" ");
  var RPR = "rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath".split(" ");
  var TBL = "tblStyle tblpPr tblOverlap bidiVisual tblStyleRowBandSize tblStyleColBandSize tblW jc tblCellSpacing tblInd tblBorders shd tblLayout tblCellMar tblLook tblCaption tblDescription tblPrChange".split(" ");
  var SECT = "headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange".split(" ");
  // عددهای چسبیده به حروف لاتین، نشانی‌ها و ایمیل‌ها لاتین می‌مانند
  function digits(t) {
    return t.replace(/(https?:\/\/|www\.)\S+|\S+@\S+|[A-Za-z][A-Za-z0-9_.\-\/:]*|[0-9]+[A-Za-z][A-Za-z0-9]*|([0-9٠-٩])/g, function (m, _, d) {
      if (d === undefined) return m;
      var i = "0123456789".indexOf(d); if (i < 0) i = "٠١٢٣٤٥٦٧٨٩".indexOf(d); return "۰۱۲۳۴۵۶۷۸۹"[i];
    });
  }
  function letters(t) { return t.replace(/[يى]/g, "ی").replace(/ك/g, "ک"); }
  // o: {rtl, digits, letters, tables, font}
  function fix(doc, o) {
    var stat = { p: 0, digits: 0, letters: 0, tables: 0 };
    FL.all(doc, "p").forEach(function (p) {
      var ts = FL.all(p, "t"), all = ts.map(function (t) { return t.textContent; }).join(""), fa = FA.test(all);
      // خانه‌ی فقط‌عددی در جدول فارسی هم اصلاح می‌شود
      if (!fa) {
        var tbl = p.parentNode; while (tbl && tbl.localName !== "tbl") tbl = tbl.parentNode;
        if (!tbl || LATIN.test(all) || !/[0-9٠-٩]/.test(all) || !FA.test(tbl.textContent)) return;
      }
      // پاراگراف انگلیسیِ دارای یک نقل‌قول فارسی، راست‌چین نمی‌شود
      var faN = (all.match(new RegExp(FA.source, "g")) || []).length, enN = (all.match(/[A-Za-z]/g) || []).length, mainly = !fa || faN >= enN * 0.5;
      ts.forEach(function (t) {
        var s = t.textContent, n = s;
        if (o.letters) { var l = letters(n); if (l !== n) { stat.letters++; n = l; } }
        if (o.digits && mainly) { var d = digits(n); if (d !== n) { stat.digits += (n.match(/[0-9٠-٩]/g) || []).length - (d.match(/[0-9٠-٩]/g) || []).length || 1; n = d; } }
        if (n !== s) t.textContent = n;
      });
      if (!o.rtl || !mainly) return;
      var pPr = FL.kid(p, "pPr"); if (!pPr) { pPr = doc.createElementNS(FL.W, "w:pPr"); p.insertBefore(pPr, p.firstChild); }
      var old = FL.kid(pPr, "bidi"), was = old && !/^(0|false|off)$/.test(old.getAttributeNS(FL.W, "val") || "");
      if (!was) {
        var b = FL.ensure(pPr, "bidi", PPR); b.removeAttributeNS(FL.W, "val");
        // در پاراگراف راست‌به‌چپ، right یعنی انتهای سطر (چپ)؛ به start برمی‌گردد
        var jc = FL.kid(pPr, "jc"); if (jc && /^(right|end)$/.test(jc.getAttributeNS(FL.W, "val"))) jc.setAttributeNS(FL.W, "w:val", "left");
        stat.p++;
      }
      FL.all(p, "r").forEach(function (r) {
        var text = FL.all(r, "t").map(function (t) { return t.textContent; }).join("");
        if (!text || (LATIN.test(text) && !FA.test(text))) return;
        var rPr = FL.kid(r, "rPr"); if (!rPr) { rPr = doc.createElementNS(FL.W, "w:rPr"); r.insertBefore(rPr, r.firstChild); }
        FL.ensure(rPr, "rtl", RPR).removeAttributeNS(FL.W, "val");
        if (o.font) FL.ensure(rPr, "rFonts", RPR).setAttributeNS(FL.W, "w:cs", o.font);
      });
    });
    if (o.rtl && o.tables) FL.all(doc, "tbl").forEach(function (t) {
      var pr = FL.kid(t, "tblPr"); if (!pr || !FA.test(t.textContent) || FL.kid(pr, "bidiVisual")) return;
      FL.ensure(pr, "bidiVisual", TBL); stat.tables++;
    });
    if (o.rtl && FA.test(doc.documentElement.textContent)) FL.all(doc, "sectPr").forEach(function (s) { if (s.parentNode.localName !== "sectPrChange") FL.ensure(s, "bidi", SECT); });
    return stat;
  }
  PT.logic = { fix: fix, digits: digits };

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
    PT.run(async function () {
      var o = { rtl: $("rtl").checked, digits: $("digits").checked, letters: $("letters").checked, tables: $("tables").checked, font: $("font").value };
      var zip = await FL.open(cur), sum = { p: 0, digits: 0, letters: 0, tables: 0 }, parts = FL.storyParts(zip);
      for (var i = 0; i < parts.length; i++) await FL.edit(zip, parts[i], function (d) { var s = fix(d, o); for (var k in s) sum[k] += s[k]; });
      var box = PT.done([{ blob: await FL.save(zip), name: FL.fileName(cur, "-rtl") }], "فایل اصلاح‌شده");
      box.appendChild(PT.el("ul", { "class": "report" }, [["پاراگراف راست‌چین‌شده", sum.p], ["رقم فارسی‌شده", sum.digits], ["بخش متن با «ی» و «ک» اصلاح‌شده", sum.letters], ["جدول راست‌به‌چپ‌شده", sum.tables]].map(function (x) { return PT.el("li", { text: x[0] + ": " + PT.fa(x[1]) }); })));
    });
  });
  PT.runOff(true);
})();
