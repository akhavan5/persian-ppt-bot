/* شمارنده‌ی کلمه و نویسه‌ی فارسی: کلمه، نویسه با و بی‌فاصله، جمله، خط، پاراگراف، زمان خواندن یا سخنرانی، پرتکرارترین کلمه‌ها و سقف‌های رایج (پیامک، توییت، متا). نیم‌فاصله جزو کلمه است (می‌روم = ۱ کلمه). */
(function () {
  "use strict";
  var P = function (re) { try { return new RegExp(re, "gu"); } catch (e) { return null; } };
  var RL = P("\\p{L}"), RN = P("\\p{N}");
  function graphemes(s) {
    if (typeof Intl !== "undefined" && Intl.Segmenter) { var n = 0, it = new Intl.Segmenter("fa", { granularity: "grapheme" }).segment(s)[Symbol.iterator](), r; while (!(r = it.next()).done) n++; return n; }
    return Array.from(s).length;
  }
  function tokens(text, zwSplit) {
    var t = zwSplit ? text.replace(/\u200c/g, " ") : text;
    return t.split(/[\s\u200b\u00a0]+/).filter(function (w) { return PX.hasLetter(w); });
  }
  function clean(w) { return PX.norm(w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase(); }
  function count(text, o) {
    o = o || {};
    var nl = text.replace(/\r\n?/g, "\n"), flat = nl.replace(/\n/g, ""), zw = (nl.match(/\u200c/g) || []).length;
    var ws = (flat.match(/[\s\u00a0]/g) || []).length, noSp = flat.replace(/[\s\u00a0\u200c\u200b]/g, "");
    var words = tokens(nl, o.zwSplit), uniq = {}, freq = {};
    words.forEach(function (w) { var k = clean(w); if (!k) return; uniq[k] = 1; if (k.length >= (o.minLen || 3)) freq[k] = (freq[k] || 0) + 1; });
    var sentences = nl.split(/[.!?؟…]+|\n+/).filter(function (x) { return PX.hasLetter(x); }).length;
    var paras = nl.split(/\n\s*\n/).filter(function (x) { return PX.hasLetter(x); }).length;
    var lines = nl === "" ? 0 : nl.split("\n").length, filled = nl.split("\n").filter(function (x) { return x.trim(); }).length;
    var top = Object.keys(freq).map(function (k) { return [k, freq[k]]; }).filter(function (x) { return x[1] > 1; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, 10);
    return {
      chars: graphemes(flat), charsNoSpace: graphemes(noSp), words: words.length, unique: Object.keys(uniq).length, sentences: sentences, paragraphs: paras, lines: lines, filled: filled,
      letters: RL ? (nl.match(RL) || []).length : 0, digits: RN ? (nl.match(RN) || []).length : 0, spaces: ws, zwnj: zw, utf16: nl.length, top: top,
      avg: words.length ? Math.round((words.join("").length / words.length) * 10) / 10 : 0,
    };
  }
  // پیامک: متن فقط لاتین ساده ← ۱۶۰/۱۵۳ نویسه؛ دارای حروف فارسی یا نمادهای دیگر ← ۷۰/۶۷ نویسه (UTF-16)
  function sms(text) {
    var u = text.length, uni = /[^\x00-\x7F]/.test(text), one = uni ? 70 : 160, multi = uni ? 67 : 153;
    return { len: u, parts: u === 0 ? 0 : u <= one ? 1 : Math.ceil(u / multi), per: u <= one ? one : multi, uni: uni };
  }
  PX.logic.counter = { count: count, sms: sms };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, SPEEDS = { 200: "خواندن در ذهن", 130: "سخنرانی معمولی", 100: "سخنرانی آهسته", 160: "سخنرانی تند" };
  var LIM = [["عنوان صفحه برای گوگل (حدود)", 60, 0], ["توضیح متا (حدود)", 160, 0], ["توییت (ایکس)", 280, 0], ["بایو اینستاگرام", 150, 0], ["کپشن اینستاگرام", 2200, 0]];
  function run() {
    var text = $("src").value, c = count(text, { zwSplit: $("zws").checked }), spd = +$("spd").value, sec = c.words / spd * 60;
    PX.stats("stat", [["کلمه", PX.fa(c.words)], ["نویسه (با فاصله)", PX.fa(c.chars)], ["نویسه (بدون فاصله)", PX.fa(c.charsNoSpace)], ["جمله", PX.fa(c.sentences)], ["پاراگراف", PX.fa(c.paragraphs)], ["خط", PX.fa(c.lines)], ["کلمه‌ی یکتا", PX.fa(c.unique)], [SPEEDS[spd] || "زمان", PX.dur(sec)]]);
    var sm = sms(text), rows = LIM.map(function (l) { return [l[0], c.chars, l[1]]; });
    var mine = function (id) { return parseInt(PX.en($(id).value), 10) || 0; };
    if (mine("maxc") > 0) rows.unshift(["سقف نویسه‌ی تو", c.chars, mine("maxc")]);
    if (mine("maxw") > 0) rows.unshift(["سقف کلمه‌ی تو", c.words, mine("maxw")]);
    var tb = $("lim"); tb.textContent = "";
    rows.forEach(function (r) {
      var over = r[1] > r[2], pct = Math.min(100, Math.round(r[1] / r[2] * 100)), bar = PX.el("div", { "class": "bar" + (over ? " over" : "") }, [PX.el("i", { style: "width:" + pct + "%" })]);
      tb.appendChild(PX.el("tr", {}, [PX.el("td", { text: r[0] }), PX.el("td", { "class": "n", text: PX.fa(r[1]) + " / " + PX.fa(r[2]) }), PX.el("td", {}, [bar]), PX.el("td", { "class": "n" + (over ? " warn" : ""), text: over ? "⚠ " + PX.fa(r[1] - r[2]) + " اضافه" : "✓ " + PX.fa(r[2] - r[1]) + " باقی" })]));
    });
    tb.appendChild(PX.el("tr", {}, [PX.el("td", { text: "پیامک (" + (sm.uni ? "فارسی/یونیکد" : "لاتین ساده") + ")" }), PX.el("td", { "class": "n", text: PX.fa(sm.len) + " نویسه" }), PX.el("td", {}, [PX.el("div", { "class": "bar" }, [PX.el("i", { style: "width:" + (sm.parts ? Math.min(100, Math.round(sm.len / sm.per / Math.max(1, sm.parts) * 100)) : 0) + "%" })])]), PX.el("td", { "class": "n", text: PX.fa(sm.parts) + " پیامک" })]));
    var tp = $("top"); tp.textContent = "";
    if (c.top.length) c.top.forEach(function (x) { tp.appendChild(PX.el("span", { "class": "chip", text: x[0] + " ×" + PX.fa(x[1]) })); });
    else tp.appendChild(PX.el("span", { "class": "muted", text: text.trim() ? "کلمه‌ی تکراری (حداقل ۳ حرفی) پیدا نشد." : "با نوشتن متن، کلمه‌های پرتکرار اینجا می‌آیند." }));
    $("more").textContent = text ? "حروف: " + PX.fa(c.letters) + " · ارقام: " + PX.fa(c.digits) + " · فاصله: " + PX.fa(c.spaces) + " · نیم‌فاصله: " + PX.fa(c.zwnj) + " · خط پرشده: " + PX.fa(c.filled) + " · میانگین طول کلمه: " + PX.fa(c.avg) + " حرف" : "";
  }
  PX.watch(["src", "spd", "zws", "maxw", "maxc"], run, 60);
  $("file").addEventListener("change", function () {
    var f = this.files[0], input = this; if (!f) return;
    if (f.size > 20e6) { input.value = ""; return PX.msg("فایل بزرگ‌تر از ۲۰ مگابایت است.", "err"); }
    var read = /\.docx$/i.test(f.name) ? PD.text(f) : /\.(txt|md|csv)$/i.test(f.name) ? f.text() : Promise.reject(new Error("فقط فایل DOCX یا TXT؛ برای PDF متن را کپی کن."));
    read.then(function (t) { $("src").value = t; run(); PX.msg("متن فایل خوانده شد ✓", "ok"); }, function (e) { PX.msg(e.message, "err"); });
    input.value = "";
  });
  PX.std({ dst: "src", sample: "پاورپوینت‌ساز فارسی به شما کمک می‌کند ارائه‌ای کامل و آماده‌ی نمایش بسازید. متن خود را اینجا بنویسید یا بچسبانید تا شمار کلمه‌ها، نویسه‌ها و جمله‌ها همین لحظه حساب شود. هر چه متن شما کوتاه‌تر و روشن‌تر باشد، ارائه‌ی بهتری خواهید داشت!" });
  run();
})();
