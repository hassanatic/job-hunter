import { store } from "@/server/store";
import { resumeToLatex } from "@/server/pdf/latex";

export const runtime = "nodejs";

/** Download the CV as editable LaTeX source (.tex). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await store.getDocument(id);
  if (!doc || doc.kind !== "cv" || !doc.resume) {
    return new Response("No LaTeX available for this document", { status: 404 });
  }
  const [profile, job] = await Promise.all([store.getProfile(), store.getJob(doc.jobId)]);
  const tex = resumeToLatex(profile.contact, doc.resume, doc.templateId);
  const filename = `${profile.contact.fullName} - CV${job ? ` - ${job.company}` : ""}.tex`;

  return new Response(tex, {
    headers: {
      "Content-Type": "application/x-tex; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
