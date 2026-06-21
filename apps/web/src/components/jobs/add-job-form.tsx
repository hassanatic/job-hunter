"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { addJobAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export function AddJobForm() {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [sourceUrl, setSourceUrl] = React.useState("");
  const [description, setDescription] = React.useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceUrl && description.trim().length < 30) {
      toast.error("Paste the job description (or a URL).");
      return;
    }
    setPending(true);
    try {
      const { jobId, fitScore } = await addJobAction({ sourceUrl: sourceUrl || undefined, descriptionRaw: description || undefined });
      toast.success(`Job parsed — ${fitScore}% fit`);
      router.push(`/jobs/${jobId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add job");
      setPending(false);
    }
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="url">Job URL (optional)</Label>
            <Input id="url" placeholder="https://company.com/careers/123" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="desc">Paste the job description</Label>
            <Textarea
              id="desc"
              rows={12}
              placeholder="Paste the full job description here. The AI extracts the required skills, years of experience, seniority, and the exact ATS keywords to match…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              The more complete the description, the better the tailoring and ATS match.
            </p>
          </div>
          <Button type="submit" disabled={pending} className="gap-2">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {pending ? "Analyzing…" : "Analyze & add job"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
