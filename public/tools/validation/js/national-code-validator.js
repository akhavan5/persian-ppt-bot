/* اعتبارسنجی کد ملی (با محل صدور) و شناسه‌ی ملی شرکت، تکی و گروهی. */
(function () {
  "use strict";
  var V = PX.id;
  function check(s) { return V.digits(s).length === 11 ? V.legal(s) : V.national(s); }
  PX.logic.validate = check;
  if (typeof document === "undefined" || !PX.$("num")) return;
  V.single(function (t) {
    var r = check(t), legal = V.digits(t).length === 11;
    V.show(r, [["نوع", legal ? "شناسه‌ی ملی شخص حقوقی (شرکت)" : "کد ملی"], ["شماره", r.ok ? r.value : "", r.value, 1], ["محل صدور (از سه رقم اول)", r.city ? r.city + (r.province ? "، استان " + r.province : "") : ""], ["توضیح", r.ok ? r.note : ""]], t);
  });
  V.bulk(check, "محل صدور");
})();
