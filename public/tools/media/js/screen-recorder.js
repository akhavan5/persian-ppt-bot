(function () {
  "use strict";
  var M = PX.media, $ = PX.$, fa = PX.fa;
  var rec = null, chunks = [], streams = [], actx = null, ticker = null, timer = 0, start = 0, paused = 0, pauseAt = 0, url = null, blob = null, busy = false;
  var md = navigator.mediaDevices || {};
  var canScreen = !!md.getDisplayMedia, canRec = !!window.MediaRecorder;
  if (!canRec) M.note("state", "این مرورگر ضبط را پشتیبانی نمی‌کند.", "bad");
  else if (!canScreen) { $("src").value = "cam"; M.note("state", "این مرورگر (معمولاً موبایل) ضبط صفحه ندارد؛ ضبط وب‌کم کار می‌کند.", "warn"); }
  function mime() { return ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0] || ""; }
  function buttons(on) { $("go").disabled = on; $("pause").disabled = $("stop").disabled = !on; $("src").disabled = on; }
  function cleanup() {
    streams.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); }); streams = [];
    if (ticker) { ticker.terminate(); ticker = null; }
    if (actx) { actx.close(); actx = null; }
    clearInterval(timer); $("live").srcObject = null; $("live").hidden = true; buttons(false); busy = false;
  }
  function video(stream) { var v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = stream; return v.play().then(function () { return v; }); }
  async function go() {
    if (busy || !canRec) return; busy = true; $("go").disabled = true;
    var src = $("src").value, mic = $("mic").checked;
    M.note("state", ""); $("result").textContent = ""; chunks = [];
    try {
      var screen = null, cam = null, micS = null, vTrack;
      if (src !== "cam") {
        if (!canScreen) throw new Error("ضبط صفحه در این مرورگر نیست.");
        screen = await md.getDisplayMedia({ video: { frameRate: 30 }, audio: $("sys").checked }); streams.push(screen);
      }
      if (src !== "screen") { cam = await md.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); streams.push(cam); }
      if (mic) { try { micS = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); streams.push(micS); } catch (e) { M.note("state", "میکروفون در دسترس نبود؛ بدون آن ضبط می‌شود.", "warn"); } }
      if (src === "both") {
        var sv = await video(screen), cv = await video(cam), can = document.createElement("canvas"), g = can.getContext("2d");
        can.width = sv.videoWidth || 1280; can.height = sv.videoHeight || 720;
        var paint = function () {
          g.drawImage(sv, 0, 0, can.width, can.height);
          var w = Math.round(can.width * +$("camsize").value / 100), h = Math.round(w * (cv.videoHeight || 9) / (cv.videoWidth || 16)), m = Math.round(can.width * 0.015), pos = $("campos").value;
          var x = pos.indexOf("l") >= 0 ? m : can.width - w - m, y = pos.indexOf("t") >= 0 ? m : can.height - h - m;
          g.drawImage(cv, x, y, w, h); g.strokeStyle = "#fff"; g.lineWidth = Math.max(3, can.width / 400); g.strokeRect(x, y, w, h);
        };
        paint(); ticker = new Worker("/tools/media/js/tick-worker.js"); ticker.onmessage = paint; ticker.postMessage(33);
        var out = can.captureStream(30); streams.push(out); vTrack = out.getVideoTracks()[0];
      } else vTrack = (screen || cam).getVideoTracks()[0];
      var audios = [screen, micS].filter(function (s) { return s && s.getAudioTracks().length; }), aTrack = null;
      if (audios.length === 1) aTrack = audios[0].getAudioTracks()[0];
      else if (audios.length > 1) {
        actx = new AudioContext(); var dest = actx.createMediaStreamDestination();
        audios.forEach(function (s) { actx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(dest); });
        aTrack = dest.stream.getAudioTracks()[0];
      }
      var final = new MediaStream(aTrack ? [vTrack, aTrack] : [vTrack]), type = mime();
      var n = +$("count").value;
      for (; n > 0; n--) { M.note("state", "شروع تا " + fa(n) + "…", "warn"); await new Promise(function (r) { setTimeout(r, 1000); }); }
      if (vTrack.readyState === "ended") throw new Error("اشتراک صفحه متوقف شد.");
      rec = new MediaRecorder(final, type ? { mimeType: type, videoBitsPerSecond: +$("q").value } : {});
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = finish;
      var main = (screen || cam).getVideoTracks()[0]; main.addEventListener("ended", stop);
      rec.start(1000); start = Date.now(); paused = 0; pauseAt = 0; buttons(true); $("pause").textContent = "⏸ مکث";
      $("live").srcObject = final; $("live").hidden = src !== "cam"; if (src === "cam") $("live").play();
      timer = setInterval(clock, 500); clock();
    } catch (e) {
      M.note("state", e.name === "NotAllowedError" ? "اجازه داده نشد یا انتخاب صفحه لغو شد." : e.name === "NotFoundError" ? "دوربین یا میکروفونی پیدا نشد." : "ضبط شروع نشد: " + e.message, "bad");
      cleanup();
    }
  }
  function clock() { var s = Math.floor(((pauseAt || Date.now()) - start - paused) / 1000); M.note("state", (pauseAt ? "مکث — " : "● در حال ضبط — ") + fa(PX.pad2(Math.floor(s / 60)) + ":" + PX.pad2(s % 60)), "bad"); }
  function stop() { if (rec && rec.state !== "inactive") rec.stop(); }
  function finish() {
    var type = rec.mimeType || "video/webm", ext = /mp4/.test(type) ? "mp4" : "webm";
    blob = new Blob(chunks, { type: type }); cleanup();
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
    var box = $("result"); box.textContent = "";
    box.appendChild(PX.el("video", { controls: "", src: url, "class": "preview" }));
    var b = PX.el("button", { type: "button", "data-nogate": "", text: "⬇ دانلود ویدیو (" + ext.toUpperCase() + "، " + fa((blob.size / 1048576).toFixed(1)) + " مگابایت)" }); b.onclick = function () { M.save(blob, "recording." + ext); };
    box.appendChild(PX.el("div", { "class": "btns" }, [b]));
    M.note("state", "ضبط تمام شد ✓ فایل فقط در همین صفحه است؛ پیش از بستن دانلودش کن.", "good");
  }
  M.on("go", go); M.on("stop", stop);
  M.on("pause", function () {
    if (!rec) return;
    if (rec.state === "recording") { rec.pause(); pauseAt = Date.now(); $("pause").textContent = "▶ ادامه"; }
    else if (rec.state === "paused") { rec.resume(); paused += Date.now() - pauseAt; pauseAt = 0; $("pause").textContent = "⏸ مکث"; }
    clock();
  });
  window.addEventListener("beforeunload", function (e) { if (rec && rec.state !== "inactive") { e.preventDefault(); e.returnValue = ""; } });
  buttons(false);
})();
