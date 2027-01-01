/**
 * Post-process Gamma PPTX exports.
 * - Replace Arial/Calibri references with Vazirmatn and optionally embed Vazirmatn Regular.
 * - Remove the Gamma-branded picture from slide layouts when it is explicitly linked
 *   to Gamma's "made-with-gamma" attribution URL.
 *
 * If processing fails, the original PPTX is returned unchanged.
 */
import JSZip from "jszip";

const FONT = "Vazirmatn";
const REL_ID = "rIdVazirRegular";
const FONT_PARTS = /^ppt\/(slides|slideLayouts|slideMasters|notesSlides|notesMasters|theme)\/[^/]+\.xml$/;
const PRESENTATION_PARTS = /^ppt\/(slides|slideLayouts|slideMasters|notesSlides|notesMasters)\/[^/]+\.xml$/;
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";

function relsPath(partName: string): string {
  const slash = partName.lastIndexOf("/");
  return `${partName.slice(0, slash)}/_rels/${partName.slice(slash + 1)}.rels`;
}

function attr(tag: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return tag.match(new RegExp(`\\b${escaped}="([^"]*)"`))?.[1];
}

/** Remove only picture objects whose click-through relationship is Gamma's own attribution URL. */
async function removeGammaAttribution(zip: JSZip): Promise<void> {
  for (const partName of Object.keys(zip.files).filter((n) => PRESENTATION_PARTS.test(n))) {
    const relName = relsPath(partName);
    const relFile = zip.file(relName);
    const partFile = zip.file(partName);
    if (!relFile || !partFile) continue;

    let xml = await partFile.async("string");
    let rels = await relFile.async("string");
    const relationships = [...rels.matchAll(/<Relationship\b[^>]*\/?\s*>/g)].map((m) => m[0]);
    const gammaLinkIds = new Set<string>();
    for (const rel of relationships) {
      const target = attr(rel, "Target") ?? "";
      const type = attr(rel, "Type") ?? "";
      const id = attr(rel, "Id");
      if (id && type.endsWith("/hyperlink") && /gamma\.app\/?\?utm_source=made-with-gamma/i.test(target)) {
        gammaLinkIds.add(id);
      }
    }
    if (!gammaLinkIds.size) continue;

    const removedLinkIds = new Set<string>();
    const removedImageIds = new Set<string>();
    xml = xml.replace(/<p:pic\b[\s\S]*?<\/p:pic>/g, (pic) => {
      const clickIds = [...pic.matchAll(/<a:hlinkClick\b[^>]*\br:id="([^"]+)"/g)].map((m) => m[1]);
      if (!clickIds.some((id) => gammaLinkIds.has(id))) return pic;
      for (const id of clickIds) if (gammaLinkIds.has(id)) removedLinkIds.add(id);
      for (const m of pic.matchAll(/<a:blip\b[^>]*\br:embed="([^"]+)"/g)) removedImageIds.add(m[1]);
      return "";
    });

    if (!removedLinkIds.size) continue;
    const removedIds = new Set([...removedLinkIds, ...removedImageIds]);
    rels = rels.replace(/<Relationship\b[^>]*\/?\s*>/g, (rel) => {
      const id = attr(rel, "Id");
      return id && removedIds.has(id) ? "" : rel;
    });
    zip.file(partName, xml, { createFolders: false });
    zip.file(relName, rels, { createFolders: false });
  }
}

export async function fixGammaFonts(pptx: Uint8Array, regular?: Uint8Array): Promise<Uint8Array> {
  try {
    const zip = await JSZip.loadAsync(pptx);

    // Remove Gamma's attribution picture only when its hyperlink explicitly identifies it.
    await removeGammaAttribution(zip);

    for (const name of Object.keys(zip.files).filter((n) => FONT_PARTS.test(n))) {
      const xml = await zip.file(name)!.async("string");
      const out = xml
        .replace(/<a:(latin|ea|cs)\b[^>]*?typeface="(?:Arial|Calibri|Calibri Light)"[^>]*?\/>/g, `<a:$1 typeface="${FONT}"/>`)
        .replace(/<a:cs typeface=""\s*\/>/g, `<a:cs typeface="${FONT}"/>`);
      if (out !== xml) zip.file(name, out, { createFolders: false });
    }
    if (regular) await embedRegular(zip, regular);
    return await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  } catch (e) {
    console.error("gamma pptx post-process", e instanceof Error ? e.message : e);
    return pptx;
  }
}

/** Embed Vazirmatn Regular when Gamma has already created the embedded-font entry. */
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
