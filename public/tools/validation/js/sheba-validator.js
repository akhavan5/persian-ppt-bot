/* اعتبارسنجی شماره‌ی شبا (mod 97) و تشخیص بانک، تکی و گروهی. */
(function () {
  "use strict";
  var V = PX.id;
  PX.logic.validate = V.sheba;
  if (typeof document === "undefined" || !PX.$("num")) return;
  V.single(function (t) {
    var r = V.sheba(t);
    V.show(r, [["بانک", r.bank], ["وضعیت بانک", r.merged ? "این بانک در " + r.merged + " ادغام شده؛ پیش از واریز، شبای تازه را از صاحب حساب بپرس" : ""], ["شبا (خوانا، برای چاپ)", r.ok ? V.group(r.value, 4) : "", V.group(r.value, 4), 1], ["شبا بدون فاصله (برای همراه‌بانک)", r.ok ? r.value : "", r.value, 1]], t);
  });
  V.bulk(V.sheba, "بانک");
})();
