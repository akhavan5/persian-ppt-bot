/* نامه‌ی اداری: شماره‌ی نامه، تاریخ شمسی، برگه‌ی A4/A5، چاپ، Word و متن. */
(function () {
  "use strict";
  if (typeof document === "undefined" || !PX.$("body")) return;
  var $ = PX.$, v = BZ.val, logo = "";
  var FIELDS = ["org", "basmala", "prefix", "serial", "date", "attach", "to", "from", "subject", "greet", "body", "closing", "signer", "role", "cc", "paper"];
  TX.persist("letter", FIELDS);
  BZ.dateDefault("date");
  // شماره‌ی نامه: پیشوند / سال تاریخ نامه / ردیف
  function number() {
    var y = (PX.en(v("date")).match(/\d{4}/) || [""])[0];
    return PX.fa([v("prefix"), v("serial") ? y : "", v("serial")].filter(Boolean).join("/"));
  }
  function data() {
    return {
      meta: [["شماره", number()], ["تاریخ", PX.fa(v("date"))], ["پیوست", v("attach")]],
      org: v("org"), basmala: $("basmala").checked,
      to: v("to"), from: v("from"), subject: v("subject"), greet: v("greet"), body: v("body"), closing: v("closing"),
      signer: v("signer"), role: v("role"), cc: TE.names($("cc").value),
    };
  }
  function draw() {
    var d = data(), s = $("view");
    s.textContent = "";
    if (d.basmala) s.appendChild(BZ.el("h3", "", "بسمه تعالی"));
    var head = BZ.el("div", "dhead"), who = BZ.el("div", "dmeta"), mid = BZ.el("h3", "", d.org), meta = BZ.el("div", "dmeta");
    if (logo) who.appendChild(PX.el("img", { src: logo, alt: "لوگو" }));
    d.meta.forEach(function (m) { meta.appendChild(BZ.el("div", "", m[0] + ": " + (m[1] || "………"))); });
    s.appendChild(BZ.add(head, who, mid, meta));
    if (d.to) s.appendChild(BZ.el("div", "sec", "به: " + d.to));
    if (d.from) s.appendChild(BZ.el("div", "sec", "از: " + d.from));
    if (d.subject) s.appendChild(BZ.el("div", "sec", "موضوع: " + d.subject));
    if (d.greet) s.appendChild(BZ.el("p", "", d.greet));
    if (d.body) s.appendChild(BZ.el("div", "pre", d.body));
    if (d.closing) s.appendChild(BZ.el("p", "", d.closing));
    s.appendChild(BZ.add(BZ.el("div", "sign"), BZ.el("div", "", d.signer), BZ.el("div", "", d.role)));
    if (d.cc.length) BZ.add(s, BZ.el("div", "sec", "رونوشت:"), PX.el("ol", {}, d.cc.map(function (x) { return BZ.el("li", "", x); })));
  }
  function lines() {
    var d = data(), o = [];
    if (d.basmala) o.push("بسمه تعالی");
    if (d.org) o.push(d.org);
    d.meta.forEach(function (m) { if (m[1]) o.push(m[0] + ": " + m[1]); });
    o.push("");
    if (d.to) o.push("به: " + d.to);
    if (d.from) o.push("از: " + d.from);
    if (d.subject) o.push("موضوع: " + d.subject);
    o.push("", d.greet, d.body, d.closing, "", d.signer, d.role);
    if (d.cc.length) o.push("", "رونوشت:", d.cc.join("\n"));
    return o.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  $("next").onclick = function () {
    var n = parseInt(PX.en(v("serial")), 10);
    $("serial").value = PX.fa(isFinite(n) ? n + 1 : 1); PX.fire($("serial")); draw();
  };
  $("cp").onclick = function () { PX.copy(lines(), "متن نامه کپی شد ✓"); };
  $("print").onclick = function () { draw(); TE.print([$("view")], false, v("paper")); };
  $("docx").onclick = function () {
    var d = data(), b = [], side = 6400;
    if (d.basmala) b.push({ p: "بسمه تعالی", center: true, bold: true });
    if (d.org) b.push({ title: d.org });
    d.meta.forEach(function (m) { b.push({ p: m[0] + ": " + (m[1] || "………"), indent: side }); });
    if (d.to) b.push({ p: "به: " + d.to, bold: true });
    if (d.from) b.push({ p: "از: " + d.from, bold: true });
    if (d.subject) b.push({ p: "موضوع: " + d.subject, bold: true });
    if (d.greet) b.push({ p: d.greet });
    PX.lines(d.body).forEach(function (l) { b.push({ p: l }); });
    if (d.closing) b.push({ p: d.closing });
    b.push({ p: "" }, { p: d.signer, center: true, indent: 5400, bold: true }, { p: d.role, center: true, indent: 5400 });
    if (d.cc.length) { b.push({ p: "رونوشت:", bold: true }); d.cc.forEach(function (x, i) { b.push({ p: PX.fa(i + 1) + ". " + x }); }); }
    TE.docx("نامه-اداری.docx", b);
  };
  BZ.image("logo", function (img, url) { logo = url; draw(); });
  $("smp").onclick = function () {
    var S = { org: "شرکت نمونه", prefix: "الف", serial: "۱۲۵", attach: "ندارد", to: "مدیر محترم امور اداری", from: "واحد پشتیبانی", subject: "درخواست تأمین تجهیزات", greet: "با سلام و احترام،", body: "به استحضار می‌رساند واحد پشتیبانی برای انجام کارهای جاری به یک دستگاه چاپگر نیاز دارد. خواهشمند است دستور فرمایید اقدام لازم انجام شود.", closing: "پیشاپیش از همکاری شما سپاسگزارم.", signer: "حسین کریمی", role: "مسئول پشتیبانی", cc: "واحد مالی\nبایگانی" };
    Object.keys(S).forEach(function (k) { $(k).value = S[k]; PX.fire($(k)); });
    draw();
  };
  $("clr").onclick = function () {
    FIELDS.forEach(function (k) { if (k !== "basmala" && k !== "paper") { $(k).value = ""; PX.fire($(k)); } });
    BZ.dateDefault("date"); $("logo").value = ""; logo = ""; draw(); PX.msg("");
  };
  PX.watch(FIELDS, draw, 200);
  draw();
})();
