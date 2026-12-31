(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa, rows = [];
  var LIM = { d: { t: 600, d: 920 }, m: { t: 600, d: 680 } };
  function bold(el, text, kw) {
    el.textContent = "";
    var words = S.norm(kw).split(/\s+/).filter(function (w) { return w.length > 1; });
    text.split(/(\s+)/).forEach(function (part) {
      var n = S.norm(part).replace(/[^\p{L}\p{N}\u200c]/gu, "");
      el.appendChild(words.indexOf(n) >= 0 ? PX.el("b", { text: part }) : document.createTextNode(part));
    });
  }
  function judge(name, text, px, max, min) {
    if (!text) return ["bad", name + " خالی است."];
    var w = S.width(text, px);
    if (w > max) return ["bad", name + " احتمالاً بریده می‌شود (حدود " + fa(Math.round(w)) + " پیکسل از " + fa(max) + ")."];
    if (text.length < min) return ["warn", name + " کوتاه است؛ جا برای توضیح بیشتر داری."];
    return ["good", name + " در اندازه‌ی مناسب است."];
  }
  function render() {
    var title = $("ttl").value.trim(), desc = $("desc").value.trim(), kw = $("kw").value.trim(), dev = $("dev").value, lim = LIM[dev];
    var u = S.url($("url").value) || S.url("https://example.ir/page");
    var path; try { path = decodeURIComponent(u.pathname); } catch (e) { path = u.pathname; }
    $("serp").className = "serp " + dev;
    $("s-site").textContent = u.hostname.replace(/^www\./, "");
    $("s-url").textContent = u.origin + path.split("/").filter(Boolean).map(function (p) { return " › " + p; }).join("");
    bold($("s-title"), S.cut(title || "عنوان صفحه", 20, lim.t), kw);
    bold($("s-desc"), S.cut(desc || "توضیحات صفحه این‌جا نمایش داده می‌شود.", 14, lim.d), kw);
    PX.stats("st", [["نویسه‌ی عنوان", fa(title.length)], ["پیکسل عنوان", fa(Math.round(S.width(title, 20))) + " / " + fa(lim.t)], ["نویسه‌ی توضیحات", fa(desc.length)], ["پیکسل توضیحات", fa(Math.round(S.width(desc, 14))) + " / " + fa(lim.d)]]);
    var n = [judge("عنوان", title, 20, lim.t, 30), judge("توضیحات", desc, 14, lim.d, 70)];
    if (kw) {
      var k = S.norm(kw);
      n.push(S.norm(title).indexOf(k) >= 0 ? ["good", "کلیدواژه در عنوان هست."] : ["warn", "کلیدواژه در عنوان نیست."]);
      n.push(S.norm(desc).indexOf(k) >= 0 ? ["good", "کلیدواژه در توضیحات هست."] : ["warn", "کلیدواژه در توضیحات نیست."]);
    }
    S.notes("notes", n);
    $("code").value = title || desc ? (title ? "<title>" + S.esc(title) + "</title>\n" : "") + (desc ? '<meta name="description" content="' + S.esc(desc) + '">' : "") : "";
  }
  function bulk() {
    var box = $("bout"); box.textContent = ""; rows = [];
    var lim = LIM[$("dev").value], seen = {};
    var lines = PX.lines($("list").value).filter(function (l) { return l.trim(); }).map(function (l) { var c = l.split("\t"); if (c.length < 2) c = l.split("|"); return [(c[0] || "").trim(), c.slice(1).join(" ").trim()]; });
    lines.forEach(function (l) { var k = S.norm(l[0]); seen[k] = (seen[k] || 0) + 1; });
    lines.forEach(function (l) {
      var p = [];
      if (S.width(l[0], 20) > lim.t) p.push("عنوان بلند"); else if (l[0].length < 30) p.push("عنوان کوتاه");
      if (seen[S.norm(l[0])] > 1) p.push("عنوان تکراری");
      if (!l[1]) p.push("بدون توضیحات"); else if (S.width(l[1], 14) > lim.d) p.push("توضیحات بلند"); else if (l[1].length < 70) p.push("توضیحات کوتاه");
      rows.push([l[0], l[1], l[0].length, l[1].length, p.join("، ") || "✓"]);
    });
    if (rows.length) box.appendChild(S.table(["عنوان", "توضیحات", "نویسه‌ی عنوان", "نویسه‌ی توضیحات", "مشکل"], rows));
  }
  PX.watch(["ttl", "desc", "url", "kw", "dev"], render, 100);
  PX.watch(["list", "dev"], bulk, 250);
  S.copyVal("cp", "code");
  S.on("bcsv", function () { rows.length ? PX.download("titles-audit.csv", S.csv([["عنوان", "توضیحات", "نویسه‌ی عنوان", "نویسه‌ی توضیحات", "مشکل"]].concat(rows)), "text/csv", true) : PX.msg("اول فهرست را بچسبان.", "err"); });
  render();
})();
