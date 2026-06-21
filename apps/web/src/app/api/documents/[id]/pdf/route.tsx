import { renderToBuffer } from "@react-pdf/renderer";
import { store } from "@/server/store";
import { ResumeDocument } from "@/server/pdf/resume-document";
import { CoverLetterDocument } from "@/server/pdf/cover-letter-document";

// react-pdf needs the Node runtime (not edge).
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await store.getDocument(id);
  if (!doc) return new Response("Document not found", { status: 404 });

  const [profile, job] = await Promise.all([store.getProfile(), store.getJob(doc.jobId)]);
  const suffix = job ? ` - ${job.company}` : "";

  let buffer: Buffer;
  let filename: string;

  if (doc.kind === "cv" && doc.resume) {
    buffer = await renderToBuffer(<ResumeDocument contact={profile.contact} resume={doc.resume} templateId={doc.templateId} />);
    filename = `${profile.contact.fullName} - CV${suffix}.pdf`;
  } else if (doc.kind === "cover_letter" && doc.coverLetterBody) {
    buffer = await renderToBuffer(
      <CoverLetterDocument contact={profile.contact} body={doc.coverLetterBody} company={job?.company} />,
    );
    filename = `${profile.contact.fullName} - Cover Letter${suffix}.pdf`;
  } else {
    return new Response("Document has no renderable content", { status: 422 });
  }

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
