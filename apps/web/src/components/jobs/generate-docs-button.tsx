"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AtsScore, Claim } from "@job-hunter/shared";
import { generateDocumentsAction } from "@/server/actions";
import { Button } from "@/components/ui/button";

export function GenerateDocsButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function run() {
    setPending(true);
    try {
      const res = (await generateDocumentsAction(jobId)) as { atsScore: AtsScore; claims: Claim[] };
      const stretches = res.claims.filter((c) => c.isStretch).length;
      toast.success(`Documents ready — ATS ${res.atsScore.overall}/100`, {
        description: stretches ? `${stretches} claim(s) stretched within policy — review before applying.` : "No stretched claims.",
      });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button onClick={run} disabled={pending} className="gap-2">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
      {pending ? "Tailoring…" : "Generate tailored CV & letter"}
    </Button>
  );
}
