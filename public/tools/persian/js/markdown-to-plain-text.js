/* تبدیل Markdown به متن ساده: حذف نشانه‌های عنوان، پررنگ و کج، لینک و تصویر، کد، نقل‌قول، لیست، جدول و تگ‌های HTML؛ گزینه‌هایی برای نگه‌داشتن آدرس لینک، علامت لیست و کد. */
(function () {
  "use strict";
  var ENT = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&#39;": "'", "&apos;": "'", "&nbsp;": " ", "&zwnj;": "\u200c" };
  function inline(s, o) {
    var codes = [];
    s = s.replace(/(`+)([\s\S]+?)\1/g, function (m, t, c) { codes.push(c.replace(/^ (.*) $/, "$1")); return "\u0001" + (codes.length - 1) + "\u0001"; });
    s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|>~<])/g, function (m, c) { return "\u0002" + c.charCodeAt(0) + "\u0002"; });
    s = s.replace(/!\[([^\]]*)\]\(\s*<?[^)\s>]*>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g, function (m, a) { return o.alt ? a : ""; });
    s = s.replace(/!\[([^\]]*)\]\[[^\]]*\]/g, function (m, a) { return o.alt ? a : ""; });
    s = s.replace(/\[([^\]]*(?:\[[^\]]*\][^\]]*)*)\]\(\s*<?([^)\s>]*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g, function (m, t, u) { return o.urls && u && t !== u ? t + " (" + u + ")" : t; });
    s = s.replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1");
    s = s.replace(/<((?:https?|ftp|mailto):[^>\s]+)>/g, "$1").replace(/<br\s*\/?>/gi, "\n").replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/<!--[\s\S]*?-->/g, "");
    s = s.replace(/\[\^[^\]]+\]/g, "");
    for (var i = 0; i < 3; i++) {
      s = s.replace(/(\*\*\*|___)(?=\S)([\s\S]*?\S)\1/g, "$2").replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2").replace(/~~(?=\S)([\s\S]*?\S)~~/g, "$1");
      s = s.replace(/\*(?=[^\s*])([^*\n]*?[^\s*])\*/g, "$1").replace(/(^|[^\p{L}\p{N}_\\])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\p{L}\p{N}_])/gu, "$1$2");
    }
    s = s.replace(/\u0002(\d+)\u0002/g, function (m, n) { return String.fromCharCode(+n); });
    if (o.ent) s = s.replace(/&(?:amp|lt|gt|quot|apos|nbsp|zwnj|#39);/g, function (m) { return ENT[m]; });
    return s.replace(/\u0001(\d+)\u0001/g, function (m, i) { return codes[+i]; });
  }
  // o: {urls, alt, bullets, code, tbl: pipe|tab|space, ent, blank}
  function convert(src, o) {
    var s = src.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "").replace(/^---\n[\s\S]*?\n---[ \t]*(\n|$)/, "");
    var lines = s.split("\n"), out = [], fence = "", i, l, m;
    for (i = 0; i < lines.length; i++) {
      l = lines[i];
      m = l.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (fence) { if (m && m[1].charAt(0) === fence.charAt(0) && m[1].length >= fence.length) fence = ""; else if (o.code) out.push(l); continue; }
      if (m) { fence = m[1]; continue; }
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push(""); continue; }
      if (/^\s*=+\s*$/.test(l) || /^\s*-+\s*$/.test(l) && out.length && out[out.length - 1] !== "") { continue; }
      if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.indexOf("|") >= 0) continue;
      if (/^\s*\|.*\|\s*$/.test(l) || (l.indexOf("|") > 0 && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*\|/.test(lines[i + 1]))) {
        var cells = l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(function (c) { return inline(c.trim(), o); });
        out.push(cells.join(o.tbl === "tab" ? "\t" : o.tbl === "space" ? "  " : " | ")); continue;
      }
      l = l.replace(/^\s{0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/, "$1").replace(/^\s{0,3}#{1,6}$/, "");
      while (/^\s*>/.test(l)) l = l.replace(/^\s*>[ \t]?/, "");
      l = l.replace(/^(\s*)(?:[-*+]|\d+[.)])\s+\[( |x|X)\]\s+/, function (mm, ind, c) { return ind + (o.bullets ? (c === " " ? "☐ " : "☑ ") : ""); });
      l = l.replace(/^(\s*)[-*+]\s+/, function (mm, ind) { return ind + (o.bullets ? "• " : ""); });
      l = l.replace(/^(\s*)(\d+)[.)]\s+/, function (mm, ind, n) { return ind + (o.bullets ? n + ". " : ""); });
      if (/^\s*\[[^\]]+\]:\s*\S+/.test(l)) continue;
      l = l.replace(/^\[\^[^\]]+\]:\s*/, "");
      out.push(inline(l, o));
    }
    var r = out.join("\n").replace(/[ \t]+$/gm, "");
    if (o.blank) r = r.replace(/\n{3,}/g, "\n\n");
    return r.replace(/^\n+|\n+$/g, "");
  }
  PX.logic.md = { convert: convert };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, SAMPLE = "# عنوان اصلی\n\nاین یک **متن پررنگ**، یک *متن کج* و یک [لینک](https://pptsaz.ir \"پاورپوینت‌ساز\") است.\n\n## فهرست کارها\n- [x] نوشتن متن\n- [ ] ساخت اسلاید\n1. مرحله‌ی اول\n2. مرحله‌ی دوم\n\n> نقل‌قول مهم\n\n| نام | سن |\n|---|---|\n| سارا | ۲۴ |\n\n```js\nconsole.log(\"hi\");\n```\n\nکد درون‌خطی: `npm start`";
  function go() {
    var o = { urls: $("urls").checked, alt: $("alt").checked, bullets: $("bul").checked, code: $("code").checked, tbl: $("tbl").value, ent: $("ent").checked, blank: $("blank").checked };
    var t = convert($("src").value, o); $("dst").value = t; PX.msg("");
    var a = Array.from($("src").value).length, b = Array.from(t).length;
    PX.stats("stat", [["نویسه‌ی ورودی", PX.fa(a)], ["نویسه‌ی خروجی", PX.fa(b)], ["نشانه‌ی حذف‌شده", PX.fa(Math.max(0, a - b))]]);
  }
  $("docx").onclick = function () {
    if (!$("src").value.trim()) return PX.msg("اول متن را بچسبان.", "err");
    PD.markdownDocx($("src").value, $("font").value).then(function (b) { PD.save("document.docx", b); PX.msg("فایل Word آماده‌ی دانلود شد ✓", "ok"); }, function (e) { PX.msg(e.message || "ساخت فایل ناموفق بود.", "err"); });
  };
  $("rich").onclick = function () {
    if (!$("src").value.trim()) return PX.msg("اول متن را بچسبان.", "err");
    var html = PD.html($("src").value), text = $("dst").value;
    if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })])
      .then(function () { PX.msg("با قالب کپی شد؛ در Word بچسبان ✓", "ok"); }, function () { PX.copy(text); });
    else PX.copy(text);
  };
  PX.watch(["src", "urls", "alt", "bul", "code", "tbl", "ent", "blank"], go, 120);
  PX.std({ file: "plain-text.txt", sample: SAMPLE, clear: function () { $("dst").value = ""; } });
  go();
})();
