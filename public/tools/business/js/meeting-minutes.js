/* صورت‌جلسه‌ساز: فرم ← برگه‌ی آماده‌ی چاپ، Word و متن. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("title")) return;
  var $ = PX.$, v = BZ.val;
  var FIELDS = ["org", "title", "number", "date", "time", "place", "chair", "secretary", "present", "absent", "agenda", "notes", "next", "signs"];
  TX.persist("minutes", FIELDS);
  BZ.dateDefault("date");
  var rows = BZ.rows("rows", "minutes-rows", [{ k: "what", label: "مصوبه", wide: true }, { k: "who", label: "مسئول پیگیری" }, { k: "when", label: "مهلت" }], draw);
  function data() {
    var meta = [["شماره", v("number")], ["تاریخ", v("date")], ["ساعت", v("time")], ["مکان", v("place")], ["رئیس جلسه", v("chair")], ["دبیر جلسه", v("secretary")]]
      .filter(function (m) { return m[1]; }).map(function (m) { return m[0] + ": " + PX.fa(m[1]); });
    return {
      org: v("org"), title: v("title") || "صورت‌جلسه", meta: meta,
      present: TE.names($("present").value), absent: TE.names($("absent").value), agenda: TE.names($("agenda").value),
      notes: v("notes"), next: v("next"),
      decisions: rows.get().map(function (r, i) { return [PX.fa(i + 1), r.what || "", r.who || "", PX.fa(r.when || "")]; }),
    };
  }
  var HEAD = ["ردیف", "مصوبه", "مسئول پیگیری", "مهلت"];
  function list(items) { return PX.el("ol", {}, items.map(function (x) { return BZ.el("li", "", x); })); }
  function draw() {
    var d = data(), s = $("view");
    s.textContent = "";
    if (d.org) s.appendChild(BZ.el("h3", "", d.org));
    s.appendChild(BZ.el("h3", "", d.title));
    var meta = BZ.el("div", "meta"); d.meta.forEach(function (m) { meta.appendChild(BZ.el("span", "", m)); }); s.appendChild(meta);
    if (d.present.length) BZ.add(s, BZ.el("div", "sec", "حاضران"), BZ.el("div", "", d.present.join("، ")));
    if (d.absent.length) BZ.add(s, BZ.el("div", "sec", "غایبان"), BZ.el("div", "", d.absent.join("، ")));
    if (d.agenda.length) BZ.add(s, BZ.el("div", "sec", "دستور جلسه"), list(d.agenda));
    if (d.notes) BZ.add(s, BZ.el("div", "sec", "خلاصه‌ی مذاکرات"), BZ.el("div", "pre", d.notes));
    if (d.decisions.length) BZ.add(s, BZ.el("div", "sec", "مصوبات"), BZ.table(HEAD, d.decisions, [1]));
    if (d.next) s.appendChild(BZ.el("div", "sec", "جلسه‌ی بعد: " + PX.fa(d.next)));
    if ($("signs").checked && d.present.length) {
      var box = BZ.el("div", "signs"); d.present.forEach(function (n) { box.appendChild(BZ.el("div", "", n)); });
      BZ.add(s, BZ.el("div", "sec", "امضای حاضران"), box);
    }
  }
  function text() {
    var d = data(), o = [];
    if (d.org) o.push(d.org);
    o.push(d.title); o = o.concat(d.meta);
    if (d.present.length) o.push("", "حاضران: " + d.present.join("، "));
    if (d.absent.length) o.push("غایبان: " + d.absent.join("، "));
    if (d.agenda.length) o.push("", "دستور جلسه:", d.agenda.map(function (x, i) { return PX.fa(i + 1) + ". " + x; }).join("\n"));
    if (d.notes) o.push("", "خلاصه‌ی مذاکرات:", d.notes);
    if (d.decisions.length) o.push("", "مصوبات:", d.decisions.map(function (r) { return r[0] + ". " + r[1] + (r[2] ? " — مسئول: " + r[2] : "") + (r[3] ? " — مهلت: " + r[3] : ""); }).join("\n"));
    if (d.next) o.push("", "جلسه‌ی بعد: " + PX.fa(d.next));
    return o.join("\n");
  }
  $("add").onclick = function () { rows.add(); };
  $("cp").onclick = function () { PX.copy(text(), "متن صورت‌جلسه کپی شد ✓"); };
  $("print").onclick = function () { draw(); TE.print([$("view")]); };
  $("docx").onclick = function () {
    var d = data(), b = [];
    if (d.org) b.push({ title: d.org });
    b.push({ title: d.title });
    d.meta.forEach(function (m) { b.push({ p: m }); });
    if (d.present.length) b.push({ p: "حاضران", bold: true }, { p: d.present.join("، ") });
    if (d.absent.length) b.push({ p: "غایبان", bold: true }, { p: d.absent.join("، ") });
    if (d.agenda.length) { b.push({ p: "دستور جلسه", bold: true }); d.agenda.forEach(function (x, i) { b.push({ p: PX.fa(i + 1) + ". " + x }); }); }
    if (d.notes) { b.push({ p: "خلاصه‌ی مذاکرات", bold: true }); PX.lines(d.notes).forEach(function (l) { b.push({ p: l }); }); }
    if (d.decisions.length) b.push({ p: "مصوبات", bold: true }, { head: HEAD, rows: d.decisions, widths: [1, 6, 3, 2] });
    if (d.next) b.push({ p: "جلسه‌ی بعد: " + PX.fa(d.next), bold: true });
    if ($("signs").checked && d.present.length) b.push({ p: "امضای حاضران", bold: true }, { head: ["نام", "امضا"], rows: d.present.map(function (n) { return [n, "\n\n"]; }), widths: [2, 3] });
    TE.docx("صورت-جلسه.docx", b);
  };
  $("smp").onclick = function () {
    var S = { org: "شرکت نمونه", title: "صورت‌جلسه‌ی هماهنگی پروژه", number: "۱۲", time: "۱۰:۰۰", place: "اتاق جلسات", chair: "علی احمدی", secretary: "مریم رضایی", present: "علی احمدی\nمریم رضایی\nحسین کریمی", absent: "سارا محمدی", agenda: "بررسی پیشرفت پروژه\nتقسیم کارهای هفته‌ی بعد", notes: "گزارش پیشرفت ارائه و موانع کار بررسی شد.", next: "دوشنبه ساعت ۱۰" };
    Object.keys(S).forEach(function (k) { $(k).value = S[k]; PX.fire($(k)); });
    rows.set([{ what: "آماده‌سازی نسخه‌ی اولیه‌ی گزارش", who: "مریم رضایی", when: "۱۴۰۵/۱۰/۱۵" }, { what: "پیگیری خرید تجهیزات", who: "حسین کریمی", when: "۱۴۰۵/۱۰/۲۰" }]);
    draw();
  };
  $("clr").onclick = function () {
    FIELDS.forEach(function (k) { if (k !== "signs") { $(k).value = ""; PX.fire($(k)); } });
    BZ.dateDefault("date"); rows.set([]); PX.msg("");
  };
  PX.watch(FIELDS, draw, 200);
  draw();
})();
