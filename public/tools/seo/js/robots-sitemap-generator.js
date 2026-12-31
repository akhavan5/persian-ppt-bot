(function () {
  "use strict";
  var S = PX.seo, $ = PX.$, fa = PX.fa, urls = [], MAX = 50000;
  var TRAIN = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "meta-externalagent", "MistralAI-Training"];
  var AISEARCH = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"];
  var PRE = {
    basic: [], wp: ["/wp-admin/", "/?s=", "/search/"], shop: ["/cart/", "/checkout/", "/my-account/", "/*add-to-cart=", "/*?orderby=", "/*?filter_", "/?s="], block: ["/"]
  };
  var ALLOW = { wp: ["/wp-admin/admin-ajax.php"] };
  function preset() {
    var p = $("preset").value;
    $("dis").value = (PRE[p] || []).join("\n"); $("alw").value = (ALLOW[p] || []).join("\n"); build();
  }
  function paths(id) { return PX.lines($(id).value).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { return /^[\/*]/.test(l) ? l : "/" + l; }); }
  function build() {
    var o = [], dis = paths("dis"), alw = paths("alw"), sm = S.url($("smurl").value);
    var rules = (dis.length || alw.length) ? alw.map(function (p) { return "Allow: " + p; }).concat(dis.map(function (p) { return "Disallow: " + p; })) : ["Disallow:"];
    o.push("User-agent: *"); o = o.concat(rules);
    var blocked = ($("train").checked ? TRAIN : []).concat($("aisearch").checked ? AISEARCH : []);
    if (blocked.length) { o.push(""); blocked.forEach(function (b) { o.push("User-agent: " + b); }); o.push("Disallow: /"); }
    if (sm) o.push("", "Sitemap: " + sm.href);
    $("robots").value = o.join("\n") + "\n";
    var w = [];
    if (dis.indexOf("/") >= 0) w.push(["bad", "کل سایت برای همه‌ی خزنده‌ها بسته است؛ این را فقط برای سایت آزمایشی بگذار."]);
    if (dis.some(function (p) { return /\.(css|js)|\/assets\/|\/static\/|wp-content|wp-includes/.test(p); })) w.push(["warn", "بستن CSS و JavaScript ممکن است نمایش صفحه را برای گوگل خراب کند."]);
    if ($("smurl").value.trim() && !sm) w.push(["bad", "آدرس sitemap معتبر نیست."]);
    if (dis.length) w.push(["warn", "robots.txt صفحه را محرمانه یا از نتایج حذف نمی‌کند؛ برای حذف از noindex یا رمز استفاده کن."]);
    S.notes("rnotes", w); test();
  }
  // تطبیق به روش گوگل: گروه اختصاصی خزنده، وگرنه *؛ طولانی‌ترین قاعده برنده و در تساوی Allow
  function parse(txt) {
    var groups = [], cur = null, lastUA = false;
    PX.lines(txt).forEach(function (l) {
      var m = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/.exec(l.replace(/#.*/, "")); if (!m) return;
      var k = m[1].toLowerCase();
      if (k === "user-agent") { if (!lastUA) { cur = { ua: [], rules: [] }; groups.push(cur); } cur.ua.push(m[2].toLowerCase()); lastUA = true; return; }
      if (k === "allow" || k === "disallow") { lastUA = false; if (cur && m[2]) cur.rules.push([k === "allow", m[2]]); }
    });
    return groups;
  }
  function match(rule, path) {
    var end = /\$$/.test(rule); if (end) rule = rule.slice(0, -1);
    var parts = rule.split("*"), pos = 0, i;
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (i === 0) { if (path.indexOf(p) !== 0) return false; pos = p.length; }
      else if (end && i === parts.length - 1) { return path.length - p.length >= pos && path.slice(path.length - p.length) === p; }
      else { var at = path.indexOf(p, pos); if (at < 0) return false; pos = at + p.length; }
    }
    return !end || pos === path.length;
  }
  function enc(s) { try { return encodeURI(decodeURI(s)); } catch (e) { return s; } }
  function verdict(txt, bot, path) {
    var g = parse(txt), b = bot.toLowerCase(), own = g.filter(function (x) { return x.ua.indexOf(b) >= 0; });
    if (!own.length) own = g.filter(function (x) { return x.ua.indexOf("*") >= 0; });
    var best = null;
    own.forEach(function (x) { x.rules.forEach(function (r) { if (match(enc(r[1]), enc(path)) && (!best || r[1].length > best[1].length || (r[1].length === best[1].length && r[0]))) best = r; }); });
    return { allowed: !best || best[0], rule: best };
  }
  function test() {
    var box = $("tres"); box.textContent = "";
    var v = $("tpath").value.trim(); if (!v) return;
    if (/^https?:/i.test(v)) { var u = S.url(v); if (u) v = u.pathname + u.search; }
    if (v.charAt(0) !== "/") v = "/" + v;
    var r = verdict($("robots").value, $("bot").value, v);
    box.appendChild(PX.el("p", { "class": "verdict " + (r.allowed ? "good" : "bad"), text: (r.allowed ? "✓ مجاز است" : "✗ مسدود است") + (r.rule ? " — طبق قاعده‌ی " + (r.rule[0] ? "Allow: " : "Disallow: ") + r.rule[1] : " — قاعده‌ای این مسیر را نبسته") }));
  }
  function xml(list, lastmod) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + list.map(function (x) { return "  <url><loc>" + S.esc(x[0]) + "</loc>" + (x[1] || lastmod ? "<lastmod>" + (x[1] || lastmod) + "</lastmod>" : "") + "</url>"; }).join("\n") + "\n</urlset>\n";
  }
  function sitemap() {
    var host = null, seen = {}, bad = [], other = [], dup = 0, last = $("lastmod").value;
    urls = [];
    PX.lines($("urls").value).forEach(function (l) {
      if (!l.trim()) return;
      var c = l.trim().split(/[\s,]+/), u = S.url(c[0]), d = c[1] && /^\d{4}-\d{2}-\d{2}$/.test(PX.en(c[1])) ? PX.en(c[1]) : "";
      if (!u) return bad.push(l.trim());
      u.hash = "";
      if (!host) host = u.host;
      if (u.host !== host) return other.push(u.href);
      if (seen[u.href]) return dup++;
      seen[u.href] = 1; urls.push([u.href, d]);
    });
    $("xml").value = urls.length ? xml(urls.slice(0, MAX), last) : "";
    var n = [];
    if (urls.length) n.push(["good", fa(urls.length) + " نشانی در sitemap."]);
    if (dup) n.push(["warn", fa(dup) + " نشانی تکراری حذف شد."]);
    if (bad.length) n.push(["bad", fa(bad.length) + " خط نشانی معتبر نبود؛ مثلاً: " + bad.slice(0, 3).join(" ، ")]);
    if (other.length) n.push(["bad", fa(other.length) + " نشانی از دامنه‌ی دیگری بود و کنار گذاشته شد (دامنه‌ی ملاک: " + host + ")."]);
    if (urls.length > MAX) n.push(["warn", "بیش از ۵۰٬۰۰۰ نشانی است؛ دانلود به شکل ZIP چند فایل و یک فهرست می‌دهد. کادر پایین فقط فایل اول را نشان می‌دهد."]);
    S.notes("snotes", n);
  }
  PX.watch(["dis", "alw", "smurl", "train", "aisearch"], build, 150);
  PX.watch(["tpath", "bot", "robots"], test, 150);
  PX.watch(["urls", "lastmod"], sitemap, 300);
  $("preset").addEventListener("change", preset);
  $("file").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (t) {
      var m = t.match(/<loc>[^<]+<\/loc>/g);
      $("urls").value = m ? m.map(function (x) { return x.slice(5, -6).replace(/&amp;/g, "&").trim(); }).join("\n") : t;
      sitemap();
    });
  });
  S.copyVal("rcp", "robots"); S.dl("rdl", "robots", "robots.txt");
  S.copyVal("scp", "xml");
  S.on("sdl", function () {
    if (!urls.length) return PX.msg("اول نشانی صفحه‌ها را بچسبان.", "err");
    if (urls.length <= MAX) return PX.download("sitemap.xml", $("xml").value, "application/xml");
    var files = [], origin = new URL(urls[0][0]).origin, idx = [];
    for (var i = 0; i * MAX < urls.length; i++) { files.push(["sitemap-" + (i + 1) + ".xml", xml(urls.slice(i * MAX, (i + 1) * MAX), $("lastmod").value)]); idx.push("  <sitemap><loc>" + origin + "/sitemap-" + (i + 1) + ".xml</loc></sitemap>"); }
    files.push(["sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + idx.join("\n") + "\n</sitemapindex>\n"]);
    PX.download("sitemaps.zip", PX.office.zip(files), "application/zip");
  });
  build();
})();
