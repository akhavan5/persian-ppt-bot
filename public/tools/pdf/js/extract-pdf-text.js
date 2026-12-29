/* استخراج متن PDF: فقط فایل دارای لایه‌ی متن (ورد، ارائه، کتاب الکترونیکی)؛ فایل اسکن‌شده متنی ندارد و OCR این‌جا نیست. */
(function () {
  var $ = PT.$, cur = null, last = "";
  PT.drop({
    zone: "drop", input: "file", pick: "pick", multiple: false, accept: /pdf/i, bad: "فقط فایل PDF قابل‌قبول است.",
    onFiles: function (files) {
      PT.run(async function () {
        if (cur && cur.js) { try { cur.js.destroy(); } catch (e) {} }
        try {
          var js = await PT.openJs(await PT.readBuf(files[0]));
          cur = { file: files[0], js: js, n: js.numPages };
          $("fname").textContent = files[0].name + " — " + PT.fa(cur.n) + " صفحه · " + PT.bytes(files[0].size);
          $("opts").hidden = false; PT.runOff(false);
        } catch (e) { cur = null; $("opts").hidden = true; PT.msg(PT.err(e), "err"); }
      });
    },
  });
  function pageText(tc) {
    var out = "", ly = null, px = 0, pw = 0;
    tc.items.forEach(function (it) {
      if (typeof it.str !== "string") return;
      var x = it.transform[4], y = it.transform[5], h = it.height || 10;
      if (ly !== null && Math.abs(y - ly) > h * 0.6 && !/\n$/.test(out)) out += "\n";
      else if (ly !== null && !/\n$/.test(out) && it.str) {
        var g = Math.min(Math.abs(x - (px + pw)), Math.abs(px - (x + it.width)));
        if (g > h * 0.25 && !/\s$/.test(out) && !/^\s/.test(it.str)) out += " ";
      }
      out += it.str; if (it.hasEOL) out += "\n";
      ly = y; px = x; pw = it.width;
    });
    return out;
  }
  // بعضی PDFها (از جمله خروجی بعضی مرورگرها و نرم‌افزارها) حروف فارسی را به‌ترتیب دیداری ذخیره می‌کنند و متن وارونه می‌آید.
  // وارونه‌کردن خط: کل خط برعکس، سپس هر دنباله‌ی رقم/لاتین دوباره برعکس تا خوانایی عددها حفظ شود.
  function flipLines(s) {
    return s.split("\n").map(function (l) {
      return Array.from(l).reverse().join("").replace(/[0-9٠-٩۰-۹A-Za-z]+/g, function (m) { return Array.from(m).reverse().join(""); });
    }).join("\n");
  }
  var FWD = ["است", "از", "در", "به", "که", "را", "این", "با", "های", "می"], REV = FWD.map(function (w) { return Array.from(w).reverse().join(""); });
  function looksReversed(s) {
    var f = 0, r = 0;
    s.split(/[\s.،؛:!؟()«»"]+/).forEach(function (w) { if (FWD.indexOf(w) >= 0) f++; else if (REV.indexOf(w) >= 0) r++; });
    return r >= 3 && r > f * 2;
  }
  function clean(s, o) {
    if (o.norm) s = s.normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک");
    if (o.digits === "fa") s = s.replace(/[0-9٠-٩]/g, function (c) { var i = "0123456789".indexOf(c); if (i < 0) i = "٠١٢٣٤٥٦٧٨٩".indexOf(c); return "۰۱۲۳۴۵۶۷۸۹"[i]; });
    if (o.digits === "en") s = PT.en(s);
    if (o.join) s = s.replace(/([^\n.!؟?:؛])\n(?=[^\n])/g, "$1 ");
    return s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  $("run").addEventListener("click", function () {
    if (!cur) return PT.msg("ابتدا فایل PDF را انتخاب کن.", "err");
    PT.run(async function () {
      var o = { norm: $("norm").checked, join: $("join").checked, digits: $("digits").value }, sep = $("sep").checked, parts = [], empty = 0, chars = 0;
      for (var i = 1; i <= cur.n; i++) {
        PT.progress(i - 1, cur.n, "صفحه " + PT.fa(i) + " از " + PT.fa(cur.n) + "…");
        var pg = await cur.js.getPage(i), t = clean(pageText(await pg.getTextContent()), o); pg.cleanup();
        if (t.replace(/\s/g, "").length < 2) empty++;
        chars += t.replace(/\s/g, "").length;
        parts.push(t);
        PT.tick();
      }
      var ord = $("order").value, flipped = false;
      if (ord === "flip" || (ord === "auto" && looksReversed(parts.join("\n")))) { parts = parts.map(flipLines); flipped = true; }
      last = parts.map(function (x, k) { return (sep ? "—— صفحه " + PT.fa(k + 1) + " ——\n" : "") + x; }).join("\n\n");
      var res = $("out"); res.textContent = "";
      if (chars < 10) {
        PT.msg("این فایل لایه‌ی متن ندارد؛ احتمالاً اسکن یا عکس است. این ابزار OCR ندارد؛ برای چنین فایلی از «تبدیل PDF اسکن‌شده به پاورپوینت» (با OCR) استفاده کن.", "err");
        res.appendChild(PT.el("p", {}, [PT.el("a", { "class": "btn sm", href: "/pdf-to-pptx", text: "تبدیل PDF اسکن‌شده با OCR ←" })]));
        return;
      }
      var words = last.split(/\s+/).filter(Boolean).length;
      var box = PT.el("div", { "class": "result" }, [PT.el("strong", { text: "✅ متن استخراج شد — " + PT.fa(words) + " کلمه، " + PT.fa(chars) + " نویسه" + (empty ? "؛ " + PT.fa(empty) + " صفحه بدون متن" : "") + (flipped ? "؛ ترتیب حروف وارونه اصلاح شد" : "") })]);
      var ta = PT.el("textarea", { id: "txt", readonly: "readonly", dir: "auto", "aria-label": "متن استخراج‌شده" }); ta.value = last; ta.style.minHeight = "260px";
      var cp = PT.el("button", { type: "button", "class": "alt", "data-nogate": "1", text: "کپی متن" });
      cp.onclick = function () { ta.select(); try { navigator.clipboard.writeText(last); } catch (e) { document.execCommand("copy"); } PT.msg("کپی شد.", "ok"); };
      var dl = PT.el("a", { "class": "btn", href: PT.blobUrl(new Blob(["\ufeff" + last], { type: "text/plain;charset=utf-8" })), download: PT.fname(PT.base(cur.file.name), "text") + ".txt", text: "⬇ دانلود TXT" });
      var wd = PT.el("button", { type: "button", "data-nogate": "1", text: "⬇ دانلود Word" });
      wd.onclick = async function () {
        // هر خط یک بند؛ متن خام است و نشانه‌گذاری تعبیر نمی‌شود
        var blocks = [];
        parts.forEach(function (x, k) {
          if (sep) blocks.push({ type: "h", level: 3, runs: [{ t: "صفحه " + PT.fa(k + 1) }] });
          x.split("\n").forEach(function (l) { l = l.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ""); if (l.trim()) blocks.push({ type: "p", runs: [{ t: l }] }); });
        });
        try { PD.save(PT.fname(PT.base(cur.file.name), "text") + ".docx", await PD.blocksDocx(blocks, "B Nazanin")); } catch (e) { PT.msg(PT.err(e), "err"); }
      };
      box.appendChild(ta); box.appendChild(PT.el("div", { "class": "btns" }, [wd, dl, cp]));
      if (empty) box.appendChild(PT.el("p", { "class": "muted", text: "صفحه‌های بدون متن احتمالاً عکس یا اسکن‌اند و OCR نمی‌شوند." }));
      res.appendChild(box);
    });
  });
})();
