(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa;
  // خطی که با ؟ تمام شود (یا با «س:») پرسش است؛ خط‌های بعدی پاسخ آن
  function parse(text) {
    var out = [], cur = null;
    PX.lines(text).forEach(function (l) {
      var t = l.trim();
      if (!t) { if (cur && cur.a.length) cur.a.push(""); return; }
      var q = /^(س|سوال|سؤال|پرسش|Q)\s*[:：]\s*/i, a = /^(ج|جواب|پاسخ|A)\s*[:：]\s*/i;
      var isQ = q.test(t) || (/[؟?]$/.test(t) && !a.test(t));
      if (isQ) { cur = { q: t.replace(q, "").replace(/^(#+|[\d۰-۹]+[.)\-]|[-*•])\s*/, ""), a: [] }; out.push(cur); }
      else if (cur) cur.a.push(t.replace(a, ""));
    });
    out.forEach(function (i) { i.a = i.a.join("\n").replace(/\n{2,}/g, "\n\n").trim(); });
    return out;
  }
  function paras(a) { return a.split(/\n+/).map(function (p) { return "<p>" + S.esc(p) + "</p>"; }).join(""); }
  function build() {
    var all = parse($("src").value), items = all.filter(function (i) { return i.q && i.a; }), seen = {}, n = [];
    var dup = items.filter(function (i) { var k = S.norm(i.q); if (seen[k]) return true; seen[k] = 1; return false; }).length;
    var ld = items.length ? JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(function (i) { return { "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } }; }) }, null, 2).replace(/</g, "\\u003c") : "";
    $("json").value = ld ? '<script type="application/ld+json">\n' + ld + "\n<\/script>\n" : "";
    $("html").value = items.length ? '<section class="faq" dir="rtl">\n  <h2>پرسش‌های متداول</h2>\n' + items.map(function (i) { return "  <details>\n    <summary>" + S.esc(i.q) + "</summary>\n    " + paras(i.a) + "\n  </details>"; }).join("\n") + "\n</section>\n" : "";
    var box = $("pv"); box.textContent = "";
    items.forEach(function (i) { var d = PX.el("details", {}, [PX.el("summary", { text: i.q })]); i.a.split(/\n+/).forEach(function (p) { d.appendChild(PX.el("p", { text: p })); }); box.appendChild(d); });
    if (items.length) n.push(["good", fa(items.length) + " پرسش و پاسخ."]);
    all.filter(function (i) { return !i.a; }).forEach(function (i) { n.push(["bad", "پاسخ ندارد و کنار گذاشته شد: " + i.q]); });
    if (dup) n.push(["warn", fa(dup) + " پرسش تکراری است."]);
    if ($("src").value.trim() && !all.length) n.push(["bad", "پرسشی پیدا نشد؛ هر پرسش باید در یک خط جدا باشد و با «؟» تمام شود یا با «س:» شروع شود."]);
    S.notes("notes", n);
  }
  PX.watch(["src"], build, 200);
  S.on("smp", function () { $("src").value = "هزینه‌ی ارسال چقدر است؟\nبرای سفارش‌های بالای یک میلیون تومان رایگان است.\n\nآیا امکان مرجوع کردن هست؟\nبله؛ تا هفت روز پس از تحویل."; build(); });
  S.copyVal("jcp", "json"); S.copyVal("hcp", "html");
})();
