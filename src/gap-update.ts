/**
 * تبدیل آپدیت گپ به آپدیت هم‌شکل تلگرام (بدون وابستگی به bot.ts تا جداگانه قابل آزمون باشد).
 *
 * گپ هر رویداد را با یک POST به آدرس callback ربات می‌فرستد: { chat_id, type, from, data }
 * (type: join | leave | text | image | audio | video | voice | file | contact | location | submitForm | triggerButton | paycallback | invoicecallback).
 * فقط رویدادهایی که ربات به آن‌ها پاسخ می‌دهد (شروع، متن، فایل، مخاطب، دکمه) تبدیل می‌شوند؛ بقیه null می‌شوند.
 */
import type { Env } from "./env";
import { parseMaybeJson, toGapId, validGapRawId } from "./gap-format";
import { mimeOfName } from "./rubika-format";

const DEFAULT_NAME: Record<string, string> = { image: "photo.jpg", audio: "audio.mp3", voice: "voice.ogg", video: "video.mp4", file: "file" };
const FILE_TYPES = new Set(["image", "audio", "video", "voice", "file"]);

const rawId = (v: unknown): number => (typeof v === "number" ? v : /^\d+$/.test(String(v ?? "").trim()) ? Number(String(v).trim()) : NaN);

/** آپدیت گپ ← آپدیت هم‌شکل تلگرام؛ آپدیت‌های بی‌ربط (لغو عضویت، پرداخت، فرم و …) null می‌شوند */
export async function normalizeGapUpdate(env: Env, body: any): Promise<any | null> {
  const raw = rawId(body?.chat_id);
  if (!validGapRawId(raw)) return null;
  const type = String(body?.type ?? "");
  const n = toGapId(raw);

  const f = parseMaybeJson(body?.from);
  const name = f && typeof f === "object" ? String(f.name ?? "").slice(0, 64) : "";
  const username = f && typeof f === "object" && f.username ? String(f.username).slice(0, 64) : "";
  const from = { id: n, is_bot: false, first_name: name, ...(username ? { username } : {}) };
  const chat = { id: n, type: "private" };
  const now = Math.floor(Date.now() / 1000);
  // پیام‌های عادی در گپ شناسه ندارند؛ شناسه‌ی پیام فقط برای ویرایش/حذف پیام‌های خود ربات مهم است
  const msg: any = { message_id: now % 2_000_000_000, date: now, chat, from };

  switch (type) {
    case "join": // عضویت = شروع ربات
      msg.text = "/start";
      return { update_id: 0, message: msg };

    case "text": {
      const text = String(body?.data ?? "");
      if (!text.trim()) return null;
      msg.text = text;
      return { update_id: 0, message: msg };
    }

    case "contact": {
      // گپ شناسه‌ی صاحب شماره را نمی‌دهد، پس به‌جای شرط contact.user_id: فقط وقتی پذیرفته می‌شود که همین الان دکمه‌ی «$contact»
      // برای این کاربر فرستاده شده باشد (gp:ask، یک ساعت)؛ مخاطبِ دستی/فوروارد بدون user_id رد می‌شود (bot-profile.ts ← handleSharedContact)
      const d = parseMaybeJson(body?.data);
      const phone = d && typeof d === "object" ? String(d.phone ?? "") : "";
      if (!phone) return null;
      const asked = !!(await env.KV.get(`gp:ask:${n}`).catch(() => null));
      msg.contact = { phone_number: phone, first_name: String(d.name ?? ""), ...(asked ? { user_id: n } : {}) };
      return { update_id: 0, message: msg };
    }

    case "location": {
      const d = parseMaybeJson(body?.data);
      const lat = Number(d?.lat), lon = Number(d?.long);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      msg.location = { latitude: lat, longitude: lon };
      return { update_id: 0, message: msg };
    }

    case "triggerButton": { // زدن دکمه‌ی شیشه‌ای دارای cb_data
      const d = parseMaybeJson(body?.data);
      if (!d || typeof d !== "object" || d.callback_id === undefined || d.callback_id === null) return null;
      return {
        update_id: 0,
        callback_query: {
          id: String(d.callback_id),
          from,
          message: { message_id: Number(d.message_id) || 0, chat },
          data: String(d.data ?? ""),
        },
      };
    }

    default: {
      if (!FILE_TYPES.has(type)) return null; // leave، submitForm، paycallback، invoicecallback و …
      // ساختار data فایل در مستندات گپ نیامده؛ کل data به‌عنوان file_id نگه داشته می‌شود و gap-api.ts (getFile) آدرس دانلود را از آن می‌خواند
      const fileId = typeof body?.data === "string" ? body.data : JSON.stringify(body?.data ?? "");
      if (!fileId || fileId === '""') return null;
      const d = parseMaybeJson(body?.data);
      const obj = d && typeof d === "object" ? d : {};
      let fname = String(obj.name ?? obj.file_name ?? obj.filename ?? "").trim();
      if (!fname) fname = DEFAULT_NAME[type];
      else if (!/\.[A-Za-z0-9]{1,5}$/.test(fname) && DEFAULT_NAME[type].includes(".")) fname += DEFAULT_NAME[type].slice(DEFAULT_NAME[type].lastIndexOf("."));
      const size = Number(obj.size ?? obj.file_size) || undefined;
      const mime = String(obj.mime ?? obj.mime_type ?? "") || mimeOfName(fname);
      if (type === "voice") msg.voice = { file_id: fileId, mime_type: mime || "audio/ogg", file_size: size };
      else if (type === "audio") msg.audio = { file_id: fileId, file_name: fname, mime_type: mime || "audio/mpeg", file_size: size };
      else if (type === "image") msg.photo = [{ file_id: fileId, file_size: size }];
      else msg.document = { file_id: fileId, file_name: fname, mime_type: mime, file_size: size }; // سند و ویدیو
      return { update_id: 0, message: msg };
    }
  }
}
