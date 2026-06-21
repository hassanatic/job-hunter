"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { CV_TEMPLATES } from "@/server/pdf/templates";
import { setCvTemplateAction } from "@/server/actions";
import { cn } from "@/lib/utils";

export function TemplatePicker({ documentId, current }: { documentId: string; current: string }) {
  const router = useRouter();
  const [selected, setSelected] = React.useState(current);
  const [pending, setPending] = React.useState(false);

  async function pick(id: string) {
    if (id === selected || pending) return;
    const prev = selected;
    setSelected(id); // optimistic
    setPending(true);
    try {
      await setCvTemplateAction(documentId, id);
      toast.success(`Template: ${CV_TEMPLATES.find((t) => t.id === id)?.name}`, { description: "PDF & LaTeX now render in this style." });
      router.refresh();
    } catch (err) {
      setSelected(prev);
      toast.error(err instanceof Error ? err.message : "Couldn't switch template");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="mb-2 text-xs font-medium text-muted-foreground">Template</div>
      <div className="grid gap-2 sm:grid-cols-3">
        {CV_TEMPLATES.map((t) => {
          const active = t.id === selected;
          return (
            <button
              key={t.id}
              type="button"
              disabled={pending}
              onClick={() => pick(t.id)}
              className={cn(
                "cursor-pointer rounded-lg border p-3 text-left transition-colors",
                active ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-accent",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{t.name}</span>
                {active && <Check className="size-3.5 text-primary" />}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{t.description}</div>
              <div className="mt-1 text-[0.7rem] text-muted-foreground/80">{t.bestFor}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
