/* شمارنده‌ی کلمه و نویسه‌ی چکیده با سقف. */
(function () {
  "use strict";
  function count(t) {
    var words = String(t).split(/[\s\u200b\u00a0—]+/).filter(function (w) { return PX.hasLetter(w); }).length;
    return { words: words, chars: Array.from(String(t)).filter(function (c) { return c !== "\n" && c !== "\r"; }).length, noSpace: Array.from(String(t).replace(/\s/g, "")).length,
      sentences: String(t).split(/[.!?؟…]+(?=\s|$)|\n+/).filter(function (s) { return PX.hasLetter(s); }).length };
  }
  var PARTS = [["هدف", /هدف|\b(aim|purpose|objective)/i], ["روش", /روش|\bmethod/i], ["یافته‌ها", /یافته|نتایج|\b(results?|findings)\b/i], ["نتیجه‌گیری", /نتیجه[\s\u200c]?گیری|نتیجه می|بنابراین|\bconclu/i]];
  function structure(t) {
    var out = [];
    if (!String(t).trim()) return out;
    var miss = PARTS.filter(function (p) { return !p[1].test(t); }).map(function (p) { return p[0]; });
    out.push(miss.length ? "⚠️ نشانه‌ای از این بخش‌ها دیده نشد: " + miss.join("، ") : "✅ نشانه‌ی هدف، روش، یافته‌ها و نتیجه‌گیری هست.");
    if (/\([^()]*[,،]\s*(1[34]|19|20|۱[۳۴]|۱۹|۲۰)[0-9۰-۹]{2}\)|\[\s*[0-9۰-۹]+\s*\]/.test(t)) out.push("⚠️ در متن ارجاع هست؛ چکیده معمولاً ارجاع ندارد.");
    if (String(t).trim().split(/\n+/).length > 1) out.push("ℹ️ متن چند بند است؛ بسیاری از مجله‌ها چکیده‌ی یک‌بندی می‌خواهند.");
    return out;
  }
  PX.logic.abstract = { count: count, structure: structure };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var c = count($("src").value), custom = $("limit").value === "custom";
    $("custombox").hidden = !custom;
    var max = Math.max(1, Math.floor(TX.num(custom ? $("custom").value : $("limit").value, 250))), min = Math.max(0, Math.floor(TX.num($("min").value, 0))), over = c.words - max;
    PX.stats("stat", [["کلمه", PX.fa(c.words)], [over > 0 ? "کلمه‌ی اضافه" : "کلمه تا سقف", PX.fa(Math.abs(over))], ["نویسه با فاصله", PX.fa(c.chars)], ["نویسه بدون فاصله", PX.fa(c.noSpace)], ["جمله", PX.fa(c.sentences)]]);
    var box = $("struct"); box.textContent = "";
    var notes = structure($("src").value);
    if (notes.length) box.appendChild(PX.el("ul", { "class": "checks" }, notes.map(function (x) { return PX.el("li", { text: x }); })));
    $("total").max = max; $("total").value = Math.min(c.words, max);
    if (!c.words) PX.msg("");
    else if (over > 0) PX.msg("چکیده " + PX.fa(over) + " کلمه از سقف بیشتر است.", "err");
    else if (c.words < min) PX.msg(PX.fa(min - c.words) + " کلمه تا حداقل مانده است.", "err");
    else PX.msg("طول چکیده در محدوده است ✓", "ok");
  }
  TX.persist("abstract", ["limit", "custom", "min"]);
  PX.watch(["src", "limit", "custom", "min"], go, 100);
  PX.std({ sample: "هدف این پژوهش بررسی تأثیر بازاریابی محتوایی بر وفاداری مشتریان فروشگاه‌های اینترنتی است. روش پژوهش توصیفی پیمایشی بود و داده‌ها با پرسش‌نامه از ۳۸۴ مشتری گردآوری شد. یافته‌ها نشان داد بازاریابی محتوایی از طریق اعتماد بر وفاداری مشتریان اثر مثبت دارد." });
  go();
})();
