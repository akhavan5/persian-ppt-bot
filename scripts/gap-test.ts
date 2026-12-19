// اجرا: npx tsx scripts/gap-test.ts  (آزمون با fetch و KV شبیه‌سازی‌شده؛ به توکن واقعی نیاز ندارد)
import { GAP_ID_BASE, fromGapId, gapInlineKeyboard, gapReplyKeyboard, gapText, htmlToGapText, isGapId, toGapId } from "../src/gap-format";
import { SPLUS_ID_BASE, isSplusId, toSplusId } from "../src/splus-format";
import { isBaleId } from "../src/bale-format";
import { isEitaaId } from "../src/eitaa-format";
import { isRubikaId } from "../src/rubika-format";
import { botPlatform } from "../src/settings";
import { GapError, gapSendFile, gapTg, readGapBody, gapWebhookUrl, setupGap } from "../src/gap-api";
import { normalizeGapUpdate } from "../src/gap-update";
import { sendDocument, sendMessage, sendPhoto, tg } from "../src/telegram";

const mem = new Map<string, string>();
const KV: any = {
  get: async (k: string, t?: string) => { const v = mem.get(k) ?? null; return v && t === "json" ? JSON.parse(v) : v; },
  put: async (k: string, v: string) => { mem.set(k, v); },
  delete: async (k: string) => { mem.delete(k); },
};
interface Call { url: string; method: string; token: string | null; ct: string | null; form: Record<string, string>; multipart: boolean }
const calls: Call[] = [];
let reject400WhenKeyboard = false, failUpload = false, rejectImageKind = false;
(globalThis as any).fetch = async (url: string, init: any) => {
  const form: Record<string, string> = {};
  let multipart = false;
  if (init?.body instanceof URLSearchParams) for (const [k, v] of init.body.entries()) form[k] = v;
  else if (init?.body instanceof FormData) { multipart = true; for (const [k, v] of init.body.entries()) form[k] = typeof v === "string" ? v : `<file:${(v as File).name}>`; }
  const h = new Headers(init?.headers);
  calls.push({ url: String(url), method: String(url).split("/").pop()!, token: h.get("token"), ct: h.get("content-type"), form, multipart });
  const m = String(url).split("/").pop()!;
  if (m === "upload") return failUpload ? new Response("", { status: 500 }) : new Response(JSON.stringify({ id: "up1", name: "a.pdf" }), { status: 200 });
  if (m === "sendMessage") {
    if (reject400WhenKeyboard && (form.inline_keyboard || form.reply_keyboard)) return new Response(JSON.stringify({ error: "Invalid data passed: inline_keyboard" }), { status: 400 });
    if (rejectImageKind && form.type === "image") return new Response(JSON.stringify({ error: "Invalid data passed: data" }), { status: 400 });
    return new Response(JSON.stringify({ id: 1000 + calls.length }), { status: 200 });
  }
  return new Response("", { status: 200 });
};
const env: any = { KV, GAP_BOT_TOKEN: "TOK", SITE_URL: "https://pptsaz.ir", PLATFORM: "gap", TELEGRAM_BOT_TOKEN: "TG", TELEGRAM_WEBHOOK_SECRET: "sec", GAP_BOT_USERNAME: "@pptbot" };
const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) { console.log("FAIL", msg, JSON.stringify(a), "!=", JSON.stringify(b)); process.exitCode = 1; } else console.log("ok  ", msg);
};
const last = () => calls[calls.length - 1];

