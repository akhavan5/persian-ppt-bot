/* هسته‌ی ابزارهای اداری: تاریخ امروز شمسی، ردیف‌های ذخیره‌شونده و اجزای برگه.
   روی PX، TX و TE سوار است؛ همه‌چیز در مرورگر کاربر می‌ماند. */
(function () {
  "use strict";
  var BZ = (window.BZ = {});
  BZ.today = function () { return TX.fmtDay(TX.today()); };
  BZ.val = function (id) { return PX.$(id).value.trim(); };
  // مقدار پیش‌فرض تاریخ: امروز (اگر کاربر چیزی ذخیره نکرده باشد)
  BZ.dateDefault = function (id) { var e = PX.$(id); if (!e.value) e.value = BZ.today(); };
  // ردیف‌های قابل‌ویرایش: cols = [{k, label, wide}]
  BZ.rows = function (boxId, key, cols, onChange) {
    var box = PX.$(boxId), saved = TX.load(key), list = Array.isArray(saved) ? saved : [];
    var units = cols.reduce(function (s, c) { return s + (c.wide ? 2 : 1); }, 0);
    function blank() { var o = {}; cols.forEach(function (c) { o[c.k] = ""; }); return o; }
    function changed() { TX.save(key, list); onChange(); }
    function draw() {
      box.textContent = "";
      list.forEach(function (it, i) {
        var row = PX.el("div", { "class": "irow" }, cols.map(function (c) {
          if (c.opts) {
            var sel = PX.el("select", { "aria-label": c.label }, c.opts.map(function (o) { return PX.el("option", { value: o[0], text: o[1] }); }));
            if (c.cls) sel.className = c.cls;
            sel.value = it[c.k] || c.opts[0][0];
            sel.addEventListener("change", function () { it[c.k] = sel.value; changed(); });
            return sel;
          }
          return TX.input(it[c.k] || "", c.label, [c.wide ? "w2" : "", c.cls || ""].join(" ").trim(), function (v) { it[c.k] = v; changed(); });
        }).concat([TX.btn("✕", "حذف ردیف", function () { list.splice(i, 1); if (!list.length) list.push(blank()); draw(); changed(); })]));
        row.style.setProperty("--cols", units);
        box.appendChild(row);
      });
    }
    if (!list.length) list.push(blank());
    draw();
    return {
      add: function () { list.push(blank()); draw(); changed(); },
      set: function (next) { list = next.length ? next.map(function (x) { return Object.assign(blank(), x); }) : [blank()]; draw(); changed(); },
      // فقط ردیف‌هایی که چیزی در آن‌ها نوشته شده
      get: function () { return list.filter(function (it) { return cols.some(function (c) { return !c.opts && String(it[c.k] || "").trim(); }); }); },
    };
  };
  BZ.el = function (tag, cls, text) { var a = {}; if (cls) a["class"] = cls; if (text != null) a.text = text; return PX.el(tag, a); };
  BZ.add = function (parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; };
  BZ.table = function (head, rows, wideCols) {
    var tr = function (cells, tag) { return PX.el("tr", {}, cells.map(function (c, i) { return BZ.el(tag, tag === "td" && (wideCols || []).indexOf(i) >= 0 ? "nm" : "", c); })); };
    return PX.el("table", {}, [PX.el("thead", {}, [tr(head, "th")]), PX.el("tbody", {}, rows.map(function (r) { return tr(r, "td"); }))]);
  };
  // تصویر انتخابی کاربر (لوگو) به‌صورت data URL؛ ذخیره نمی‌شود
  BZ.image = function (id, done) {
    PX.$(id).addEventListener("change", function () {
      var f = this.files[0]; if (!f) return done(null, "");
      var rd = new FileReader();
      rd.onload = function () {
        var img = new Image();
        img.onload = function () { done(img, rd.result); };
        img.onerror = function () { PX.msg("این تصویر خوانده نشد.", "err"); };
        img.src = rd.result;
      };
      rd.readAsDataURL(f);
    });
  };
})();
