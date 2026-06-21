import { Mail, Calendar, ShieldCheck, Power, Bot, Database, Sparkles } from "lucide-react";
import { store } from "@/server/store";
import { config, isDemoMode } from "@/lib/config";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ClaudeCredentialCard } from "@/components/settings/claude-credential-card";
import { LinkedInConnectCard } from "@/components/settings/linkedin-connect-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default async function SettingsPage() {
  const [profile, cred, accounts] = await Promise.all([
    store.getProfile(),
    store.getClaudeCredential(),
    store.listConnectedAccounts(),
  ]);
  const linkedin = accounts.find((a) => a.kind === "linkedin");

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Profile, connected accounts, and automation safety controls." />

      {/* Environment status */}
      <Card>
        <CardHeader><CardTitle>Environment</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <StatusRow icon={Database} label="Database" ok={config.hasDatabase} okText="Postgres connected" offText="Demo (in-memory)" />
          <StatusRow
            icon={Sparkles}
            label="AI engine"
            ok={Boolean(cred) || config.ai.provider !== "mock"}
            okText={cred ? (cred.provider === "subscription" ? "Your Max subscription" : "Your API key") : "Global key"}
            offText="Add your Claude key below"
          />
          <StatusRow icon={Bot} label="Automation" ok={config.automation.enabled} okText="Enabled" offText="Disabled" />
        </CardContent>
      </Card>

      {/* Per-user Claude credential */}
      <ClaudeCredentialCard provider={cred?.provider ?? null} />

      {/* LinkedIn connection (powers automation) */}
      <LinkedInConnectCard connected={Boolean(linkedin)} lastUsedAt={linkedin?.lastUsedAt} host={linkedin?.label} />

      {/* Profile */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Master profile</CardTitle>
          <Button asChild variant="outline" size="sm"><Link href="/profile">View & edit</Link></Button>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="font-medium">{profile.contact.fullName} · {profile.contact.headline}</div>
          <div className="text-muted-foreground">{profile.summary}</div>
          <Separator className="my-2" />
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>{profile.totalYearsExperience} yrs experience</span>
            <span>{profile.experiences.length} roles</span>
            <span>{profile.projects.length} projects</span>
            <span>{profile.skills.length} skills</span>
          </div>
        </CardContent>
      </Card>

      {/* Connected accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Other integrations</CardTitle>
          <p className="text-sm text-muted-foreground">Not connected yet — coming with later phases.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <AccountRow icon={Mail} name="Email (SMTP)" status="needs" detail="For email applications & reminders" />
          <AccountRow icon={Calendar} name="Google Calendar" status="needs" detail="Sync interviews & set alarms" />
        </CardContent>
      </Card>

      {/* Automation safety */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> Automation safety</CardTitle>
          <p className="text-sm text-muted-foreground">Human-speed pacing protects your accounts. Controls below gate the worker.</p>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <SafetyRow icon={Power} label="Master kill-switch" value={config.automation.enabled ? "Automation ON" : "Automation OFF"} on={config.automation.enabled} />
          <SafetyRow icon={Bot} label="Dry-run mode" value={config.automation.dryRun ? "Logs actions, sends nothing" : "Live — actions are submitted"} on={!config.automation.dryRun} warn />
          {isDemoMode && (
            <div className="rounded-lg bg-accent/60 p-3 text-xs text-muted-foreground">
              You&apos;re in demo mode. Set <code className="rounded bg-muted px-1">DATABASE_URL</code> and <code className="rounded bg-muted px-1">ANTHROPIC_API_KEY</code> to go live; see <code className="rounded bg-muted px-1">.env.example</code>.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatusRow({ icon: Icon, label, ok, okText, offText }: { icon: typeof Database; label: string; ok: boolean; okText: string; offText: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border p-3">
      <Icon className="size-4 text-muted-foreground" />
      <div className="flex-1">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{ok ? okText : offText}</div>
      </div>
      <span className={`size-2 rounded-full ${ok ? "bg-success" : "bg-muted-foreground/40"}`} />
    </div>
  );
}

function AccountRow({ icon: Icon, name, status, detail }: { icon: typeof Mail; name: string; status: "active" | "needs"; detail: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border p-3">
      <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-4" /></span>
      <div className="flex-1">
        <div className="text-sm font-medium">{name}</div>
        <div className="text-xs text-muted-foreground">{detail}</div>
      </div>
      {status === "active" ? <Badge variant="success">Connected</Badge> : <Button variant="outline" size="sm">Connect</Button>}
    </div>
  );
}

function SafetyRow({ icon: Icon, label, value, on, warn }: { icon: typeof Power; label: string; value: string; on: boolean; warn?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-4 text-muted-foreground" />
      <span className="flex-1 font-medium">{label}</span>
      <Badge variant={on ? (warn ? "warning" : "success") : "secondary"}>{value}</Badge>
    </div>
  );
}
