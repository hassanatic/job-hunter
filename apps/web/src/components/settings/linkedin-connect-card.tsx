"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Linkedin, Loader2, ShieldCheck, Trash2, Copy, Check, Terminal } from "lucide-react";
import { toast } from "sonner";
import { disconnectLinkedInAction } from "@/server/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { timeAgo } from "@/lib/utils";

const LOGIN_CMD = "pnpm --filter @job-hunter/worker login:linkedin";

export function LinkedInConnectCard({
  connected,
  lastUsedAt,
  host,
}: {
  connected: boolean;
  lastUsedAt?: string;
  host?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  async function disconnect() {
    setPending(true);
    try {
      await disconnectLinkedInAction();
      toast.success("LinkedIn disconnected", {
        description: "Cleared here. To wipe the saved session on your machine, run `logout:linkedin` on the worker.",
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function copyCmd() {
    await navigator.clipboard.writeText(LOGIN_CMD);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Linkedin className="size-4 text-[#0A66C2]" /> LinkedIn
          {connected && <Badge variant="success" className="ml-1">Connected</Badge>}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Powers automated job discovery, outreach, and Easy Apply. Your session lives in a private browser profile on
          your own machine — never copied, never stored in our database.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {connected ? (
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3">
            <span className="flex items-center gap-2 text-sm">
              <ShieldCheck className="size-4 text-success" /> Signed in on your worker
              {host ? <span className="text-muted-foreground">· {host}</span> : null} · {timeAgo(lastUsedAt)}
            </span>
            <Button variant="ghost" size="sm" className="gap-1 text-destructive" onClick={disconnect} disabled={pending}>
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />} Disconnect
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg bg-accent/50 p-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5 font-medium text-accent-foreground">
                <Terminal className="size-3.5" /> One-time login on your machine
              </div>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>Make sure the worker isn&apos;t running, then run the command below.</li>
                <li>A browser window opens — log into LinkedIn there (2FA is fine; you drive it).</li>
                <li>It saves the session to a persistent profile and flips this card to “Connected.”</li>
              </ol>
              <div className="mt-2 flex items-center gap-2 rounded-md bg-background/80 p-2 font-mono text-[11px]">
                <code className="flex-1 truncate">{LOGIN_CMD}</code>
                <button type="button" onClick={copyCmd} className="shrink-0 text-muted-foreground hover:text-foreground">
                  {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Heads up: automating LinkedIn breaks their terms and risks your account — actions run at human speed with
              daily caps to reduce that.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
