/* جدول فراوانی از داده‌ی خام: فراوانی، درصد، درصد تجمعی و طبقه‌بندی عددی. */
(function () {
  "use strict";
  function values(text) { return String(text).split(/[\n\r\t,;،؛]+/).map(function (s) { return s.trim().replace(/\s+/g, " ").replace(/[يى]/g, "ی").replace(/ك/g, "ک"); }).filter(Boolean); }
  function count(list, order) {
    var map = new Map();
    list.forEach(function (v) { var n = ST.num(v), k = n === null ? v : String(n); map.set(k, (map.get(k) || 0) + 1); });
    var out = Array.from(map, function (e) { return { value: e[0], count: e[1] }; });
    var byValue = function (a, b) { return a.value.localeCompare(b.value, "fa", { numeric: true }) ; };
    if (out.every(function (x) { return ST.num(x.value) !== null; })) byValue = function (a, b) { return Number(a.value) - Number(b.value); };
    if (order === "value") out.sort(byValue); else if (order === "count") out.sort(function (a, b) { return b.count - a.count || byValue(a, b); });
    return out;
  }
  // طبقه‌های هم‌عرض؛ k=0 یعنی قاعده‌ی استورجس
  function classes(nums, k) {
    var min = Math.min.apply(null, nums), max = Math.max.apply(null, nums);
    k = k || Math.ceil(1 + 3.322 * Math.log10(nums.length));
    var w = (max - min) / k || 1, out = [];
    for (var i = 0; i < k; i++) out.push({ from: min + i * w, to: i === k - 1 ? max : min + (i + 1) * w, count: 0 });
    nums.forEach(function (x) { out[Math.min(k - 1, Math.floor((x - min) / w + 1e-9))].count++; });
    return out;
  }
  PX.logic.freq = { values: values, count: count, classes: classes };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$;
  function go() {
    var list = values($("src").value), head = $("header").checked && list.length ? list.shift() : "", mode = $("mode").value;
    $("kbox").hidden = mode !== "classes";
    PX.msg("");
    if (!list.length) return ST.render([]);
    var items, first = head || "مقدار";
    if (mode === "classes") {
      var nums = list.map(ST.num);
      if (nums.some(function (n) { return n === null; })) { ST.render([]); return PX.msg("طبقه‌بندی فقط برای داده‌ی عددی است.", "err"); }
      var k = Math.floor(ST.num($("k").value) || 0);
      items = classes(nums, k > 0 ? Math.min(k, 50) : 0).map(function (c, i, a) { return { value: ST.f(c.from, 2) + " تا " + (i === a.length - 1 ? "" : "کمتر از ") + ST.f(c.to, 2), count: c.count }; });
      first = head || "طبقه";
    } else items = count(list, $("order").value).map(function (x) { return { value: ST.num(x.value) === null ? x.value : PX.fa(x.value), count: x.count }; });
    var cum = 0;
    var rows = items.map(function (x) { cum += x.count; return [x.value, PX.fa(x.count), ST.f(x.count / list.length * 100, 1), ST.f(cum / list.length * 100, 1)]; });
    rows.push(["جمع", PX.fa(list.length), "۱۰۰", ""]);
    var top = items.reduce(function (a, b) { return b.count > a.count ? b : a; });
    ST.render([{ title: "جدول فراوانی", head: [first, "فراوانی", "درصد", "درصد تجمعی"], rows: rows },
      ST.report(["از مجموع " + PX.fa(list.length) + " مورد، بیشترین فراوانی «" + (head || "متغیر") + "» مربوط به «" + top.value + "» با " + PX.fa(top.count) + " مورد (" + ST.f(top.count / list.length * 100, 1) + " درصد) بود."])]);
  }
  PX.watch(["src", "mode", "order", "k", "header"], go, 250);
  ST.wire("frequency-table");
  ST.sample({ src: "کارشناسی\nارشد\nکارشناسی\nدکتری\nکارشناسی\nارشد\nکارشناسی\nدیپلم" }, go);
  go();
})();
