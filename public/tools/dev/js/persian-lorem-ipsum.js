(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa;
  var SUB = "کاربران|تیم طراحی|مدیران پروژه|پژوهشگران|دانشجویان|مشتریان|این سامانه|گروه فنی|بسیاری از کسب‌وکارها|نسخه‌ی تازه|این بخش|فرایند جدید|کارشناسان|مخاطبان|نویسندگان".split("|");
  var OBJ = "تجربه‌ی کاربری|داده‌های گردآوری‌شده|ساختار صفحه|برنامه‌ی زمان‌بندی|گزارش ماهانه|محتوای آموزشی|روند ثبت سفارش|نمونه‌ی اولیه|بازخورد مخاطبان|امکانات سامانه|طرح پیشنهادی|کیفیت خدمات|فهرست نیازها|شیوه‌ی همکاری|نتایج ارزیابی".split("|");
  var ADV = "با دقت بیشتر|در مدت کوتاه|به شکل منظم|پیش از انتشار|در گام نخست|با همکاری اعضا|به‌صورت مرحله‌ای|در طول سال|بر پایه‌ی شواهد|با هزینه‌ی کمتر|از همین امروز|در عمل".split("|");
  var VERB = "بررسی می‌کنند|بهبود می‌دهند|دنبال می‌کنند|آماده می‌کنند|ارزیابی می‌کنند|به کار می‌گیرند|بازبینی می‌کنند|مقایسه می‌کنند|مستند می‌کنند|پیشنهاد می‌دهند".split("|");
  var VERB1 = "بررسی می‌کند|بهبود می‌دهد|دنبال می‌کند|آماده می‌کند|ارزیابی می‌کند|به کار می‌گیرد|بازبینی می‌کند|مقایسه می‌کند|مستند می‌کند|پیشنهاد می‌دهد".split("|");
  var LEAD = "در کنار آن،|از سوی دیگر،|به همین دلیل،|برای نمونه،|در نتیجه،|با این حال،|افزون بر این،".split("|");
  var FIRST = "علی|زهرا|محمد|فاطمه|رضا|مریم|حسین|سارا|امیر|نگار|مهدی|الهام|سعید|لیلا|حمید|شیرین|پویا|نرگس|کیان|آیدا".split("|");
  var LAST = "محمدی|حسینی|رضایی|کریمی|موسوی|احمدی|جعفری|صادقی|رحیمی|کاظمی|نوری|شریفی|قاسمی|مرادی|اکبری|حیدری|سلیمانی|یوسفی".split("|");
  var CITY = "تهران|مشهد|اصفهان|شیراز|تبریز|کرج|قم|اهواز|رشت|کرمان|یزد|همدان|ساری|ارومیه".split("|");
  function pick(a) { return a[V.rand(a.length)]; }
  var SINGLE = /^(این|نسخه|فرایند)/;
  function sentence() {
    var s = pick(SUB), v = SINGLE.test(s) ? pick(VERB1) : pick(VERB);
    return (V.rand(5) === 0 ? pick(LEAD) + " " : "") + s + " " + (V.rand(2) ? pick(ADV) + " " : "") + pick(OBJ) + " را " + v + ".";
  }
  function para() { var n = 3 + V.rand(4), o = []; while (n--) o.push(sentence()); return o.join(" "); }
  function chars(n) {
    var t = ""; while (t.length < n + 20) t += sentence() + " ";
    t = t.slice(0, n).replace(/[\s\u200c]+$/, "");
    while (t.length < n) t += t.length === n - 1 ? "." : "آ";
    return t;
  }
  function title() { return pick(OBJ) + " " + pick(["در یک نگاه", "برای تیم‌های کوچک", "و آنچه باید دانست", "از برنامه تا اجرا", "در سال پیش رو"]); }
  var rows = [];
  function make() {
    var type = $("type").value, n = Math.max(1, Math.min(type === "chars" ? 20000 : 500, +PX.en($("count").value) || 1)), list = [], html = $("fmt").value === "html", i, out;
    rows = [];
    if (type === "table") {
      var head = ["ردیف", "نام", "نام خانوادگی", "شهر", "ایمیل"];
      for (i = 1; i <= n; i++) rows.push([i, pick(FIRST), pick(LAST), pick(CITY), "user" + i + "@example.com"]);
      var f = $("fmt").value;
      if (f === "html") out = "<table>\n  <tr>" + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr>\n" + rows.map(function (r) { return "  <tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("\n") + "\n</table>";
      else if (f === "json") out = JSON.stringify(rows.map(function (r) { return { id: r[0], firstName: r[1], lastName: r[2], city: r[3], email: r[4] }; }), null, 2);
      else out = [head].concat(rows).map(function (r) { return r.join(f === "csv" ? "," : "\t"); }).join("\n");
    } else {
      if (type === "chars") list = [chars(n)];
      else for (i = 0; i < n; i++) list.push(type === "p" ? para() : type === "s" ? sentence() : type === "title" ? title() : pick(OBJ).split(" ")[0]);
      if ($("fmt").value === "json") out = JSON.stringify(list, null, 2);
      else if (html) out = type === "title" ? list.map(function (x) { return "<h2>" + x + "</h2>"; }).join("\n") : type === "s" || type === "w" ? "<ul>\n" + list.map(function (x) { return "  <li>" + x + "</li>"; }).join("\n") + "\n</ul>" : list.map(function (x) { return "<p>" + x + "</p>"; }).join("\n");
      else out = list.join(type === "p" ? "\n\n" : type === "w" ? " " : "\n");
    }
    $("dst").value = out;
    V.note("state", fa(PX.sep(out.length)) + " نویسه، " + fa(PX.sep((out.match(/\S+/g) || []).length)) + " کلمه");
  }
  PX.watch(["type", "count", "fmt"], make, 200);
  V.on("gen", make); V.copy("cp", "dst");
  V.dl("dl", "dst", function () { var f = $("fmt").value; return "lorem." + (f === "html" ? "html" : f === "json" ? "json" : f === "csv" ? "csv" : "txt"); }, "text/plain", true);
  make();
})();
