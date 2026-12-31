(function () {
  "use strict";
  var C = PX.cal, D = PX.logic.date, $ = PX.$, fa = PX.fa;
  var CITY = [["تهران", 35.6892, 51.389], ["مشهد", 36.297, 59.6062], ["اصفهان", 32.6546, 51.668], ["کرج", 35.84, 50.9391], ["شیراز", 29.5918, 52.5837], ["تبریز", 38.08, 46.2919], ["قم", 34.6399, 50.8759], ["اهواز", 31.3183, 48.6706], ["کرمانشاه", 34.3142, 47.065], ["ارومیه", 37.5527, 45.076], ["رشت", 37.2808, 49.5832], ["کرمان", 30.2839, 57.0834], ["زاهدان", 29.4963, 60.8629], ["همدان", 34.7983, 48.5148], ["یزد", 31.8974, 54.3569], ["اردبیل", 38.2498, 48.2933], ["بندرعباس", 27.1865, 56.2808], ["اراک", 34.0954, 49.7013], ["زنجان", 36.6736, 48.4787], ["سنندج", 35.3219, 46.9862], ["قزوین", 36.2688, 50.0041], ["خرم‌آباد", 33.4878, 48.3558], ["گرگان", 36.8387, 54.4348], ["ساری", 36.5633, 53.0601], ["بجنورد", 37.475, 57.3314], ["بوشهر", 28.9234, 50.8203], ["بیرجند", 32.8663, 59.2211], ["ایلام", 33.6374, 46.4227], ["شهرکرد", 32.3256, 50.8644], ["سمنان", 35.5769, 53.392], ["یاسوج", 30.6682, 51.588]];
  var NAMES = [["fajr", "اذان صبح"], ["sunrise", "طلوع آفتاب"], ["dhuhr", "اذان ظهر"], ["sunset", "غروب آفتاب"], ["maghrib", "اذان مغرب"], ["midnight", "نیمه‌شب شرعی"]];
  var month = [], cur = "";
  CITY.forEach(function (c, i) { $("city").appendChild(PX.el("option", { value: String(i), text: c[0] })); });
  $("city").appendChild(PX.el("option", { value: "x", text: "مختصات دلخواه" }));
  function num(id) { var t = PX.en($(id).value).trim().replace("٫", ".").replace("−", "-"); return /^-?\d+(\.\d+)?$/.test(t) ? +t : NaN; }
  function pick() { var c = CITY[+$("city").value]; if (c) { $("lat").value = c[1]; $("lng").value = c[2]; $("tz").value = "3.5"; } render(); }
  function render() {
    var box = $("out"); box.textContent = ""; month = []; cur = ""; $("mout").textContent = "";
    var r = C.read($("date").value) || { c: C.today() }, lat = num("lat"), lng = num("lng"), tz = num("tz");
    if (r.error) return box.appendChild(C.err(r.error));
    if (!(Math.abs(lat) <= 66 && Math.abs(lng) <= 180 && Math.abs(tz) <= 14)) return box.appendChild(C.err("عرض جغرافیایی (تا ۶۶ درجه)، طول و اختلاف ساعت را درست وارد کن."));
    var c = r.c, t = C.prayer(c.num, lat, lng, tz), name = CITY[+$("city").value] ? CITY[+$("city").value][0] : fa(lat + "، " + lng);
    cur = "اوقات شرعی " + name + " — " + C.long(c) + "\n" + NAMES.map(function (n) { return n[1] + ": " + C.hm(t[n[0]]); }).join("\n");
    box.appendChild(PX.el("h3", { text: name + " — " + C.long(c) }));
    box.appendChild(PX.el("div", { "class": "times" }, NAMES.map(function (n) { return PX.el("div", {}, [PX.el("span", { text: n[1] }), PX.el("b", { text: C.hm(t[n[0]]) })]); })));
    for (var d = 1; d <= D.jLen(c.j.jy, c.j.jm); d++) {
      var x = D.convert({ type: "j", y: c.j.jy, m: c.j.jm, d: d }), v = C.prayer(x.num, lat, lng, tz);
      month.push([fa(d), C.WD[x.wd]].concat(NAMES.map(function (n) { return C.hm(v[n[0]]); })));
    }
    $("mout").appendChild(PX.el("h3", { text: "جدول " + C.JM[c.j.jm - 1] + " " + fa(c.j.jy) + " — " + name }));
    $("mout").appendChild(C.table(head(), month));
  }
  function head() { return ["روز", "هفته"].concat(NAMES.map(function (n) { return n[1]; })); }
  $("city").addEventListener("change", pick);
  PX.watch(["date", "tz"], render, 200);
  ["lat", "lng"].forEach(function (id) {
    $(id).addEventListener("input", PX.debounce(function () {
      var m = PX.en($(id).value).match(/^\s*(-?\d+\.\d+)\s*[,،]\s*(-?\d+\.\d+)\s*$/);
      if (m) { $("lat").value = m[1]; $("lng").value = m[2]; }
      $("city").value = "x"; render();
    }, 300));
  });
  C.on("cp", function () { cur ? PX.copy(cur) : PX.msg("اول مکان و تاریخ را درست وارد کن.", "err"); });
  C.on("csv", function () { month.length ? PX.download("prayer-times.csv", C.csv([head()].concat(month)), "text/csv", true) : PX.msg("جدولی ساخته نشده است.", "err"); });
  C.on("print", function () { window.print(); });
  $("date").value = C.fj(C.today()); pick();
})();
