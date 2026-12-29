/* تبدیل عدد به حروف فارسی: صحیح تا ۲۷ رقم (تا سپتیلیون)، اعشار، عدد منفی، عدد ترتیبی و واحد پول؛ هر خط یک عدد. محاسبه روی رشته‌ی ارقام است، پس دقت ریالی هم از دست نمی‌رود. */
(function () {
  "use strict";
  var ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];
  var TEENS = ["ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده"];
  var TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
  var HUND = ["", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"];
  var SCALE = ["", "هزار", "میلیون", "میلیارد", "تریلیون", "کوادریلیون", "کوینتیلیون", "سکستیلیون", "سپتیلیون"];
  var FRAC = ["", "دهم", "صدم", "هزارم", "ده هزارم", "صد هزارم", "میلیونیم", "ده میلیونیم", "صد میلیونیم", "میلیاردیم"];
  var MAXD = SCALE.length * 3;

  function three(n) {
    var h = Math.floor(n / 100), r = n % 100, p = [];
    if (h) p.push(HUND[h]);
    if (r) {
      if (r < 10) p.push(ONES[r]);
      else if (r < 20) p.push(TEENS[r - 10]);
      else { p.push(TENS[Math.floor(r / 10)]); if (r % 10) p.push(ONES[r % 10]); }
    }
    return p.join(" و ");
  }
  // digits: رشته‌ی ارقام لاتین؛ oneK: «یک هزار» به‌جای «هزار»
  function intWords(digits, oneK) {
    digits = digits.replace(/^0+/, "");
    if (!digits) return "صفر";
    if (digits.length > MAXD) throw new Error("حداکثر " + PX.fa(MAXD) + " رقم پشتیبانی می‌شود.");
    var g = [], i, parts = [];
    for (i = digits.length; i > 0; i -= 3) g.unshift(parseInt(digits.slice(Math.max(0, i - 3), i), 10));
    g.forEach(function (v, k) {
      if (!v) return;
      var sc = SCALE[g.length - 1 - k], w = three(v);
      if (!sc) parts.push(w);
      else if (sc === "هزار" && v === 1 && !oneK) parts.push("هزار");
      else parts.push(w + " " + sc);
    });
    return parts.join(" و ");
  }
  function ordinal(words) {
    var a = words.split(" "), last = a[a.length - 1];
    if (last === "سه") last = "سوم";
    else if (/ی$/.test(last)) last += "‌ام";
    else last += "م";
    a[a.length - 1] = last;
    return a.join(" ");
  }
  // متن ورودی ← {neg, int, frac} یا {error}
  function parse(raw) {
    var s = PX.en(raw).replace(/[\s\u200c\u00a0]/g, ""), neg = false;
    if (/^(منفی)/.test(s)) { neg = true; s = s.slice(4); }
    else if (/^[-−–]/.test(s)) { neg = true; s = s.slice(1); }
    else if (s.charAt(0) === "+") s = s.slice(1);
    s = s.replace(/[,،٬_]/g, "");
    if (!/^\d*[.٫\/]?\d*$/.test(s) || !/\d/.test(s)) return { error: "عدد نامعتبر" };
    var m = s.split(/[.٫\/]/);
    return { neg: neg, int: m[0] || "0", frac: (m[1] || "").replace(/0+$/, "") };
  }
  function toWords(raw, o) {
    o = o || {};
    var p = parse(raw); if (p.error) throw new Error(p.error);
    var w = intWords(p.int, o.oneK !== false), zero = /^0*$/.test(p.int) && !p.frac;
    if (p.frac) {
      var f = p.frac, fw = f.length <= 9 ? intWords(f, true) + " " + FRAC[f.length] : f.split("").map(function (d) { return d === "0" ? "صفر" : ONES[+d]; }).join(" ");
      w = (/^0*$/.test(p.int) ? "صفر" : w) + " ممیز " + fw;
    } else if (o.ord && !zero) w = ordinal(w);
    if (p.neg && !zero) w = "منفی " + w;
    if (o.unit) w += " " + o.unit;
    return w;
  }
  function pretty(raw) {
    var p = parse(raw); if (p.error) return null;
    var i = PX.sep(p.int.replace(/^0+(?=\d)/, "")), s = (p.neg ? "-" : "") + i + (p.frac ? "." + p.frac : "");
    return { en: s, fa: PX.fa(s).replace(/,/g, "٬").replace(/\./, "٫"), digits: p.int.replace(/^0+(?=\d)/, "").length };
  }
  // شکل رایج قرارداد و چک: «۱٬۲۵۰٬۰۰۰ (یک میلیون و …) ریال، معادل ۱۲۵٬۰۰۰ تومان»
  function contract(raw, o) {
    var p = parse(raw); if (p.error) throw new Error(p.error);
    var unit = o.unit || "", t = pretty(raw).fa + " (" + toWords(raw, { oneK: o.oneK }) + ")" + (unit ? " " + unit : "");
    if (o.both && (unit === "ریال" || unit === "تومان")) {
      var digits = (p.int + p.frac).replace(/^0+(?=\d)/, ""), point = p.int.replace(/^0+(?=\d)/, "").length + (unit === "ریال" ? -1 : 1);
      var full = digits + new Array(Math.max(0, point - digits.length) + 1).join("0");
      var other = (p.neg ? "-" : "") + (full.slice(0, Math.max(0, point)) || "0") + "." + (new Array(Math.max(0, -point) + 1).join("0") + full.slice(Math.max(0, point)));
      t += "، معادل " + pretty(other).fa + " " + (unit === "ریال" ? "تومان" : "ریال");
    }
    return t;
  }
  PX.logic.n2w = { contract: contract, toWords: toWords, parse: parse, intWords: intWords, pretty: pretty };

  if (typeof document === "undefined" || !PX.$("src")) return;
  var $ = PX.$, UNITS = { none: "", toman: "تومان", rial: "ریال", dollar: "دلار", euro: "یورو", custom: null };
  function unit() { var u = $("unit").value; $("cu").hidden = u !== "custom"; return u === "custom" ? $("cu").value.trim() : UNITS[u]; }
  function run() {
    var lines = PX.lines($("src").value).filter(function (l) { return l.trim(); }), out = [], bad = 0, o = { oneK: $("onek").checked, ord: $("ord").checked, unit: unit(), both: $("both").checked }, fmt = $("fmt").value;
    lines.forEach(function (l) {
      try { out.push(fmt === "contract" ? contract(l, o) : fmt === "excel" ? l.trim() + "\t" + toWords(l, o) : toWords(l, o)); } catch (e) { bad++; out.push("⚠ " + e.message + ": " + l.trim().slice(0, 40)); }
    });
    $("dst").value = out.join("\n"); PX.msg("");
    if (lines.length === 1 && !bad) { var pr = pretty(lines[0]); PX.stats("stat", [["با جداکننده (فارسی)", pr.fa], ["با جداکننده (لاتین)", pr.en], ["تعداد ارقام صحیح", PX.fa(pr.digits)]]); }
    else if (lines.length) PX.stats("stat", [["عدد تبدیل‌شده", PX.fa(lines.length - bad)], ["خط نامعتبر", PX.fa(bad)]]);
    else PX.stats("stat", []);
    if (bad) PX.msg(PX.fa(bad) + " خط عدد معتبر نبود.", "err");
  }
  PX.watch(["src", "unit", "cu", "onek", "ord", "fmt", "both"], run);
  PX.std({ file: "number-words.txt", sample: "1250000\n۴۵۰۰۰\n-۷۸۹\n12.5\n1000000000", clear: function () { $("dst").value = ""; PX.stats("stat", []); } });
  run();
})();
