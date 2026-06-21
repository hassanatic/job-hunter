"use client";

import * as React from "react";
import { Loader2, Radar } from "lucide-react";
import { toast } from "sonner";
import { discoverJobsAction } from "@/server/actions";
import { Button } from "@/components/ui/button";

export function DiscoverJobsButton() {
  const [pending, setPending] = React.useState(false);

  async function run() {
    setPending(true);
    try {
      await discoverJobsAction();
      toast.success("LinkedIn discovery queued", {
        description: "Your worker will search jobs against your preferences and import matches.",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't queue discovery");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button variant="outline" onClick={run} disabled={pending} className="gap-1.5">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Radar className="size-4" />}
      Find jobs on LinkedIn
    </Button>
  );
}
