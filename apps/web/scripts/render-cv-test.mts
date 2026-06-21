/**
 * Standalone CV render check (no Next runtime). Pulls a stored CV document from
 * Postgres, renders both the react-pdf PDF and the LaTeX source, and writes them
 * to /tmp so we can eyeball overlap + verify the LaTeX escaping fix.
 *
 *   pnpm --filter @job-hunter/web exec tsx scripts/render-cv-test.mts <documentId>
 */
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import React from "react";
import postgres from "postgres";
import { renderToBuffer } from "@react-pdf/renderer";
// JSX in the imported components compiles to React.createElement; Next injects
// React automatically, but a standalone tsx run needs it in global scope.
(globalThis as unknown as { React: typeof React }).React = React;
import { ResumeDocument } from "../src/server/pdf/resume-document.js";
import { resumeToLatex } from "../src/server/pdf/latex.js";

const docId = process.argv[2];
if (!docId) throw new Error("pass a document id");

// Minimal .env.local loader (config.ts is server-only, can't import here).
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split("\n")
    .map((l) => l.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/))
    .filter(Boolean)
    .map((m) => [m![1], m![2].replace(/^["']|["']$/g, "")]),
);

const sql = postgres(env.DATABASE_URL!, { prepare: false, max: 2 });
const [doc] = await sql`select content, user_id from documents where id = ${docId} limit 1`;
if (!doc) throw new Error("document not found");
const content = doc.content as Record<string, unknown>;
const resume = (content.resume ?? content) as Parameters<typeof resumeToLatex>[1];

// Contact from the user's stored profile (fallback to a stub if absent).
let contact = { fullName: "Candidate", headline: resume.headline } as Parameters<typeof resumeToLatex>[0];
try {
  const [p] = await sql`select data from profiles where user_id = ${doc.user_id} limit 1`;
  if (p?.data?.contact) contact = p.data.contact;
} catch {
  /* no profiles table / shape — keep stub; bugs under test are skills + section overlap */
}

const pdf = await renderToBuffer(
  React.createElement(ResumeDocument, { contact, resume, templateId: (content.templateId as string) ?? undefined }),
);
await writeFile("/tmp/cv-test.pdf", pdf);
const tex = resumeToLatex(contact, resume, (content.templateId as string) ?? undefined);
await writeFile("/tmp/cv-test.tex", tex);

const skillsLine = tex.split("\n").find((l) => l.includes("textbullet") && !l.includes("cvsection")) ?? "(no skills line)";
console.log(`✓ wrote /tmp/cv-test.pdf (${Math.round(pdf.length / 1024)}KB) + /tmp/cv-test.tex`);
console.log(`skills line: ${skillsLine.slice(0, 160)}`);
console.log(`has broken \\textbackslash{}textbullet? ${tex.includes("textbackslash") && tex.includes("textbullet") ? "YES (bug)" : "no (fixed)"}`);
await sql.end();
