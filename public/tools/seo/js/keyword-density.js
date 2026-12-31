(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa, last = [];
  var STOP = {};
  ("و در به از که را با برای این آن است هست شد شده شود می یک تا بر یا هم نیز اما ولی اگر چه هر همه خود ما من تو او شما آنها ایشان کرد کرده کند کنند کنید کنیم دارد دارند داریم داشت باید باشد باشند بود بودن نیست دیگر چند پس پیش روی زیر بین مثل مانند چون زیرا وی های ها تر ترین ای ی ام ات اش اند ایم اید همین همان وقتی حتی فقط بسیار خیلی می‌شود می‌کند می‌کنند می‌کنیم می‌کنید می‌توان می‌تواند می‌توانید نمی‌شود خواهد خواهید شده‌است کرده‌است the a an of to and in on for is are was with that this it as by be or at from").split(/\s+/).forEach(function (w) { STOP[w] = 1; });
  function tokens(t) {
    // مرز جمله و پاراگراف، عبارت‌ها را می‌شکند
    return S.norm(t).split(/[.!?؟؛،,:\n\r()\[\]{}«»"|…]+/).map(function (seg) {
      return (seg.match(/[\p{L}\p{N}\u200c]+/gu) || []).map(function (w) { return w.replace(/^\u200c|\u200c$/g, ""); }).filter(Boolean);
    }).filter(function (s) { return s.length; });
  }
  function fromHtml(src) {
    var d = new DOMParser().parseFromString(src, "text/html");
    d.querySelectorAll("script,style,noscript,template,svg,nav,footer,header").forEach(function (e) { e.remove(); });
    var q = function (s) { var e = d.querySelector(s); return e ? (e.getAttribute("content") || e.textContent || "").trim() : ""; };
    d.querySelectorAll("p,h1,h2,h3,h4,li,div,td,tr,br").forEach(function (e) { e.append("\n"); });
    return { body: (d.body ? d.body.textContent : ""), title: q("title"), h1: q("h1"), desc: q('meta[name="description"]'), firstP: q("p"), heads: Array.prototype.map.call(d.querySelectorAll("h2,h3"), function (e) { return e.textContent; }).join("\n"),
      alt: d.querySelectorAll("img:not([alt]),img[alt='']").length, h1n: d.querySelectorAll("h1").length };
  }
  function count(segs, key) {
    var k = key.split(" "), c = 0;
    segs.forEach(function (s) { for (var i = 0; i + k.length <= s.length; i++) { var ok = true; for (var j = 0; j < k.length; j++) if (s[i + j] !== k[j]) { ok = false; break; } if (ok) { c++; i += k.length - 1; } } });
    return c;
  }
  function render() {
    var raw = $("src").value, isHtml = /<(p|div|h[1-6]|body|html|article|ul|br)[\s>\/]/i.test(raw), h = isHtml ? fromHtml(raw) : null, text = h ? h.body : raw;
    var segs = tokens(text), words = segs.reduce(function (a, s) { return a + s.length; }, 0), n = +$("gram").value, map = {};
    segs.forEach(function (s) {
      for (var i = 0; i + n <= s.length; i++) {
        var g = s.slice(i, i + n);
        if ($("stop").checked && (STOP[g[0]] || STOP[g[n - 1]] || (n === 1 && g[0].length < 2))) continue;
        var key = g.join(" "); map[key] = (map[key] || 0) + 1;
      }
    });
    last = Object.keys(map).map(function (k) { return [k, map[k]]; }).filter(function (x) { return x[1] > 1 || n === 1; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], "fa"); }).slice(0, 40)
      .map(function (x) { return [x[0], x[1], words ? (x[1] * n * 100 / words).toFixed(2) : "0"]; });
    PX.stats("st", [["کلمه", fa(words)], ["کلمه‌ی یکتا", fa(Object.keys(segs.reduce(function (a, s) { s.forEach(function (w) { a[w] = 1; }); return a; }, {})).length)], ["دقیقه مطالعه", fa(words ? Math.max(1, Math.round(words / 200)) : 0)]]);
    var box = $("out"); box.textContent = "";
    if (words) box.appendChild(last.length ? S.table(["عبارت", "تعداد", "چگالی ٪"], last.map(function (r) { return [r[0], fa(r[1]), fa(r[2])]; })) : PX.el("p", { "class": "muted", text: "عبارت تکراری با این طول پیدا نشد." }));
    // در بررسی کلیدواژه نیم‌فاصله و فاصله یکی است
    var loose = function (t) { return tokens(String(t).replace(/\u200c/g, " ")); };
    var notes = [], kw = loose($("kw").value).map(function (s) { return s.join(" "); }).join(" ");
    if (kw && words) {
      var c = count(loose(text), kw), dens = c * kw.split(" ").length * 100 / loose(text).reduce(function (a, s) { return a + s.length; }, 0);
      notes.push([c ? (dens > 3 ? "warn" : "good") : "bad", "کلیدواژه " + fa(c) + " بار آمده است (" + fa(dens.toFixed(2)) + "٪)." + (dens > 3 ? " تکرار زیاد است؛ متن را طبیعی‌تر کن." : "")]);
      var has = function (t) { return count(loose(t || ""), kw) > 0; };
      var first = h ? h.firstP : (raw.trim().split(/\n/)[0] || "");
      notes.push(has(first) ? ["good", "در پاراگراف اول هست."] : ["warn", "در پاراگراف اول نیست."]);
      if (h) {
        notes.push(has(h.title) ? ["good", "در title هست."] : ["warn", h.title ? "در title نیست." : "title پیدا نشد (اگر فقط متن صفحه را چسبانده‌ای طبیعی است)."]);
        notes.push(has(h.h1) ? ["good", "در H1 هست."] : ["warn", h.h1 ? "در H1 نیست." : "H1 پیدا نشد."]);
        if (h.desc) notes.push(has(h.desc) ? ["good", "در meta description هست."] : ["warn", "در meta description نیست."]);
        notes.push(has(h.heads) ? ["good", "در یکی از تیترهای H2 یا H3 هست."] : ["warn", "در تیترهای H2 و H3 نیست."]);
      }
    }
    if (h) { if (h.h1n > 1) notes.push(["warn", fa(h.h1n) + " تگ H1 دارد؛ معمولاً یکی بهتر است."]); if (h.alt) notes.push(["warn", fa(h.alt) + " تصویر متن جایگزین (alt) ندارد."]); }
    S.notes("notes", notes);
  }
  PX.watch(["src", "kw", "gram", "stop"], render, 250);
  S.on("csv", function () { last.length ? PX.download("keywords.csv", S.csv([["phrase", "count", "density%"]].concat(last)), "text/csv", true) : PX.msg("اول متن را بچسبان.", "err"); });
  S.on("clr", function () { $("src").value = ""; render(); });
  render();
})();
