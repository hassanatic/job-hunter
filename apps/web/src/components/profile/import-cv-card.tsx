"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload, FileUp } from "lucide-react";
import { toast } from "sonner";
import { importProfileFromCvAction } from "@/server/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ImportCvCard() {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      toast.error("Choose a CV file first (PDF or .txt).");
      return;
    }
    setPending(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await importProfileFromCvAction(fd);
      toast.success(`Imported ${res.fullName}`, {
        description: `${res.experiences} roles · ${res.skills} skills extracted.`,
      });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileUp className="size-4 text-primary" /> Import from your CV
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Upload your existing CV (PDF) and the AI extracts your roles, projects, and skills into your profile — no
          manual typing.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
            <Upload className="size-4" />
            <span>{fileName ?? "Choose PDF or .txt"}</span>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            />
          </label>
          <Button type="submit" disabled={pending} className="gap-2">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
            {pending ? "Extracting…" : "Extract & save"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