(async () => {
  // ---------- شناسه‌ها ----------
  const g = toGapId(123456);
  eq([isGapId(g), isSplusId(g), isEitaaId(g), isRubikaId(g), isBaleId(g), fromGapId(g), botPlatform(g)], [true, false, false, false, false, 123456, "gap"], "gap id range + botPlatform");
  eq([isSplusId(toSplusId(5)), isGapId(toSplusId(5)), botPlatform(toSplusId(5)), isGapId(GAP_ID_BASE - 1), isSplusId(GAP_ID_BASE - 1), isSplusId(GAP_ID_BASE), isGapId(GAP_ID_BASE)], [true, false, "splus", false, true, false, true], "splus/gap boundary");
  eq([isGapId(99), botPlatform(99)], [false, "tg"], "telegram id untouched");

  // ---------- قالب‌بندی ----------
  eq(htmlToGapText('<b>a</b> &amp; <a href="https://x.ir/p?a=1&amp;b=2">go</a> <code>z</code><br>x'), "a & go: https://x.ir/p?a=1&b=2 z\nx", "html -> plain + link");
  eq(htmlToGapText('<a href="tg://user?id=1">کاربر</a> <a href="https://a.ir">https://a.ir</a>'), "کاربر https://a.ir", "non-http link dropped, same-text link deduped");
  eq(gapText("<b>تلگرامت</b> و تلگرام"), "گپت و گپ", "wording");
  eq(gapText("x".repeat(5000)).length, 4096, "text clamp");
  const ik = gapInlineKeyboard({ inline_keyboard: [[{ text: "x", callback_data: "p:1" }, { text: "site", url: "https://a.b" }], [{ text: "app", web_app: { url: "https://a.b/app" } }, { text: "bad", url: "tg://x" }]] }, "https://pptsaz.ir");
  eq(ik, [[{ text: "x", cb_data: "p:1" }, { text: "site", url: "https://a.b" }], [{ text: "app", url: "https://a.b/app", open_in: "webview_with_header" }]], "inline keyboard");
  eq(gapInlineKeyboard({ inline_keyboard: [[]] }, "https://x"), undefined, "empty inline -> undefined");
  const rk = gapReplyKeyboard({ keyboard: [[{ text: "📱 اشتراک‌گذاری شماره‌ام", request_contact: true }], [{ text: "⏭ فعلاً نه" }]] });
  eq([rk.keyboard, rk.askPhone], [[[{ $contact: "📱 اشتراک‌گذاری شماره‌ام" }], [{ "⏭ فعلاً نه": "⏭ فعلاً نه" }]], true], "reply keyboard + $contact");
  eq(gapReplyKeyboard({ remove_keyboard: true }), { askPhone: false, remove: true }, "remove keyboard");

  // ---------- دریافت ----------
  const t = await normalizeGapUpdate(env, { chat_id: 777, type: "text", from: JSON.stringify({ id: 777, name: "Ali", username: "ali_u" }), data: "سلام" });
  eq([t.message.chat.id === toGapId(777), t.message.from.id === toGapId(777), t.message.text, t.message.from.first_name, t.message.from.username, t.message.chat.type], [true, true, "سلام", "Ali", "ali_u", "private"], "normalize text (from as JSON string)");
  eq((await normalizeGapUpdate(env, { chat_id: "777", type: "join" })).message.text, "/start", "join -> /start (string chat_id)");
  eq([await normalizeGapUpdate(env, { chat_id: 777, type: "leave" }), await normalizeGapUpdate(env, { chat_id: 777, type: "paycallback", data: "{}" }), await normalizeGapUpdate(env, { chat_id: 777, type: "submitForm", data: "{}" }), await normalizeGapUpdate(env, { chat_id: "abc", type: "text", data: "x" }), await normalizeGapUpdate(env, { chat_id: 777, type: "text", data: "  " })], [null, null, null, null, null], "ignored events");
  const cbq = await normalizeGapUpdate(env, { chat_id: 777, type: "triggerButton", from: { name: "Ali" }, data: JSON.stringify({ data: "p:1", message_id: 98, callback_id: "XoXN/QCEMd4JeICk" }) });
  eq([cbq.callback_query.id, cbq.callback_query.data, cbq.callback_query.message.message_id, cbq.callback_query.message.chat.id === toGapId(777), cbq.callback_query.from.id === toGapId(777)], ["XoXN/QCEMd4JeICk", "p:1", 98, true, true], "normalize triggerButton (data as JSON string)");
  const cbo = await normalizeGapUpdate(env, { chat_id: 777, type: "triggerButton", data: { data: "yes", message_id: 5, callback_id: "c" } });
  eq([cbo.callback_query.data, cbo.callback_query.message.message_id], ["yes", 5], "normalize triggerButton (data as object)");
  // مخاطب: بدون درخواست قبلی user_id ندارد (رد می‌شود)، با درخواست دارد
  const c1 = await normalizeGapUpdate(env, { chat_id: 777, type: "contact", data: '{"name":"Ehsan","phone":"+989356167766"}' });
  eq([c1.message.contact.phone_number, c1.message.contact.user_id], ["+989356167766", undefined], "contact without ask: no user_id");
  mem.set(`gp:ask:${toGapId(777)}`, "1");
  const c2 = await normalizeGapUpdate(env, { chat_id: 777, type: "contact", data: '{"name":"Ehsan","phone":"+989356167766"}' });
  eq(c2.message.contact.user_id === toGapId(777), true, "contact after ask: user_id = from.id");
  const fl = await normalizeGapUpdate(env, { chat_id: 777, type: "file", data: JSON.stringify({ name: "a.pdf", size: 1234, url: "https://files.gap.im/x" }) });
  eq([fl.message.document.file_name, fl.message.document.mime_type, fl.message.document.file_size, fl.message.document.file_id.includes("files.gap.im")], ["a.pdf", "application/pdf", 1234, true], "normalize file -> document");
  const im = await normalizeGapUpdate(env, { chat_id: 777, type: "image", data: '{"url":"https://f/x"}' });
  const vo = await normalizeGapUpdate(env, { chat_id: 777, type: "voice", data: '{"url":"https://f/v"}' });
  const au = await normalizeGapUpdate(env, { chat_id: 777, type: "audio", data: '{"name":"s","url":"https://f/a"}' });
  eq([Array.isArray(im.message.photo), vo.message.voice.mime_type, au.message.audio.file_name], [true, "audio/ogg", "s.mp3"], "image/voice/audio mapping");
  const loc = await normalizeGapUpdate(env, { chat_id: 777, type: "location", data: '{"lat":"36.29","long":"59.60","desc":""}' });
  eq([loc.message.location.latitude, loc.message.location.longitude], [36.29, 59.6], "location");

  // ---------- ارسال (tg() ← مسیریابی از روی شناسه) ----------
  calls.length = 0;
  const r1 = await tg<{ message_id: number }>({ ...env, PLATFORM: undefined }, "sendMessage", { chat_id: g, text: '<b>سلام</b> <a href="https://x.ir">لینک</a>', parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "بله", callback_data: "yes" }]] } });
  const c = last();
  eq([c.url, c.token, c.ct, c.form.chat_id, c.form.type, c.form.data, JSON.parse(c.form.inline_keyboard)], ["https://api.gap.im/sendMessage", "TOK", "application/x-www-form-urlencoded", "123456", "text", "سلام لینک: https://x.ir", [[{ text: "بله", cb_data: "yes" }]]], "sendMessage routed to Gap by id");
  eq(typeof r1.message_id === "number" && r1.message_id > 0, true, "sendMessage returns numeric message_id");
  eq(calls.every((x) => !x.url.includes("telegram.org")), true, "telegram not called");
  // sendMessage helper (parse_mode HTML پیش‌فرض)
  calls.length = 0;
  await sendMessage(env, g, "<i>hi</i>");
  eq([last().form.data, last().form.parse_mode], ["hi", undefined], "sendMessage() helper -> plain, no parse_mode");
  // کیبورد رد شد ⇒ ارسال دوباره بدون کیبورد
  calls.length = 0; reject400WhenKeyboard = true;
  const r2 = await gapTg(env, "sendMessage", { chat_id: g, text: "x", reply_markup: { inline_keyboard: [[{ text: "a", callback_data: "b" }]] } });
  reject400WhenKeyboard = false;
  eq([calls.length, calls[1].form.inline_keyboard, r2.message_id > 0], [2, undefined, true], "keyboard 400 -> retry without keyboard");
  // درخواست شماره
  calls.length = 0; mem.clear();
  await gapTg(env, "sendMessage", { chat_id: g, text: "شماره", reply_markup: { keyboard: [[{ text: "📱", request_contact: true }]] } });
  eq([JSON.parse(last().form.reply_keyboard), mem.get(`gp:ask:${g}`)], [{ keyboard: [[{ $contact: "📱" }]] }, "1"], "request_contact -> $contact + ask flag");
  await gapTg(env, "sendMessage", { chat_id: g, text: "ok", reply_markup: { remove_keyboard: true } });
  eq(mem.get(`gp:ask:${g}`), undefined, "remove_keyboard clears ask flag");
  // ویرایش / حذف / پاسخ دکمه / نوشتن
  calls.length = 0;
  await gapTg(env, "editMessageText", { chat_id: g, message_id: 55, text: "<b>new</b>", reply_markup: { inline_keyboard: [[{ text: "x", callback_data: "y" }]] } });
  eq([last().method, last().form.chat_id, last().form.message_id, last().form.data, JSON.parse(last().form.inline_keyboard)], ["editMessage", "123456", "55", "new", [[{ text: "x", cb_data: "y" }]]], "editMessageText");
  await gapTg(env, "deleteMessage", { chat_id: g, message_id: 55 });
  eq([last().method, last().form.message_id], ["deleteMessage", "55"], "deleteMessage");
  await gapTg({ ...env, GAP_CQ_CHAT: g }, "answerCallbackQuery", { callback_query_id: "CB1", text: "انجام شد", show_alert: true });
  eq([last().method, last().form.chat_id, last().form.callback_id, last().form.text, last().form.show_alert], ["answerCallback", "123456", "CB1", "انجام شد", "true"], "answerCallback uses GAP_CQ_CHAT");
  const n0 = calls.length;
  await gapTg({ ...env, GAP_CQ_CHAT: g }, "answerCallbackQuery", { callback_query_id: "CB2" });
  eq(calls.length, n0, "answerCallbackQuery without text: no request");
  await gapTg(env, "sendChatAction", { chat_id: g, action: "typing" });
  eq([last().method, last().form.type], ["sendAction", "typing"], "sendChatAction -> sendAction");
  eq([await gapTg(env, "getMe", {}), await gapTg(env, "setMyCommands", { commands: [] }), await gapTg(env, "editMessageReplyMarkup", {})], [{ username: "pptbot" }, true, true], "getMe / no-op methods");
  eq((await gapTg(env, "getFile", { file_id: '{"url":"https://files.gap.im/x"}' })).file_path, "https://files.gap.im/x", "getFile from data.url");
  let ferr = ""; try { await gapTg(env, "getFile", { file_id: '{"id":"1"}' }); } catch (e) { ferr = String(e); }
  eq(/آدرس دانلود/.test(ferr), true, "getFile without url -> clear error");
  let uerr = ""; try { await gapTg(env, "pinChatMessage", {}); } catch (e) { uerr = String(e); }
  eq(/not supported/.test(uerr), true, "unsupported method throws");

  // ---------- فایل ----------
  calls.length = 0;
  await sendDocument(env, g, new Uint8Array([1, 2, 3]), "a.pptx", "<b>ارائه</b> آماده", { reply_markup: { inline_keyboard: [[{ text: "PDF", callback_data: "pdf" }]] } });
  eq([calls.map((x) => x.method), calls[0].multipart, calls[0].form.chat_id, calls[0].form.file, calls[0].form.desc, calls[1].form.type, calls[1].form.data, JSON.parse(calls[1].form.inline_keyboard)],
    [["upload", "sendMessage"], true, "123456", "<file:a.pptx>", "ارائه آماده", "file", '{"id":"up1","name":"a.pdf"}', [[{ text: "PDF", cb_data: "pdf" }]]], "sendDocument: upload then sendMessage(type=file)");
  calls.length = 0; rejectImageKind = true;
  await sendPhoto(env, g, new Uint8Array([1]), "p.png", "cap");
  rejectImageKind = false;
  eq([calls.map((x) => x.method + ":" + (x.form.type ?? "")), calls[0].form.image], [["upload:", "sendMessage:image", "upload:", "sendMessage:file"], "<file:p.png>"], "sendPhoto: image rejected -> retried as file");
  calls.length = 0;
  await sendPhoto(env, g, new Uint8Array([1]), "p.webp", "cap");
  eq(calls[1].form.type, "file", "webp sent as file");
  failUpload = true;
  let upErr: unknown; try { await gapSendFile(env, g, new Uint8Array([1]), "a.pdf", "", "file"); } catch (e) { upErr = e; }
  failUpload = false;
  eq([upErr instanceof GapError, (upErr as GapError)?.status], [true, 500], "upload failure surfaces GapError");

  // ---------- وبهوک ----------
  const mk = (body: BodyInit, ct: string) => new Request("https://x.ir/gap/sec", { method: "POST", headers: { "content-type": ct }, body });
  eq(await readGapBody(mk('{"chat_id":1,"type":"text","data":"a"}', "application/json")), { chat_id: 1, type: "text", data: "a" }, "readGapBody json");
  eq(await readGapBody(mk("chat_id=1&type=text&data=%D8%B3%D9%84%D8%A7%D9%85", "application/x-www-form-urlencoded")), { chat_id: "1", type: "text", data: "سلام" }, "readGapBody urlencoded");
  const fd = new FormData(); fd.append("chat_id", "1"); fd.append("type", "join");
  eq(await readGapBody(new Request("https://x.ir/gap/sec", { method: "POST", body: fd })), { chat_id: "1", type: "join" }, "readGapBody multipart");
  eq(await readGapBody(mk("", "application/json")), null, "readGapBody empty");
  eq(gapWebhookUrl(env), "https://pptsaz.ir/gap/sec", "webhook url");
  eq([setupGap(env).ok, setupGap({ ...env, GAP_BOT_TOKEN: "" }).ok, setupGap({ ...env, TELEGRAM_WEBHOOK_SECRET: "" }).ok], [true, false, false], "setupGap validation");
  console.log(process.exitCode ? "\nSOME TESTS FAILED" : "\nALL OK");
})();
