/* کلیدواژه‌یاب بسامدی: واژه‌ها و عبارت‌های دو و سه‌کلمه‌ای پرتکرار، بدون واژه‌های عمومی. */
(function () {
  "use strict";
  var STOP = new Set(("و در به از که این آن با را برای است بود شد شده می های ها تا بر یک نیز هم اما یا اگر چه هر همه دیگر خود ما آنها آن‌ها وی او بین طی پس پیش روی زیر مورد توسط دارد داشت دارند داشتند باشد باشند شود شوند می‌شود می‌شوند کرد کردند کرده کند کنند می‌کند می‌کنند گردید گردد است. بوده بودند هستند نیست شدند دهد داد دادند می‌دهد نشان حاضر حال هدف روش نتایج نتیجه یافته یافته‌ها پژوهش تحقیق مطالعه بررسی انجام استفاده داده داده‌ها اساس عنوان طریق دست صورت دارای ازجمله جمله همچنین بنابراین دو سه چند بسیار بیشتر کمتر نسبت لحاظ وجود ایجاد میان مقاله " +
    "the a an and or of to in on for with is are was were be been being this that these those it its as by at from we our their they has have had which who whom can may will would could should not no than then also between among using used use study research results result method methods findings aim paper based two three more most such each other into during however therefore thus show shows showed").split(" "));
  function norm(t) { return t.replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F]/g, "").toLowerCase(); }
  // «ها» و «های» جدا از شکل مفرد شمرده نشوند
  function stem(w) { return w.replace(/\u200c(ها|های|هایی|هایش|هایشان)$/, ""); }
  function extract(text, top) {
    var freq = {};
    norm(String(text)).split(/[.!?؟؛;،,:()\[\]«»"“”\n\r\/]+/).forEach(function (chunk) {
      var words = (chunk.match(/[\p{L}\p{N}\u200c'’-]+/gu) || []).map(function (w) { return w.replace(/^[\u200c'’-]+|[\u200c'’-]+$/g, ""); });
      function good(w) { return w.length > 1 && !STOP.has(w) && !STOP.has(stem(w)) && !/^[\d۰-۹-]+$/.test(w); }
      for (var i = 0; i < words.length; i++) for (var n = 1; n <= 3 && i + n <= words.length; n++) {
        var g = words.slice(i, i + n);
        if (!good(g[0]) || !good(g[n - 1])) continue;
        var key = g.map(stem).join(" ");
        (freq[key] = freq[key] || { term: key, n: n, count: 0 }).count++;
      }
    });
    var list = Object.keys(freq).map(function (k) { return freq[k]; }).filter(function (x) { return x.n === 1 || x.count > 1; });
    list.sort(function (a, b) { return b.count * (1 + (b.n - 1) * 0.8) - a.count * (1 + (a.n - 1) * 0.8) || b.n - a.n; });
    var out = [];
    list.some(function (x) {
      // واژه‌ای که تقریباً همیشه درون عبارتِ انتخاب‌شده می‌آید تکرار نشود
      var inside = out.some(function (y) { return (" " + y.term + " ").indexOf(" " + x.term + " ") >= 0 && x.count <= y.count; });
      if (!inside) out.push(x);
      return out.length >= top;
    });
    return out;
  }
  PX.logic.keywords = { extract: extract };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var list = extract($("src").value, Math.min(20, Math.max(3, +$("top").value || 6)));
    $("dst").value = list.length ? "کلیدواژه‌ها: " + list.map(function (x) { return x.term; }).join("، ") : "";
    TX.table("view", ["کلیدواژه", "تکرار"], list.map(function (x) { return [x.term, PX.fa(x.count)]; }));
  }
  PX.watch(["src", "top"], go, 200);
  PX.std({ file: "keywords.txt", bom: true, clear: function () { $("dst").value = ""; }, sample: "هدف این پژوهش بررسی تأثیر بازاریابی محتوایی بر وفاداری مشتریان است. بازاریابی محتوایی با ایجاد اعتماد مشتریان، رابطه‌ی بلندمدت می‌سازد. داده‌ها از مشتریان فروشگاه‌های اینترنتی گردآوری شد. یافته‌ها نشان داد اعتماد مشتریان در رابطه‌ی بازاریابی محتوایی و وفاداری مشتریان نقش میانجی دارد. فروشگاه‌های اینترنتی می‌توانند با بازاریابی محتوایی وفاداری را افزایش دهند." });
  go();
})();
