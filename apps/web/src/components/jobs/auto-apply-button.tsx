"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { autoApplyAction } from "@/server/actions";
import { Button } from "@/components/ui/button";

export function AutoApplyButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function run() {
    setPending(true);
    try {
      const res = await autoApplyAction(jobId);
      toast.success("Queued for Easy Apply", {
        description: `Tailored CV ready (ATS ${res.atsScore}/100). Your worker will submit at human speed.`,
      });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't queue auto-apply");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button onClick={run} disabled={pending} variant="outline" className="gap-2">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
      {pending ? "Preparing…" : "Auto-apply (LinkedIn)"}
    </Button>
  );
}
