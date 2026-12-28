/* فرم پروپوزال ← Word و PDF. PDF روی بوم مرورگر صفحه‌بندی می‌شود تا حروف فارسی درست و چسبیده بمانند. */
(function () {
  "use strict";
  var $ = PX.$, W = 595.28, H = 841.89, M = 57, busy = false;
  var META = [["uni", "دانشگاه و دانشکده"], ["author", "دانشجو"], ["major", "رشته و مقطع"], ["sup", "استاد راهنما"], ["adv", "استاد مشاور"], ["kw", "کلیدواژه‌ها"]];
  var SECTIONS = [["problem", "بیان مسئله"], ["need", "اهمیت و ضرورت پژوهش"], ["background", "پیشینه‌ی پژوهش"], ["novelty", "جنبه‌ی نوآوری"], ["goals", "اهداف پژوهش"], ["questions", "سؤال‌های پژوهش"], ["hypo", "فرضیه‌های پژوهش"], ["defs", "تعریف مفهومی و عملیاتی متغیرها"], ["method", "روش پژوهش"], ["pop", "جامعه، نمونه و روش نمونه‌گیری"], ["tools", "ابزار گردآوری و روش تحلیل داده‌ها"], ["refs", "منابع"]];
  var LISTS = { goals: 1, questions: 1, hypo: 1 };
  function v(id) { return $(id).value.trim(); }
  // داده‌ی ابزارهای دیگرِ همین مرورگر که کاربر تیک زده است
  function extras() {
    var out = [];
    if ($("xvar").checked) {
      var vars = (TX.load("variables") || []).filter(function (x) { return String(x.name).trim(); });
      if (vars.length) out.push({ h: "متغیرهای پژوهش" }, { table: { head: ["متغیر", "نقش", "مقیاس", "تعریف عملیاتی"], widths: [2, 1, 1, 4], rows: vars.map(function (x) { return [x.name, x.role, x.scale, x.def]; }) } });
    }
    if ($("xgantt").checked) {
      var o = TX.load("gantt-opt") || {};
      var t = PR.ganttTable((TX.load("gantt") || []).map(function (r) { return { name: String(r.name).trim(), start: TX.num(r.start, 0), len: TX.num(r.len, 0) }; }),
        { month: o.month != null ? +o.month : -1, year: Math.floor(TX.num(o.year, 1405)), color: o.color });
      if (t) out.push({ h: "زمان‌بندی پژوهش" }, { table: t });
    }
    if ($("xbudget").checked) {
      var rows = (TX.load("budget") || []).filter(function (r) { return String(r.name).trim() && String(r.price).trim(); });
      if (rows.length) {
        var b = TX.load("budget-opt") || {}, cur = b.cur || "تومان", n = function (s) { return parseFloat(PX.en(String(s)).replace(/[,٬\s]/g, "").replace("٫", ".")) || 0; };
        var sum = 0, body = rows.map(function (r) { var line = Math.round((String(r.qty).trim() === "" ? 1 : n(r.qty)) * n(r.price)); sum += line; return [r.name, PX.fa(PX.sep(line, "٬"))]; });
        var extra = Math.round(sum * Math.min(100, n(b.pct != null ? b.pct : 10)) / 100);
        if (extra) body.push(["پیش‌بینی‌نشده", PX.fa(PX.sep(extra, "٬"))]);
        body.push(["جمع کل", PX.fa(PX.sep(sum + extra, "٬"))]);
        out.push({ h: "بودجه‌ی پژوهش" }, { table: { head: ["شرح", "مبلغ (" + cur + ")"], widths: [3, 1], rows: body } });
      }
    }
    return out;
  }
  function lines(id) { return v(id).split("\n").filter(function (x) { return x.trim(); }).length; }
  function words(id) { return v(id) ? v(id).split(/\s+/).length : 0; }
  function tips() {
    var out = [];
    if (words("ttl") > 20) out.push("عنوان " + PX.fa(words("ttl")) + " کلمه است؛ کوتاه‌ترش کن (بسیاری از فرم‌ها حدود ۲۰ کلمه می‌پذیرند).");
    if (v("goals") && v("questions") && lines("goals") !== lines("questions")) out.push("تعداد هدف‌ها (" + PX.fa(lines("goals")) + ") و سؤال‌ها (" + PX.fa(lines("questions")) + ") یکی نیست.");
    if (v("questions") && v("hypo") && lines("hypo") > lines("questions")) out.push("فرضیه‌ها از سؤال‌ها بیشتر است.");
    if (v("problem") && words("problem") < 200) out.push("بیان مسئله " + PX.fa(words("problem")) + " کلمه است و احتمالاً کوتاه است.");
    if (v("refs") && lines("refs") < 10) out.push("تعداد منابع (" + PX.fa(lines("refs")) + ") کم است.");
    return out;
  }
  function blocks() {
    var out = [{ title: "پیشنهاده (پروپوزال) پژوهش" }];
    if (v("ttl")) out.push({ h: "عنوان" }, { p: v("ttl") + (v("ttlEn") ? "\n" + v("ttlEn") : "") });
    var meta = META.filter(function (m) { return v(m[0]); }).map(function (m) { return [m[1], v(m[0])]; });
    if (meta.length) out.push({ table: { head: ["مشخصه", "مقدار"], rows: meta } });
    SECTIONS.forEach(function (s) {
      var text = v(s[0]); if (!text) return;
      if (LISTS[s[0]]) text = text.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).map(function (x, i) { return PX.fa(i + 1) + ". " + x.replace(/^[0-9۰-۹]+\s*[.)\-–]\s*/, ""); }).join("\n");
      // پیوست‌ها پیش از منابع می‌آیند
      if (s[0] === "refs") out = out.concat(extras());
      out.push({ h: s[1] }, { p: text });
    });
    if (!v("refs")) out = out.concat(extras());
    return out;
  }
  function filled() { return ["ttl"].concat(SECTIONS.map(function (s) { return s[0]; })).filter(function (id) { return v(id); }).length; }
  function ready() { if (filled()) return true; PX.msg("دست‌کم عنوان یا یکی از بخش‌ها را بنویس.", "err"); return false; }
  // متن را به صفحه‌ها می‌شکند؛ جدول مشخصات در PDF به شکل سطرهای «مشخصه: مقدار» می‌آید
  function pages() {
    var probe = document.createElement("canvas").getContext("2d"), list = [[]], y = M;
    probe.direction = "rtl";
    function put(text, size, bold, gap, center, keep) {
      var font = (bold ? "700 " : "400 ") + size + "px Vazirmatn,Tahoma,sans-serif", lh = size * 1.9, max = W - 2 * M;
      probe.font = font;
      y += gap;
      text.split("\n").forEach(function (par) {
        var lines = [], line = "";
        par.split(/[ \t]+/).forEach(function (w) {
          var t = line ? line + " " + w : w;
          if (line && probe.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
          while (probe.measureText(line).width > max && line.length > 1) {
            var n = line.length - 1; while (n > 1 && probe.measureText(line.slice(0, n)).width > max) n--;
            lines.push(line.slice(0, n)); line = line.slice(n);
          }
        });
        lines.push(line);
        lines.forEach(function (l) {
          if (y + lh + (keep ? 40 : 0) > H - M) { list.push([]); y = M; }
          list[list.length - 1].push({ t: l, font: font, y: y + lh / 2, center: center });
          y += lh;
        });
      });
    }
    blocks().forEach(function (b) {
      if (b.title != null) put(b.title, 17, true, 0, true);
      else if (b.h != null) put(b.h, 13.5, true, 12, false, true);
      else if (b.table) b.table.rows.forEach(function (r) {
        // در PDF هر سطر جدول یک خط می‌شود؛ خانه‌های رنگی گانت به «ماه x تا y» تبدیل می‌شوند
        var on = r.map(function (c, i) { return c && c.fill ? i : 0; }).filter(Boolean);
        put(on.length ? r[0] + ": ماه " + PX.fa(on[0]) + (on.length > 1 ? " تا " + PX.fa(on[on.length - 1]) : "") : r[0] + ": " + r.slice(1).filter(Boolean).join(" — "), 11.5, false, 0);
      });
      else put(b.p, 11.5, false, 0);
    });
    return list;
  }
  function render(lines, no) {
    var c = document.createElement("canvas"), k = 200 / 72;
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    var x = c.getContext("2d"); x.scale(k, k); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#111"; x.direction = "rtl"; x.textBaseline = "middle";
    lines.forEach(function (l) { x.font = l.font; x.textAlign = l.center ? "center" : "right"; x.fillText(l.t, l.center ? W / 2 : W - M, l.y); });
    x.font = "400 10px Vazirmatn,sans-serif"; x.textAlign = "center"; x.fillText(PX.fa(no), W / 2, H - 28);
    return c;
  }
  $("docx").onclick = function () { if (ready()) PR.docx("proposal.docx", blocks()); };
  $("pdf").onclick = function () {
    if (busy || !ready()) return;
    busy = true; PX.msg("در حال ساخت PDF…");
    var fonts = document.fonts ? Promise.all([document.fonts.load("400 12px Vazirmatn", "آ"), document.fonts.load("700 12px Vazirmatn", "آ")]).catch(function () {}) : Promise.resolve();
    fonts.then(PT.pdfLib).then(async function (L) {
      var doc = await L.PDFDocument.create(), list = pages();
      for (var i = 0; i < list.length; i++) {
        var c = render(list[i], i + 1), blob = await PT.canvasBlob(c, "image/jpeg", 0.92);
        var img = await doc.embedJpg(await PT.readBuf(blob)); c.width = c.height = 0;
        doc.addPage([W, H]).drawImage(img, { x: 0, y: 0, width: W, height: H });
      }
      PR.save("proposal.pdf", new Blob([await doc.save()], { type: "application/pdf" }));
      PX.msg("فایل PDF آماده‌ی دانلود شد (" + PX.fa(list.length) + " صفحه) ✓", "ok");
    }).catch(function (e) { PX.msg((e && e.message) || "ساخت فایل ناموفق بود.", "err"); }).then(function () { busy = false; });
  };
  var ids = ["ttl", "ttlEn"].concat(META.map(function (m) { return m[0]; }), SECTIONS.map(function (s) { return s[0]; }));
  TX.persist("proposal-form", ids);
  function count() {
    PX.stats("stat", [["بخش پرشده", PX.fa(filled()) + " از " + PX.fa(SECTIONS.length + 1)]]);
    var box = $("tips"), t = tips(); box.textContent = "";
    if (t.length) box.appendChild(PX.el("div", { "class": "tipbox" }, [PX.el("ul", {}, t.map(function (x) { return PX.el("li", { text: x }); }))]));
  }
  TX.persist("proposal-extras", ["xvar", "xgantt", "xbudget"]);
  PX.watch(ids, count, 150);
  $("clr").onclick = function () {
    if (!window.confirm("همه‌ی کادرهای فرم پاک شود؟")) return;
    ids.forEach(function (id) { $(id).value = ""; PX.fire($(id)); });
  };
  count();
})();
