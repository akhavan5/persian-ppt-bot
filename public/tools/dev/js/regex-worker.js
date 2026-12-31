/* اجرای عبارت منظم جدا از صفحه تا الگوی پرهزینه مرورگر را قفل نکند */
onmessage = function (e) {
  var d = e.data;
  try {
    var re = new RegExp(d.pattern, d.flags), all = new RegExp(d.pattern, d.flags.indexOf("g") >= 0 ? d.flags : d.flags + "g"), out = [], m, total = 0;
    while ((m = all.exec(d.text))) {
      total++;
      if (out.length < 1000) out.push({ i: m.index, v: m[0], g: Array.prototype.slice.call(m, 1), n: m.groups ? Object.assign({}, m.groups) : null });
      if (m[0] === "") all.lastIndex += (all.unicode || all.unicodeSets) && d.text.codePointAt(all.lastIndex) > 65535 ? 2 : 1;
      if (d.flags.indexOf("g") < 0 || total >= 20000) break;
    }
    postMessage({ list: out, total: total, rep: d.replace == null ? null : d.text.replace(re, d.replace) });
  } catch (err) { postMessage({ error: err.message }); }
};
