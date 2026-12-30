/* هسته‌ی مشترک ابزارهای صدا (/tools/audio/*): خواندن فایل صوتی، رمزگذاری WAV و MP3 (lame)، برش، چسباندن، تغییر سرعت و رسم شکل موج.
   همه‌چیز در مرورگر کاربر اجرا می‌شود. روی /tools/persian/persian-core.js (PX) سوار است.
   داده‌ی صدا همه‌جا {ch: [Float32Array…], sr} است (یک یا دو کانال). */
(function () {
  "use strict";
  var AX = (PX.audio = {}), $ = PX.$, MAXMB = 200;

  /* ---------- زمان و قالب ---------- */
  AX.fmt = function (s) { s = Math.max(0, s || 0); var m = Math.floor(s / 60), r = s - m * 60; return m + ":" + (r < 10 ? "0" : "") + r.toFixed(1); };
  AX.parseTime = function (t) { // «1:23.5» یا «83.5» (ارقام فارسی هم) ← ثانیه
    t = PX.en(String(t)).trim().replace("٫", ".").replace(",", "."); if (!t) return NaN;
    var p = t.split(":").map(Number); if (p.some(isNaN)) return NaN;
    return p.length === 1 ? p[0] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  };
  AX.bytes = function (n) { return n < 1048576 ? PX.fa(Math.round(n / 1024)) + " کیلوبایت" : PX.fa((n / 1048576).toFixed(1).replace(".", "٫")) + " مگابایت"; };
  AX.dur = function (ch, sr) { return ch[0].length / sr; };
  AX.baseName = function (n) { return String(n).replace(/\.[^.]+$/, "") || "audio"; };

  /* ---------- خواندن WAV (PCM ۸/۱۶/۲۴/۳۲ بیت و float) ---------- */
  AX.parseWav = function (buf) {
    var v = new DataView(buf); if (buf.byteLength < 44 || v.getUint32(0) !== 0x52494646 || v.getUint32(8) !== 0x57415645) return null;
    var p = 12, fmt = null, data = null;
    while (p + 8 <= buf.byteLength) {
      var id = v.getUint32(p), size = v.getUint32(p + 4, true), body = p + 8;
      if (id === 0x666d7420) fmt = { tag: v.getUint16(body, true), n: v.getUint16(body + 2, true), sr: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
      else if (id === 0x64617461) { data = { o: body, len: Math.min(size, buf.byteLength - body) }; break; }
      p = body + size + (size & 1);
    }
    if (!fmt || !data) return null;
    if (fmt.tag === 0xfffe && p) fmt.tag = v.getUint16(p + 8 + 24, true);
    var n = Math.min(fmt.n, 2), bps = fmt.bits / 8, frames = Math.floor(data.len / (bps * fmt.n)), ch = [], i, c, x;
    if (!(fmt.tag === 1 && [8, 16, 24, 32].indexOf(fmt.bits) >= 0) && !(fmt.tag === 3 && [32, 64].indexOf(fmt.bits) >= 0)) return { error: "این WAV فشرده یا با قالب پشتیبانی‌نشده است (فقط PCM و float)." };
    for (c = 0; c < n; c++) ch.push(new Float32Array(frames));
    for (i = 0; i < frames; i++) for (c = 0; c < n; c++) {
      var o = data.o + (i * fmt.n + c) * bps;
      if (fmt.tag === 3) x = fmt.bits === 32 ? v.getFloat32(o, true) : v.getFloat64(o, true);
      else if (fmt.bits === 16) x = v.getInt16(o, true) / 32768;
      else if (fmt.bits === 8) x = (v.getUint8(o) - 128) / 128;
      else if (fmt.bits === 24) { x = v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16); x /= 8388608; }
      else x = v.getInt32(o, true) / 2147483648;
      ch[c][i] = x;
    }
    return { ch: ch, sr: fmt.sr };
  };
  AX.encodeWav = function (ch, sr) {
    var n = ch.length, len = ch[0].length, buf = new ArrayBuffer(44 + len * n * 2), v = new DataView(buf), i, c, o = 44;
    var w = function (p, s) { for (var k = 0; k < s.length; k++) v.setUint8(p + k, s.charCodeAt(k)); };
    w(0, "RIFF"); v.setUint32(4, 36 + len * n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, n, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * n * 2, true); v.setUint16(32, n * 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, len * n * 2, true);
    for (i = 0; i < len; i++) for (c = 0; c < n; c++) { var x = Math.max(-1, Math.min(1, ch[c][i])); v.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); o += 2; }
    return new Blob([buf], { type: "audio/wav" });
  };

  /* ---------- MP3 با lame (/lame.min.js) ---------- */
  var scripts = {};
  AX.loadScript = function (src) {
    return scripts[src] || (scripts[src] = new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { delete scripts[src]; rej(new Error("بارگذاری " + src + " ناموفق بود؛ اینترنت را بررسی کن.")); }; document.head.appendChild(s); }));
  };
  var LAME_RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
  AX.mp3Rate = function (sr) { return LAME_RATES.indexOf(sr) >= 0 ? sr : sr > 48000 ? 48000 : LAME_RATES.reduce(function (a, b) { return Math.abs(b - sr) < Math.abs(a - sr) ? b : a; }); };
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };
  AX.encodeMp3 = async function (ch, sr, kbps, onProg, mono) {
    if (typeof lamejs === "undefined" || !lamejs.Mp3Encoder) await AX.loadScript("/lame.min.js");
    var rate = AX.mp3Rate(sr); if (rate !== sr) { ch = ch.map(function (c) { return AX.resampleLinear(c, sr, rate); }); sr = rate; }
    if (mono && ch.length > 1) ch = [AX.mix(ch)];
    var n = Math.min(2, ch.length), enc = new lamejs.Mp3Encoder(n, sr, kbps), parts = [], len = ch[0].length, B = 1152, i = 0, k = 0;
    var toI16 = function (a, s, e) { var o = new Int16Array(e - s), j; for (j = s; j < e; j++) { var x = Math.max(-1, Math.min(1, a[j])); o[j - s] = x < 0 ? x * 32768 : x * 32767; } return o; };
    for (i = 0; i < len; i += B, k++) {
      var e = Math.min(len, i + B), out = n === 2 ? enc.encodeBuffer(toI16(ch[0], i, e), toI16(ch[1], i, e)) : enc.encodeBuffer(toI16(ch[0], i, e));
      if (out.length) parts.push(out);
      if (k % 300 === 0) { if (onProg) onProg(i / len); await tick(); }
    }
    var f = enc.flush(); if (f.length) parts.push(f);
    if (onProg) onProg(1);
    return new Blob(parts, { type: "audio/mpeg" });
  };

  /* ---------- پردازش ---------- */
  AX.mix = function (ch) { if (ch.length === 1) return ch[0]; var o = new Float32Array(ch[0].length), i, c; for (i = 0; i < o.length; i++) { var s = 0; for (c = 0; c < ch.length; c++) s += ch[c][i]; o[i] = s / ch.length; } return o; };
  AX.resampleLinear = function (a, from, to) {
    if (from === to) return a; var n = Math.max(1, Math.round(a.length * to / from)), o = new Float32Array(n), r = from / to, i;
    for (i = 0; i < n; i++) { var p = i * r, j = Math.floor(p), f = p - j; o[i] = a[j] * (1 - f) + (a[Math.min(a.length - 1, j + 1)] * f); }
    return o;
  };
  AX.slice = function (ch, sr, a, b) { var s = Math.max(0, Math.round(a * sr)), e = Math.min(ch[0].length, Math.round(b * sr)); return ch.map(function (c) { return c.slice(s, Math.max(s, e)); }); };
  AX.cutOut = function (ch, sr, a, b) { // حذف بازه‌ی [a,b] و چسباندن دو طرف
    var s = Math.max(0, Math.round(a * sr)), e = Math.min(ch[0].length, Math.round(b * sr));
    return ch.map(function (c) { var o = new Float32Array(c.length - (e - s)); o.set(c.subarray(0, s)); o.set(c.subarray(e), s); return o; });
  };
  AX.fade = function (ch, sr, inS, outS) {
    return ch.map(function (c) {
      var o = c.slice(), n = o.length, fi = Math.min(n, Math.round(inS * sr)), fo = Math.min(n, Math.round(outS * sr)), i;
      for (i = 0; i < fi; i++) o[i] *= i / fi; for (i = 0; i < fo; i++) o[n - 1 - i] *= i / fo; return o;
    });
  };
  // list: [{ch, sr}] ← یک صدا؛ gap: ثانیه سکوت بین فایل‌ها
  AX.concat = function (list, gap) {
    var sr = Math.min(48000, Math.max.apply(null, list.map(function (x) { return x.sr; }))), n = Math.min(2, Math.max.apply(null, list.map(function (x) { return x.ch.length; })));
    var parts = list.map(function (x) { var cc = x.ch.map(function (c) { return AX.resampleLinear(c, x.sr, sr); }); while (cc.length < n) cc.push(cc[0]); return cc.slice(0, n); });
    var g = Math.round((gap || 0) * sr), total = parts.reduce(function (s, p) { return s + p[0].length; }, 0) + g * (parts.length - 1), out = [], c, pos;
    for (c = 0; c < n; c++) { var o = new Float32Array(total); pos = 0; parts.forEach(function (p, i) { o.set(p[c], pos); pos += p[c].length + (i < parts.length - 1 ? g : 0); }); out.push(o); }
    return { ch: out, sr: sr };
  };
  // تغییر سرعت همراه با تغییر زیروبمی (مثل نوار): rate > 1 تندتر
  AX.speedTape = function (ch, rate) { return ch.map(function (c) { return AX.resampleLinear(c, rate, 1); }); };
  // تغییر سرعت بدون تغییر زیروبمی (WSOLA)
  AX.speedKeepPitch = async function (ch, sr, rate, onProg) {
    if (Math.abs(rate - 1) < 0.001) return ch.map(function (c) { return c.slice(); });
    var len = ch[0].length, N = Math.max(256, Math.round(sr * 0.04)), Hs = N >> 1, Ha = Hs * rate, D = Math.max(1, Math.round(sr / 11025)), tol = Math.round(sr * 0.012), nOut = Math.ceil(len / rate) + N * 2;
    var win = new Float32Array(N), i, c; for (i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / N);
    var m = AX.mix(ch), dm = new Float32Array(Math.floor(len / D)); for (i = 0; i < dm.length; i++) dm[i] = m[i * D];
    var out = ch.map(function () { return new Float32Array(nOut); }), ws = new Float32Array(nOut), prev = 0, k = 0, hsD = Math.max(1, Math.floor(Hs / D)), tolD = Math.max(1, Math.floor(tol / D));
    for (k = 0; ; k++) {
      var ideal = Math.round(k * Ha), pos = ideal; if (ideal + N > len) break;
      if (k > 0) {
        var natural = prev + Hs, nD = Math.floor(natural / D), best = -Infinity, bp = ideal, base = Math.floor(ideal / D), d;
        for (d = -tolD; d <= tolD; d++) {
          var cand = base + d; if (cand < 0 || (cand + hsD) * D + D > len || nD + hsD >= dm.length) continue;
          var sum = 0, e = 0, j; for (j = 0; j < hsD; j++) { var a = dm[nD + j], b = dm[cand + j]; sum += a * b; e += b * b; }
          var score = sum / Math.sqrt(e + 1e-9); if (score > best) { best = score; bp = cand * D; }
        }
        pos = Math.max(0, Math.min(len - N, bp));
      }
      var o = k * Hs; if (o + N > nOut) break;
      for (c = 0; c < ch.length; c++) { var src = ch[c], dst = out[c], j2; for (j2 = 0; j2 < N; j2++) dst[o + j2] += src[pos + j2] * win[j2]; }
      for (i = 0; i < N; i++) ws[o + i] += win[i];
      prev = pos;
      if (k % 80 === 0) { if (onProg) onProg(Math.min(1, ideal / len)); await tick(); }
    }
    var used = Math.min(nOut, Math.max(1, Math.round(len / rate)));
    return out.map(function (d) { var r = new Float32Array(used), j3; for (j3 = 0; j3 < used; j3++) r[j3] = ws[j3] > 1e-3 ? d[j3] / ws[j3] : 0; return r; });
  };

  /* ---------- بلندی، مکث و حجم ---------- */
  // بلندی گفتار را به سطح یکنواخت می‌رساند (میانگین حدود ۱۷- دسی‌بل) و قله‌ها را نرم محدود می‌کند
  AX.normalize = function (ch, sr) {
    var m = AX.mix(ch), W = Math.max(1, Math.round(sr * 0.05)), r = [], i, j;
    for (i = 0; i + W <= m.length; i += W) { var s = 0; for (j = i; j < i + W; j++) s += m[j] * m[j]; r.push(Math.sqrt(s / W)); }
    var max = r.reduce(function (a, b) { return Math.max(a, b); }, 0); if (max < 1e-4) return ch;
    var loud = r.filter(function (x) { return x > max * 0.1; }), rms = Math.sqrt(loud.reduce(function (a, x) { return a + x * x; }, 0) / loud.length);
    var g = Math.min(20, 0.14 / rms);
    return ch.map(function (c) {
      var o = new Float32Array(c.length), k;
      for (k = 0; k < c.length; k++) { var x = c[k] * g, a = Math.abs(x); o[k] = a <= 0.7 ? x : (x < 0 ? -1 : 1) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
      return o;
    });
  };
  // مکث‌های بلندتر از min ثانیه به keep ثانیه کوتاه می‌شوند؛ آستانه از نویز زمینه‌ی خود فایل برآورد می‌شود
  AX.trimSilence = function (ch, sr, o) {
    var min = o.min || 0.8, keep = o.keep == null ? 0.3 : o.keep, m = AX.mix(ch), W = Math.max(1, Math.round(sr * 0.02)), r = [], i, j;
    for (i = 0; i < m.length; i += W) { var s = 0, e = Math.min(m.length, i + W); for (j = i; j < e; j++) s += m[j] * m[j]; r.push(Math.sqrt(s / (e - i))); }
    var q = r.slice().sort(function (a, b) { return a - b; }), floor = q[Math.floor(q.length * 0.1)] || 0, high = q[Math.floor(q.length * 0.95)] || 0;
    var th = Math.min(Math.max(0.004, floor * 2.5), high * 0.15), ranges = [], start = 0, k = 0, half = Math.round(keep * sr / 2);
    while (k < r.length) {
      if (r[k] >= th) { k++; continue; }
      var a = k; while (k < r.length && r[k] < th) k++;
      var from = a * W, to = Math.min(m.length, k * W);
      if ((to - from) / sr < min) continue;
      var cutA = from === 0 ? 0 : from + half, cutB = to === m.length ? m.length : to - half;
      if (cutB <= cutA) continue;
      ranges.push([start, cutA]); start = cutB;
    }
    ranges.push([start, m.length]);
    ranges = ranges.filter(function (x) { return x[1] > x[0]; });
    var total = ranges.reduce(function (t, x) { return t + x[1] - x[0]; }, 0), f = Math.round(sr * 0.005);
    if (!total) return ch;
    return ch.map(function (c) {
      var out = new Float32Array(total), p = 0;
      ranges.forEach(function (x) {
        var part = c.slice(x[0], x[1]), n = part.length, t;
        for (t = 0; t < f && t < n; t++) { if (x[0] > 0) part[t] *= t / f; if (x[1] < c.length) part[n - 1 - t] *= t / f; }
        out.set(part, p); p += n;
      });
      return out;
    });
  };
  // بیت‌ریت و نرخ نمونه‌ای که MP3 را زیر maxBytes نگه دارد؛ ok=false یعنی حتی کمترین هم جا نمی‌شود
  AX.fitMp3 = function (dur, maxBytes) {
    var want = maxBytes * 8 / dur / 1000 * 0.97, list = [16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192], kb = list[0];
    list.forEach(function (k) { if (k <= want) kb = k; });
    return { kb: kb, ok: want >= 16, mono: kb < 96, rate: kb < 32 ? 22050 : 0 };
  };
  AX.mp3Under = async function (ch, sr, maxBytes, onProg) {
    var f = AX.fitMp3(ch[0].length / sr, maxBytes);
    if (f.rate && sr > f.rate) { ch = ch.map(function (c) { return AX.resampleLinear(c, sr, f.rate); }); sr = f.rate; }
    return { blob: await AX.encodeMp3(ch, sr, f.kb, onProg, f.mono), kb: f.kb, mono: f.mono, ok: f.ok };
  };

  /* ---------- رمزگشایی فایل ---------- */
  var actx = null;
  AX.ctx = function () { return actx || (actx = new (window.AudioContext || window.webkitAudioContext)()); };
  AX.decode = async function (file) {
    if (file.size > MAXMB * 1048576) throw new Error("«" + file.name + "» بزرگ‌تر از " + PX.fa(MAXMB) + " مگابایت است؛ فایل کوچک‌تری انتخاب کن.");
    var buf = await file.arrayBuffer(), w = /\.wav$/i.test(file.name) || /wav/.test(file.type) ? AX.parseWav(buf) : null;
    if (w && w.error) throw new Error(w.error);
    if (w) return w;
    var ab = await new Promise(function (res, rej) { var p = AX.ctx().decodeAudioData(buf.slice(0), res, rej); if (p && p.then) p.then(res, rej); }).catch(function () { throw new Error("«" + file.name + "» را نتوانستم بخوانم؛ فرمت صوتی پشتیبانی‌نشده یا فایل خراب است."); });
    var ch = [], i; for (i = 0; i < Math.min(2, ab.numberOfChannels); i++) ch.push(ab.getChannelData(i).slice());
    return { ch: ch, sr: ab.sampleRate };
  };

  /* ---------- رابط ---------- */
  var AUDIO_RE = /\.(wav|mp3|m4a|aac|ogg|oga|opus|flac|webm|weba|mp4|3gp|amr|caf)$/i;
  AX.isVideo = function (f) { return /^video\//.test(f.type) || /\.(mp4|mov|mkv|webm|m4v|3gp)$/i.test(f.name); };
  AX.isAudio = function (f) { return /^audio\//.test(f.type) || AUDIO_RE.test(f.name) || (/^video\/(webm|mp4)$/.test(f.type) && AUDIO_RE.test(f.name)); };
  AX.drop = function (o) {
    var zone = $(o.zone || "drop"), input = $(o.input || "file"), pick = $(o.pick || "pick");
    function take(list) { var all = Array.prototype.slice.call(list), ok = all.filter(function (f) { return AX.isAudio(f) || (o.video && AX.isVideo(f)); }); if (all.length && !ok.length) return PX.msg("فقط فایل صوتی (WAV، MP3، M4A، OGG، FLAC، WebM…) پذیرفته می‌شود.", "err"); if (ok.length < all.length) PX.msg("فایل‌های غیرصوتی کنار گذاشته شد.", "err"); else PX.msg(""); o.onFiles(o.multiple ? ok : ok.slice(0, 1)); }
    pick.onclick = function () { input.click(); };
    input.onchange = function () { take(input.files); input.value = ""; };
    ["dragenter", "dragover"].forEach(function (e) { zone.addEventListener(e, function (ev) { ev.preventDefault(); zone.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (e) { zone.addEventListener(e, function (ev) { ev.preventDefault(); zone.classList.remove("on"); }); });
    zone.addEventListener("drop", function (ev) { take(ev.dataTransfer.files); });
  };
  AX.prog = function (v) { var p = $("prog"); if (!p) return; if (v == null) { p.hidden = true; return; } p.hidden = false; p.value = Math.round(v * 100); };
  var urls = [];
  AX.url = function (blob) { var u = URL.createObjectURL(blob); urls.push(u); return u; };
  AX.clearUrls = function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; };
  // نتیجه: پخش‌کننده + دکمه‌ی دانلود
  AX.result = function (box, o) {
    var u = AX.url(o.blob), a = PX.el("a", { "class": "btn", href: u, download: o.name, text: "⬇ دانلود " + o.name });
    var row = PX.el("div", { "class": "row2" }, [PX.el("span", { "class": "muted", text: o.info || (AX.bytes(o.blob.size)) }), a]);
    box.appendChild(PX.el("div", { "class": "out aout" }, [PX.el("strong", { text: o.name }), PX.el("audio", { controls: "", src: u, preload: "metadata" }), row]));
  };
  AX.peaks = function (ch, n) {
    var m = AX.mix(ch), p = new Float32Array(n), step = m.length / n, i, j;
    for (i = 0; i < n; i++) { var mx = 0, s = Math.floor(i * step), e = Math.min(m.length, Math.max(s + 1, Math.floor((i + 1) * step))); for (j = s; j < e; j += Math.max(1, Math.floor((e - s) / 50))) { var x = Math.abs(m[j]); if (x > mx) mx = x; } p[i] = mx; }
    return p;
  };
  AX.draw = function (canvas, peaks, sel, head) {
    var w = canvas.clientWidth || 600, h = canvas.clientHeight || 140, r = window.devicePixelRatio || 1; canvas.width = w * r; canvas.height = h * r;
    var g = canvas.getContext("2d"), css = getComputedStyle(document.documentElement), pri = (css.getPropertyValue("--primary") || "#2563eb").trim() || "#2563eb";
    g.scale(r, r); g.clearRect(0, 0, w, h);
    if (sel) { g.fillStyle = "rgba(37,99,235,.12)"; g.fillRect(sel[0] * w, 0, (sel[1] - sel[0]) * w, h); }
    var i, bw = w / peaks.length; g.fillStyle = "#9db8ee";
    for (i = 0; i < peaks.length; i++) { var x = i * bw, f = i / peaks.length, on = !sel || (f >= sel[0] && f <= sel[1]); g.fillStyle = on ? pri : "#c3d0ea"; var bh = Math.max(1, peaks[i] * (h - 8)); g.fillRect(x, (h - bh) / 2, Math.max(1, bw - 0.5), bh); }
    if (sel) { g.fillStyle = "#d92d20"; g.fillRect(sel[0] * w - 1, 0, 2, h); g.fillRect(sel[1] * w - 1, 0, 2, h); }
    if (head != null) { g.fillStyle = "#111827"; g.fillRect(head * w - 1, 0, 2, h); }
  };
  // فهرست فایل‌ها با جابه‌جایی و حذف؛ items: [{file, ...}]
  AX.fileList = function (ul, items, o) {
    o = o || {}; ul.textContent = "";
    items.forEach(function (it, i) {
      var mk = function (t, title, fn) { var b = PX.el("button", { type: "button", "class": "alt mini", title: title, "aria-label": title, "data-nogate": "", text: t }); b.onclick = fn; return b; };
      var kids = [PX.el("span", { "class": "num", text: PX.fa(i + 1) }), PX.el("span", { "class": "nm", text: it.file.name, title: it.file.name }), PX.el("span", { "class": "muted", text: AX.bytes(it.file.size) })];
      if (o.move) { if (i > 0) kids.push(mk("↑", "بالا", function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); AX.fileList(ul, items, o); if (o.onChange) o.onChange(); })); if (i < items.length - 1) kids.push(mk("↓", "پایین", function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); AX.fileList(ul, items, o); if (o.onChange) o.onChange(); })); }
      kids.push(mk("✕", "حذف", function () { items.splice(i, 1); AX.fileList(ul, items, o); if (o.onChange) o.onChange(); }));
      ul.appendChild(PX.el("li", { "class": "fitem" }, kids));
    });
  };
  // رمزگذاری بر اساس قالب انتخابی: wav یا mp3
  AX.encode = function (ch, sr, fmt, kbps, mono) { return fmt === "mp3" ? AX.encodeMp3(ch, sr, kbps, AX.prog, mono) : Promise.resolve(AX.encodeWav(ch, sr)); };
  AX.ext = function (fmt) { return fmt === "mp3" ? ".mp3" : ".wav"; };
})();
