import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { extractProfileFromText } from "@/lib/ai/engine";
import { store } from "@/server/store";

/**
 * Import a master profile from an uploaded CV: extract the text (PDF via unpdf,
 * or plain text), let the AI engine structure it into the career graph, and save
 * it. Lets a user start from their existing CV instead of typing everything.
 */
export async function importProfileFromCv(data: Uint8Array, filename: string) {
  let text = "";
  if (filename.toLowerCase().endsWith(".pdf")) {
    const pdf = await getDocumentProxy(data);
    const result = await extractText(pdf, { mergePages: true });
    text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
  } else {
    text = new TextDecoder().decode(data);
  }

  if (text.trim().length < 30) {
    throw new Error("Couldn't read enough text from that file. Try a text-based PDF (not a scan).");
  }

  const profile = await extractProfileFromText(text);
  await store.setProfile(profile);
  return profile;
}
