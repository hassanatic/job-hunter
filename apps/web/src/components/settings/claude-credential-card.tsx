"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Key, Loader2, ShieldCheck, Trash2, Plug, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { saveClaudeCredentialAction, clearClaudeCredentialAction, testClaudeConnectionAction } from "@/server/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Provider = "api" | "subscription";

export function ClaudeCredentialCard({ provider: current }: { provider: Provider | null }) {
  const router = useRouter();
  const [provider, setProvider] = React.useState<Provider>(current ?? "api");
  const [secret, setSecret] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [result, setResult] = React.useState<{ ok: boolean; message: string } | null>(null);

  async function test() {
    setTesting(true);
    setResult(null);
    try {
      const r = await testClaudeConnectionAction();
      setResult(r);
      if (r.ok) toast.success("Connection works"); else toast.error("Connection failed");
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : "Test failed" });
    } finally {
      setTesting(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      await saveClaudeCredentialAction(provider, secret);
      setSecret("");
      toast.success("Claude credential saved", { description: "Encrypted and used only for your account." });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setPending(true);
    try {
      await clearClaudeCredentialAction();
      toast.success("Credential removed");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="size-4 text-primary" /> Your Claude credential
          {current && <Badge variant="success" className="ml-1">Connected</Badge>}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Each user brings their own Claude. Your key/token is encrypted at rest and used only for your generations —
          it never touches anyone else&apos;s account or data.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {current && (
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm">
                <ShieldCheck className="size-4 text-success" />
                Using your {current === "api" ? "API key" : "Max/Pro subscription"}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="gap-1" onClick={test} disabled={testing || pending}>
                  {testing ? <Loader2 className="size-3.5 animate-spin" /> : <Plug className="size-3.5" />} Test connection
                </Button>
                <Button variant="ghost" size="sm" className="gap-1 text-destructive" onClick={remove} disabled={pending}>
                  <Trash2 className="size-3.5" /> Remove
                </Button>
              </div>
            </div>
            {result && (
              <div className={cn("mt-2 flex items-start gap-1.5 rounded-md p-2 text-xs", result.ok ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")}>
                {result.ok ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> : <XCircle className="mt-0.5 size-3.5 shrink-0" />}
                <span className="break-words">{result.message}</span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <ProviderOption label="API key" hint="Pay-per-token" active={provider === "api"} onClick={() => setProvider("api")} />
            <ProviderOption label="Subscription" hint="Max/Pro (claude CLI)" active={provider === "subscription"} onClick={() => setProvider("subscription")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="secret">{provider === "api" ? "Anthropic API key" : "OAuth token (claude setup-token)"}</Label>
            <Input
              id="secret"
              type="password"
              autoComplete="off"
              placeholder={provider === "api" ? "sk-ant-..." : "sk-ant-oat01-..."}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {provider === "api"
                ? "From platform.claude.com → API keys. Sanctioned for automated use."
                : "Run `claude setup-token` locally. Note: subscription auth for an app is a ToS gray area."}
            </p>
          </div>
          <Button type="submit" disabled={pending || !secret} className="gap-2">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Key className="size-4" />}
            {current ? "Update credential" : "Save credential"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ProviderOption({ label, hint, active, onClick }: { label: string; hint: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-lg border p-3 text-left transition-colors",
        active ? "border-primary bg-primary/5" : "border-border hover:bg-accent",
      )}
    >
      <div className="text-sm font-medium">{label}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </button>
  );
}
