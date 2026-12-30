/* قیمت‌گذاری: قیمت فروش از روی بهای تمام‌شده با حاشیه‌ی سود یا درصد افزوده، کمیسیون، تخفیف برنامه‌ریزی‌شده، ارزش افزوده و گرد کردن؛ برای یک یا چند کالا. */
(function () {
  "use strict";
  var F = PX.fin;
  // o: {cost, type: margin|markup, pct, fee, disc, vat, step}
  function price(o) {
    var fee = o.fee / 100, p = o.pct / 100, disc = o.disc / 100;
    var den = o.type === "margin" ? 1 - fee - p : 1 - fee;
    if (!(den > 0) || disc >= 1) return null;
    var sale = o.type === "margin" ? o.cost / den : o.cost * (1 + p) / den;
    var step = o.step || 1, list = Math.ceil(sale / (1 - disc) / step - 1e-9) * step;
    sale = list * (1 - disc);
    var commission = sale * fee, profit = sale - commission - o.cost;
    return { list: list, sale: sale, commission: commission, profit: profit, margin: profit / sale * 100, markup: profit / o.cost * 100, withVat: list * (1 + o.vat / 100), maxDisc: Math.max(0, (1 - o.cost / (list * (1 - fee))) * 100) };
  }
  PX.logic.pricing = { price: price };

  if (typeof document === "undefined" || !PX.$("costs")) return;
  var $ = PX.$, out = [], bulkOut = [];
  function opts(cost) { return { cost: cost, type: $("type").value, pct: F.val("pct"), fee: F.val("fee") || 0, disc: F.val("disc") || 0, vat: F.val("vat") || 0, step: +$("step").value }; }
  function run() {
    var items = F.items($("costs").value), cost = items.reduce(function (a, x) { return a + x.v; }, 0), o = opts(cost);
    var r = cost > 0 && o.pct >= 0 ? price(o) : null; out = [];
    $("csum").textContent = items.length ? "بهای تمام‌شده‌ی هر واحد: " + F.fmt(cost) + " تومان" + F.skipNote($("costs").value) : F.skipNote($("costs").value);
    if (!r) { PX.stats("stat", []); PX.msg(cost > 0 ? "جمع حاشیه‌ی سود و کمیسیون باید کمتر از ۱۰۰٪ و تخفیف هم کمتر از ۱۰۰٪ باشد." : "هزینه‌ها را خط‌به‌خط بنویس (عنوان: مبلغ).", "err"); }
    else {
      PX.msg("");
      var st = [["قیمت درج‌شده (تومان)", F.fmt(r.list)]];
      if (o.disc) st.push(["قیمت پس از تخفیف", F.fmt(r.sale)]);
      if (o.fee) st.push(["کمیسیون", F.fmt(r.commission)]);
      st.push(["سود خالص هر واحد", F.fmt(r.profit)], ["حاشیه‌ی سود (از فروش)", F.fmt(r.margin, 1) + "٪"], ["افزوده روی هزینه", F.fmt(r.markup, 1) + "٪"], ["حداکثر تخفیف بدون زیان", F.fmt(Math.floor(r.maxDisc * 10) / 10, 1) + "٪"]);
      if (o.vat) st.push(["قیمت با ارزش افزوده", F.fmt(r.withVat)]);
      PX.stats("stat", st);
      out = [["عنوان", "مبلغ"]].concat(items.map(function (x) { return [x.name, x.v]; }), [["بهای تمام‌شده", cost], ["قیمت درج‌شده", r.list], ["قیمت پس از تخفیف", Math.round(r.sale)], ["کمیسیون", Math.round(r.commission)], ["سود خالص", Math.round(r.profit)], ["قیمت با ارزش افزوده", Math.round(r.withVat)]]);
    }
    var list = F.items($("bulk").value);
    bulkOut = list.map(function (x) { var y = x.v > 0 ? price(opts(x.v)) : null; return y ? [x.name, x.v, y.list, Math.round(y.sale), Math.round(y.profit), Math.round(y.withVat)] : null; }).filter(Boolean);
    $("bw").hidden = !bulkOut.length;
    F.table("btbl", bulkOut.map(function (b) { return [b[0], F.fmt(b[1]), F.fmt(b[2]), F.fmt(b[4])]; }));
  }
  F.init("pricing", ["costs", "type", "pct", "fee", "disc", "vat", "step", "bulk"], run);
  F.on("csv", function () { F.csv("price.csv", out); });
  F.on("bcsv", function () { F.csv("price-list.csv", [["کالا", "بهای تمام‌شده", "قیمت درج‌شده", "قیمت پس از تخفیف", "سود هر واحد", "با ارزش افزوده"]].concat(bulkOut)); });
})();
