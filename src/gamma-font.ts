/**
 * اصلاح فونت خروجی PPTX گاما: گاما متن‌ها را با Arial می‌نویسد (حتی وقتی تم وزیر است) و فقط وزیر Bold را جاسازی می‌کند.
 * اینجا همه‌ی ارجاع‌های Arial/Calibri به Vazirmatn عوض می‌شود و وزیر Regular هم جاسازی می‌شود.
 * هر خطایی = همان فایل اصلی تحویل می‌شود.
 */
import JSZip from "jszip";

const FONT = "Vazirmatn";
const REL_ID = "rIdVazirRegular";
const PARTS = /^ppt\/(slides|slideLayouts|slideMasters|notesSlides|notesMasters|theme)\/[^/]+\.xml$/;

export async function fixGammaFonts(pptx: Uint8Array, regular?: Uint8Array): Promise<Uint8Array> {
  try {
    const zip = await JSZip.loadAsync(pptx);
    for (const name of Object.keys(zip.files).filter((n) => PARTS.test(n))) {
      const xml = await zip.file(name)!.async("string");
      const out = xml
        .replace(/<a:(latin|ea|cs)\b[^>]*?typeface="(?:Arial|Calibri|Calibri Light)"[^>]*?\/>/g, `<a:$1 typeface="${FONT}"/>`)
        .replace(/<a:cs typeface=""\s*\/>/g, `<a:cs typeface="${FONT}"/>`);
      if (out !== xml) zip.file(name, out, { createFolders: false });
    }
    if (regular) await embedRegular(zip, regular);
    return await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  } catch (e) {
    console.error("gamma font fix", e instanceof Error ? e.message : e);
    return pptx;
  }
}

/** فقط وقتی گاما خودش وزیر را جاسازی کرده (ساختار فهرست فونت آماده است) و Regular ندارد */
async function embedRegular(zip: JSZip, font: Uint8Array) {
  const pres = await zip.file("ppt/presentation.xml")?.async("string");
  const rels = await zip.file("ppt/_rels/presentation.xml.rels")?.async("string");
  if (!pres || !rels) return;
  const entry = pres.match(new RegExp(`<p:embeddedFont><p:font typeface="${FONT}"[^>]*/>(?:(?!</p:embeddedFont>).)*</p:embeddedFont>`, "s"))?.[0];
  if (!entry || entry.includes("<p:regular")) return;
  const next = entry.replace(/(<p:font [^>]*\/>)/, `$1<p:regular r:id="${REL_ID}"/>`);
  zip.file("ppt/presentation.xml", pres.replace(entry, next), { createFolders: false });
  zip.file("ppt/_rels/presentation.xml.rels", rels.replace("</Relationships>", `<Relationship Id="${REL_ID}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/vazirRegular.fntdata"/></Relationships>`), { createFolders: false });
  zip.file("ppt/fonts/vazirRegular.fntdata", font, { createFolders: false });
}
