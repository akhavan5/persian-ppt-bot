(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa;
  var SETS = { lower: "abcdefghijklmnopqrstuvwxyz", upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", num: "0123456789", sym: "!@#$%^&*()-_=+[]{};:,.?" };
  function make() {
    var mode = $("mode").value, n = +$("len").value, out, bits;
    if (mode === "words") {
      var w = [], c = Math.max(3, Math.min(12, +$("words").value));
      for (var i = 0; i < c; i++) w.push(window.WORDS[V.rand(window.WORDS.length)]);
      out = w.join($("sep").value); bits = c * Math.log2(window.WORDS.length);
    } else if (mode === "pin") {
      n = Math.max(4, Math.min(20, n)); out = ""; while (out.length < n) out += V.rand(10); bits = n * Math.log2(10);
    } else {
      var sets = Object.keys(SETS).filter(function (k) { return $(k).checked; }).map(function (k) { return $("amb").checked ? SETS[k].replace(/[O0oIl1|]/g, "") : SETS[k]; });
      if (!sets.length) { $("pw").value = ""; return V.note("gstate", "دست‌کم یک نوع نویسه انتخاب کن.", "bad"); }
      var all = sets.join("");
      n = Math.max(sets.length, Math.min(128, n));
      // تا وقتی از هر نوع دست‌کم یکی باشد دوباره ساخته می‌شود
      do { out = ""; for (var j = 0; j < n; j++) out += all[V.rand(all.length)]; } while (!sets.every(function (s) { return out.split("").some(function (ch) { return s.indexOf(ch) >= 0; }); }));
      bits = n * Math.log2(all.length);
    }
    $("pw").value = out; $("lenv").textContent = fa($("len").value);
    V.note("gstate", "حدود " + fa(Math.floor(bits)) + " بیت آنتروپی — " + (bits < 40 ? "فقط برای کارهای کم‌اهمیت" : bits < 60 ? "متوسط" : bits < 80 ? "خوب" : "بسیار قوی"), bits < 40 ? "bad" : bits < 60 ? "warn" : "good");
  }
  // کلید فارسی استاندارد → حرف انگلیسی همان کلید
  var FA = "ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو", EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,";
  function latin(s) { return s.replace(/[\u0600-\u06ff]/g, function (c) { var i = FA.indexOf(c); if (i >= 0) return EN[i]; var d = "۰۱۲۳۴۵۶۷۸۹".indexOf(c); return d >= 0 ? String(d) : c; }); }
  function time(sec) {
    if (sec < 1) return "کمتر از یک ثانیه";
    var u = [[31536000 * 100, "قرن"], [31536000, "سال"], [2592000, "ماه"], [86400, "روز"], [3600, "ساعت"], [60, "دقیقه"], [1, "ثانیه"]];
    for (var i = 0; i < u.length; i++) if (sec >= u[i][0]) { var v = sec / u[i][0]; return v > 1e6 ? "میلیون‌ها " + u[i][1] : fa(PX.sep(Math.round(v))) + " " + u[i][1]; }
  }
  var WARN = [["top-10 ", "جزو ۱۰ رمز پرتکرار است"], ["top-100 ", "جزو ۱۰۰ رمز پرتکرار است"], ["very common", "رمز بسیار رایجی است"], ["similar to a commonly", "شبیه رمزهای رایج است"], ["Straight rows", "کلیدهای پشت‌سرهم صفحه‌کلید دارد"], ["Short keyboard", "الگوی صفحه‌کلید دارد"], ["Repeats like", "تکرار دارد"], ["Sequences", "دنباله‌ی ساده (مثل abc یا ۱۲۳) دارد"], ["Recent years", "سال در آن هست"], ["Dates are", "تاریخ در آن هست"], ["word by itself", "یک کلمه‌ی تنهاست"], ["Names and surnames", "نام یا نام خانوادگی است"], ["Common names", "نام رایج در آن است"]];
  function check() {
    var p = $("test").value, box = $("res"); box.textContent = "";
    if (!p) return;
    var lat = latin(p), jy = [];
    for (var y = 1340; y <= 1410; y++) jy.push(String(y));
    var r = window.zxcvbn(lat.slice(0, 100), jy.concat(["iran", "tehran", "mashhad", "esfahan", "shiraz", "tabriz", "persian", "salam", "password", "ali", "reza", "mohammad", "hossein", "zahra", "fatemeh", "maryam", "sara", "esteghlal", "perspolis"]));
    var score = r.score, tips = [];
    if (/(^|\D)(09\d{9})(\D|$)/.test(lat)) { tips.push("شماره‌ی موبایل در رمز نگذار."); score = Math.min(score, 1); }
    if (/1[34]\d\d/.test(lat)) tips.push("سال شمسی (مثل سال تولد) را مهاجم اول امتحان می‌کند.");
    if (lat !== p) tips.push("تایپ فارسی روی صفحه‌کلید انگلیسی هم بررسی شد؛ مهاجم‌ها این ترفند را می‌شناسند.");
    if (p.length < 12) tips.push("دست‌کم ۱۲ نویسه بگذار.");
    var w = r.feedback.warning || "";
    WARN.some(function (x) { if (w.indexOf(x[0].trim()) >= 0) { tips.unshift(x[1] + "."); return true; } return false; });
    var names = ["بسیار ضعیف", "ضعیف", "متوسط", "خوب", "قوی"];
    box.appendChild(PX.el("div", { "class": "meter s" + score }, [PX.el("i", {})]));
    box.appendChild(PX.el("p", { "class": "note " + (score < 2 ? "bad" : score < 4 ? "warn" : "good"), text: "قدرت: " + names[score] }));
    var rows = [["حمله‌ی آنلاین محدودشده (۱۰۰ حدس در ساعت)", r.guesses / (100 / 3600)], ["حمله‌ی آنلاین بدون محدودیت (۱۰ در ثانیه)", r.guesses / 10], ["نشت پایگاه داده با هش کند", r.guesses / 1e4], ["نشت پایگاه داده با هش سریع", r.guesses / 1e10]];
    box.appendChild(PX.el("div", { "class": "tablewrap" }, [PX.el("table", {}, [PX.el("tbody", {}, rows.map(function (x) { return PX.el("tr", {}, [PX.el("th", { text: x[0] }), PX.el("td", { text: time(x[1] / 2) })]); }))])]));
    if (tips.length) box.appendChild(PX.el("ul", {}, tips.map(function (t) { return PX.el("li", { text: t }); })));
  }
  PX.watch(["mode", "len", "words", "sep", "lower", "upper", "num", "sym", "amb"], function () { sync(); make(); }, 80);
  function sync() { var m = $("mode").value; $("o-chars").hidden = m !== "random"; $("o-words").hidden = m !== "words"; $("o-len").hidden = m === "words"; }
  PX.watch(["test"], check, 200);
  V.on("gen", make); V.copy("cp", "pw");
  V.on("tst", function () { $("test").value = $("pw").value; check(); });
  $("show").addEventListener("change", function () { $("test").type = this.checked ? "text" : "password"; });
  sync(); make();
})();
