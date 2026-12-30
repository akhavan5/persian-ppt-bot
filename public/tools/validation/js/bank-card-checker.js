/* تشخیص بانک و بررسی رقم کنترل شماره‌ی کارت؛ بدون ذخیره‌ی شماره. */
(function () {
  "use strict";
  var V = PX.id;
  PX.logic.validate = V.card;
  if (typeof document === "undefined" || !PX.$("num")) return;
  V.single(function (t) {
    var r = V.card(t);
    V.show(r, [["بانک صادرکننده", r.bank || (r.value.length >= 6 ? "پیش‌شماره در فهرست نیست" : "")], ["شماره (خوانا)", r.ok ? V.group(r.value, 4) : "", V.group(r.value, 4), 1], ["شماره بدون فاصله", r.ok ? r.value : "", r.value, 1], ["نسخه‌ی پوشیده برای ارسال رسید", r.ok ? r.value.slice(0, 6) + "******" + r.value.slice(-4) : "", r.ok ? r.value.slice(0, 6) + "******" + r.value.slice(-4) : "", 1]], t);
  });
  V.bulk(V.card, "بانک");
})();
