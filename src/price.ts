/** نمایش قیمت پلن. ورودی همان واحد داخلی است (هزار تومان)؛ از ۱۰۰۰ به بالا «میلیون» نشان داده می‌شود: 2490 ⇒ «۲٫۴۹ میلیون». فقط برای نمایش. */
export function priceParts(k: number): { num: string; unit: string } {
  const million = k >= 1000;
  const num = String(million ? k / 1000 : k).replace(".", "٫").replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return { num, unit: million ? "میلیون" : "هزار" };
}
export const priceFa = (k: number): string => { const p = priceParts(k); return `${p.num} ${p.unit}`; };
