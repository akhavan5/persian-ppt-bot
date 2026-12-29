/* یافتن و جایگزینی متن: حالت ساده یا regex، حساس به حروف، کل کلمه، یکسان‌سازی ی/ک و ارقام و اعراب و فاصله/نیم‌فاصله، و چند جایگزینی پشت‌سرهم (هر خط «قدیم => جدید»). */
(function () {
  "use strict";
  var FAD = "۰۱۲۳۴۵۶۷۸۹", ARD = "٠١٢٣٤٥٦٧٨٩", DIA = "[\\u064B-\\u065F\\u0670\\u0640]*";
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function variant(ch) {
    if ("یيى".indexOf(ch) >= 0) return "[یيى]";
    if ("کك".indexOf(ch) >= 0) return "[کك]";
    if (ch === " " || ch === "\u200c") return "[ \\u200c]";
    var d = FAD.indexOf(ch); if (d < 0) d = ARD.indexOf(ch); if (d < 0 && /[0-9]/.test(ch)) d = +ch;
    if (d >= 0) return "[" + d + FAD.charAt(d) + ARD.charAt(d) + "]";
    return esc(ch);
  }
  // الگو + پرچم‌ها ← RegExp (یا خطا)
  function build(find, o) {
    var src, flags = "gu" + (o.cs ? "" : "i") + (o.rx ? "m" : "");  // در حالت regex، ^ و $ ابتدا و انتهای هر خط‌اند
    if (o.rx) src = find;
    else if (o.fv) src = Array.from(find).map(function (c, i, a) { return variant(c) + (i < a.length - 1 ? DIA : ""); }).join("");
    else src = esc(find);
    if (o.ww) src = "(?<![\\p{L}\\p{N}_\\u200c])(?:" + src + ")(?![\\p{L}\\p{N}_\\u200c])";
    return new RegExp(src, flags);
  }
  function unesc(r) { return r.replace(/\\n/g, "\n").replace(/\\t/g, "\t"); }
  // یک قانون روی متن ← {text, n}
  function apply(text, find, rep, o) {
    if (!find) return { text: text, n: 0 };
    var re = build(find, o), n = (text.match(re) || []).length, r = unesc(rep);
    return { text: text.replace(re, o.rx ? r : function () { return r; }), n: n };
  }
  function parseRules(s) {
    return PX.lines(s).map(function (l) { var i = l.search(/\s*(=>|→|\t)\s*/), m = l.match(/\s*(=>|→|\t)\s*/); return m && l.trim() ? [l.slice(0, i), l.slice(i + m[0].length)] : null; }).filter(function (x) { return x && x[0]; });
  }
  function run(text, o) {
    if (o.multi) {
      var rs = parseRules(o.rules || ""), total = 0, t = text;
      rs.forEach(function (r) { var x = apply(t, r[0], r[1], o); t = x.text; total += x.n; });
      return { text: t, n: total, rules: rs.length };
    }
    var x = apply(text, o.find || "", o.rep || "", o); x.rules = 1; return x;
  }
  // همان قانون‌ها برای فایل Word
  function docxRules(o) {
    var pairs = o.multi ? parseRules(o.rules || "") : o.find ? [[o.find, o.rep || ""]] : [];
    return pairs.map(function (p) { return { re: build(p[0], o), rep: unesc(p[1]), groups: o.rx }; });
  }
  PX.logic.fr = { run: run, build: build, parseRules: parseRules, docxRules: docxRules };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function opts() { return { rx: $("rx").checked, cs: $("cs").checked, ww: $("ww").checked, fv: $("fv").checked && !$("rx").checked, multi: $("multi").checked, find: $("find").value, rep: $("rep").value, rules: $("rules").value }; }
  function go() {
    var o = opts(); $("fv").disabled = o.rx; $("rulebox").hidden = !o.multi; $("one").hidden = o.multi;
    if (!o.multi && !o.find) { $("dst").value = $("src").value; PX.stats("stat", []); PX.msg(""); return; }
    try {
      var r = run($("src").value, o); $("dst").value = r.text; PX.msg("");
      PX.stats("stat", [["مورد پیداشده و جایگزین‌شده", PX.fa(r.n)], ["قانون اجراشده", PX.fa(r.rules)], ["نویسه‌ی نتیجه", PX.fa(Array.from(r.text).length)]]);
      if (!r.n) PX.msg("موردی پیدا نشد. حروف بزرگ و کوچک یا گزینه‌ی «کل کلمه» را بررسی کن.", "err");
    } catch (e) {
      $("dst").value = ""; PX.stats("stat", []);
      PX.msg(/lookbehind|Invalid regular|Invalid group|Unterminated|Nothing to repeat|Invalid escape/i.test(e.message) || e instanceof SyntaxError ? "الگوی regex معتبر نیست یا مرورگر از آن پشتیبانی نمی‌کند: " + e.message : e.message, "err");
    }
  }
  PX.watch(["src", "find", "rep", "rx", "cs", "ww", "fv", "multi", "rules"], go, 150);
  PX.std({ file: "replaced.txt", sample: "كتاب ها و كتابخانه ي ما\nقیمت: ۱۲۰ تومان و 120 تومان\nمی خواهم و می‌خواهم", clear: function () { $("dst").value = ""; } });
  $("go").onclick = go;
  var PRESET = "ك => ک\nي => ی\n[ \\t]{2,} =>  \n +([،؛.!؟:]) => $1\n(^| )(ن?می) (?=[\\u0600-\\u06FF]) => $1$2\u200c\n([\\u0600-\\u06FF]) (ها|های|هایی|تر|ترین)(?![\\u0600-\\u06FF]) => $1\u200c$2";
  $("preset").onclick = function () { $("multi").checked = true; $("rx").checked = true; $("ww").checked = false; $("rules").value = PRESET; go(); PX.msg("قانون‌های رایج اصلاح فارسی گذاشته شد؛ نتیجه را مرور کن.", "ok"); };
  $("file").addEventListener("change", function () {
    var f = this.files[0], input = this; if (!f) return;
    var rules; try { rules = docxRules(opts()); } catch (e) { input.value = ""; return PX.msg("الگوی regex معتبر نیست: " + e.message, "err"); }
    input.value = "";
    if (!rules.length) return PX.msg("اول عبارت یافتن یا قانون‌ها را بنویس، بعد فایل را انتخاب کن.", "err");
    PD.replace(f, rules).then(function (r) {
      if (!r.n) return PX.msg("در این فایل موردی پیدا نشد.", "err");
      PD.save(f.name.replace(/\.docx$/i, "") + "-replaced.docx", r.blob);
      PX.msg(PX.fa(r.n) + " مورد در فایل Word جایگزین شد؛ قالب‌بندی حفظ شده است.", "ok");
    }, function (e) { PX.msg(e.message, "err"); });
  });
  go();
})();
