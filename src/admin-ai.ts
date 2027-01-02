/** صفحه‌ها و ورودی‌های بخش «هوش مصنوعی» پنل مدیریت (دکمه‌های ad:ai…) */
import type { Env } from "./env";
import { esc, sendMessage, tg } from "./telegram";
import { toFa } from "./util";
import { AI_GROUPS, AI_KEYS, AI_VARS, describeAiValue, isAiKey, loadAiOverrides, saveAiOverride, validateAiValue, type AiGroup, type AiKey, type AiOverrides } from "./ai-config";

type Btn = { text: string; callback_data?: string };
export type AiScreen = { text: string; kb: Btn[][] };

const cb = (text: string, data: string): Btn => ({ text, callback_data: data });
const home: Btn = cb("🏠 پنل", "ad:h");
const isGroup = (g: unknown): g is AiGroup => typeof g === "string" && Object.prototype.hasOwnProperty.call(AI_GROUPS, g);
const keysOf = (g: AiGroup) => AI_KEYS.filter((k) => AI_VARS[k].group === g);
/** 🟢 از پنل · ⚪️ از داشبورد · ▫️ تنظیم نشده */
const dot = (env: Env, o: AiOverrides, k: AiKey) => (k in o ? "🟢" : env.AI_DASHBOARD?.[k] ? "⚪️" : "▫️");

export async function aiHomeScreen(env: Env): Promise<AiScreen> {
  const o = await loadAiOverrides(env, true);
  const groups = Object.keys(AI_GROUPS) as AiGroup[];
  const kb: Btn[][] = [];
  for (let i = 0; i < groups.length; i += 2) {
    kb.push(groups.slice(i, i + 2).map((g) => {
      const n = keysOf(g).filter((k) => k in o).length;
      return cb(`${AI_GROUPS[g]}${n ? ` 🟢${toFa(String(n))}` : ""}`, `ad:aig:${g}`);
    }));
  }
  kb.push([home]);
  return {
    text: "🤖 <b>تنظیمات هوش مصنوعی</b>\n\n" +
      "مقداری که اینجا ذخیره شود به‌جای متغیر هم‌نامِ داشبورد کلودفلر استفاده می‌شود. تغییر حداکثر تا چند ثانیه اعمال می‌شود.\n\n" +
      `مقدارهای ثبت‌شده از پنل: <b>${toFa(String(Object.keys(o).length))}</b>`,
    kb,
  };
}

export async function aiGroupScreen(env: Env, g: string | undefined): Promise<AiScreen> {
  if (!isGroup(g)) return aiHomeScreen(env);
  const o = await loadAiOverrides(env, true);
  return {
    text: `${AI_GROUPS[g]}\n\n🟢 از پنل · ⚪️ از داشبورد · ▫️ تنظیم نشده\nیک مورد را برای دیدن و تغییر انتخاب کن.`,
    kb: [...keysOf(g).map((k) => [cb(`${dot(env, o, k)} ${AI_VARS[k].label}`, `ad:aiv:${k}`)]), [cb("🔙 هوش مصنوعی", "ad:ai"), home]],
  };
}

export async function aiVarScreen(env: Env, key: string | undefined, note = ""): Promise<AiScreen> {
  if (!isAiKey(key)) return aiHomeScreen(env);
  const o = await loadAiOverrides(env, true);
  const def = AI_VARS[key];
  const source = key in o ? "🟢 پنل مدیریت" : env.AI_DASHBOARD?.[key] ? "⚪️ داشبورد کلودفلر" : "▫️ تنظیم نشده (پیش‌فرض برنامه)";
  const current = key in o ? o[key] : env.AI_DASHBOARD?.[key];
  const off = key in o && o[key] === "";
  return {
    text: (note ? `${note}\n\n` : "") +
      `<b>${esc(def.label)}</b>\n<code>${key}</code>\n\n` +
      `منبع: ${off ? "🚫 غیرفعال‌شده از پنل" : source}\n` +
      (off ? "" : `مقدار فعلی:\n<code>${esc(describeAiValue(key, current))}</code>\n`) +
      `\n<i>${esc(def.hint)}</i>`,
    kb: [
      [cb("✏️ تغییر", `ad:aie:${key}`), cb("🚫 غیرفعال", `ad:aix:${key}`)],
      ...(key in o ? [[cb("↩️ بازگشت به داشبورد", `ad:air:${key}`)]] : []),
      [cb("🔙 فهرست", `ad:aig:${def.group}`), home],
    ],
  };
}

export function aiPromptText(key: AiKey): string {
  const def = AI_VARS[key];
  const secret = def.kind === "secret" || def.kind === "custom";
  return `✏️ <b>${esc(def.label)}</b>\n<code>${key}</code>\n\n${esc(def.hint)}\n\nمقدار تازه را بفرست (به‌جای مقدار قبلی می‌نشیند).` +
    (secret ? "\n🔐 پیام حاوی کلید بعد از دریافت پاک می‌شود." : "");
}

/** متن یا محتوای فایلی که مدیر برای یک متغیر فرستاده. false = نامعتبر بود و باید دوباره بفرستد */
export async function submitAiValue(env: Env, chatId: number, key: AiKey, text: string, messageId: number | undefined, log: (t: string) => Promise<void>): Promise<boolean> {
  const def = AI_VARS[key];
  const secret = def.kind === "secret" || def.kind === "custom";
  const res = validateAiValue(key, text);
  // پیام حاوی کلید (حتی اگر نامعتبر باشد) از تاریخچه‌ی گفتگو پاک می‌شود
  let warn = "";
  if (secret && messageId) {
    const deleted = await tg(env, "deleteMessage", { chat_id: chatId, message_id: messageId }).then(() => true, () => false);
    if (!deleted) warn = "\n⚠️ پیام حاوی کلید پاک نشد؛ خودت حذفش کن.";
  }
  if (!res.ok) {
    await sendMessage(env, chatId, `❌ ${esc(res.error)}\nدوباره بفرست یا /cancel.${warn}`);
    return false;
  }
  await saveAiOverride(env, key, res.value);
  await log(`تنظیم هوش مصنوعی: ${key} تغییر کرد`);
  const s = await aiVarScreen(env, key, `✅ ذخیره شد.${warn}`);
  await sendMessage(env, chatId, s.text, { reply_markup: { inline_keyboard: s.kb } });
  return true;
}
