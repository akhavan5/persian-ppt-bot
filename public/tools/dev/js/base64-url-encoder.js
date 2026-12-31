(function () {
  "use strict";
  var V = PX.dev, $ = PX.$, fa = PX.fa;
  function b64(bytes) { var s = "", i; for (i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(s); }
  function unb64(s) {
    s = s.trim().replace(/^data:[^,]*,/, "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    if (!/^[A-Za-z0-9+\/]*$/.test(s) || s.length % 4 === 1) throw new Error("bad");
    var bin = atob(s + "===".slice((s.length + 3) % 4)), out = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function text(bytes) { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  function sniff(b) {
    var h = Array.prototype.slice.call(b, 0, 4).map(function (x) { return PX.pad2(x.toString(16)); }).join("");
    return /^89504e47/i.test(h) ? "png" : /^ffd8ff/i.test(h) ? "jpg" : /^25504446/i.test(h) ? "pdf" : /^504b0304/i.test(h) ? "zip" : /^47494638/i.test(h) ? "gif" : "bin";
  }
  var bytesOut = null;
  function run() {
    var mode = $("mode").value, s = $("src").value, out = "", url = $("safe").checked;
    bytesOut = null; V.note("state", "");
    if (!s) { $("dst").value = ""; return; }
    try {
      if (mode === "b64e") { out = b64(V.utf8(s)); if (url) out = out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
      else if (mode === "b64d") {
        var by = unb64(s);
        try { out = text(by); } catch (e) { bytesOut = by; V.note("state", "نتیجه متن نیست (" + sniff(by) + "، " + V.size(by.length) + ")؛ با دکمه‌ی «دانلود» فایلش را بگیر.", "warn"); }
      } else if (mode === "urle") out = encodeURIComponent(s);
      else if (mode === "urlf") out = encodeURI(s);
      else if (mode === "urld") out = decodeURIComponent($("plus").checked ? s.replace(/\+/g, " ") : s);
      else if (mode === "jwt") {
        var p = s.trim().replace(/^Bearer\s+/i, "").split(".");
        if (p.length !== 3) throw new Error("jwt");
        var h = JSON.parse(text(unb64(p[0]))), pl = JSON.parse(text(unb64(p[1]))), info = [];
        out = "// header\n" + JSON.stringify(h, null, 2) + "\n// payload\n" + JSON.stringify(pl, null, 2);
        [["iat", "صدور"], ["nbf", "شروع اعتبار"], ["exp", "انقضا"]].forEach(function (k) { if (typeof pl[k[0]] === "number") info.push(k[1] + ": " + new Date(pl[k[0]] * 1000).toLocaleString("fa-IR")); });
        var expired = typeof pl.exp === "number" && pl.exp * 1000 < Date.now();
        V.note("state", (expired ? "توکن منقضی شده است. " : "") + info.join(" | ") + " — امضا بررسی نمی‌شود.", expired ? "bad" : "warn");
      }
    } catch (e) { V.note("state", mode === "b64d" ? "متن ورودی Base64 معتبر نیست." : mode === "jwt" ? "این متن JWT معتبر نیست (سه بخش جدا با نقطه)." : "رمزگشایی نشد؛ نویسه‌ی % ناقص یا نامعتبر است.", "bad"); }
    $("dst").value = out;
  }
  PX.watch(["src", "mode", "safe", "plus"], run, 200);
  V.on("swap", function () {
    var d = $("dst").value; if (!d) return;
    var pair = { b64e: "b64d", b64d: "b64e", urle: "urld", urld: "urle", urlf: "urld" }, m = pair[$("mode").value];
    if (m) { $("src").value = d; $("mode").value = m; run(); }
  });
  V.on("clr", function () { $("src").value = ""; $("file").value = ""; run(); });
  $("file").addEventListener("change", function () {
    var f = this.files[0]; if (!f) return;
    if (f.size > 5 * 1048576) return V.note("state", "فایل بزرگ‌تر از ۵ مگابایت است.", "bad");
    f.arrayBuffer().then(function (buf) {
      var o = b64(new Uint8Array(buf));
      $("src").value = ""; bytesOut = null;
      $("dst").value = $("datauri").checked ? "data:" + (f.type || "application/octet-stream") + ";base64," + o : o;
      V.note("state", f.name + " — " + V.size(f.size) + " → " + fa(PX.sep(o.length)) + " نویسه", "good");
    });
  });
  V.copy("cp", "dst");
  V.on("dl", function () {
    if (bytesOut) return PX.download("decoded." + sniff(bytesOut), bytesOut, "application/octet-stream");
    var v = $("dst").value; v ? PX.download("result.txt", v) : PX.msg("هنوز نتیجه‌ای ساخته نشده است.", "err");
  });
})();
