"use client";

import * as React from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import type { JobTrack, Preferences, PreferenceSuggestion, SeniorityLevel, StretchPolicy } from "@job-hunter/shared";
import {
  resolveSuggestionAction,
  toggleSeniorityAction,
  toggleTrackAction,
  updatePreferenceLocationsAction,
  updateStretchPolicyAction,
} from "@/server/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const SENIORITY: SeniorityLevel[] = ["intern", "junior", "mid", "senior", "lead", "principal"];

export function PreferencesPanel({
  preferences,
  stretchPolicy,
  suggestions,
}: {
  preferences: Preferences;
  stretchPolicy: StretchPolicy;
  suggestions: PreferenceSuggestion[];
}) {
  const [prefs, setPrefs] = React.useState(preferences);
  const [policy, setPolicy] = React.useState(stretchPolicy);
  const [open, setOpen] = React.useState(suggestions);
  const [locationsText, setLocationsText] = React.useState(preferences.locations.join(", "));

  async function saveLocations() {
    const list = locationsText.split(",").map((s) => s.trim()).filter(Boolean);
    setPrefs((p) => ({ ...p, locations: list }));
    await updatePreferenceLocationsAction(list);
    toast.success("Search locations saved");
  }

  async function toggleSeniority(level: SeniorityLevel, enabled: boolean) {
    setPrefs((p) => ({ ...p, seniority: enabled ? [...p.seniority, level] : p.seniority.filter((s) => s !== level) }));
    await toggleSeniorityAction(level, enabled);
  }

  async function toggleTrack(track: JobTrack, enabled: boolean) {
    setPrefs((p) => ({ ...p, tracks: p.tracks.map((t) => (t.id === track.id ? { ...t, enabled } : t)) }));
    await toggleTrackAction(track.id, enabled);
  }

  async function savePolicy(patch: Partial<StretchPolicy>) {
    const next = { ...policy, ...patch };
    setPolicy(next);
    await updateStretchPolicyAction(patch);
    toast.success("Stretch policy updated");
  }

  async function resolve(s: PreferenceSuggestion, accepted: boolean) {
    setOpen((list) => list.filter((x) => x.label !== s.label));
    await resolveSuggestionAction(s.label, accepted);
    toast.success(accepted ? "Applied suggestion" : "Dismissed");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Seniority toggles */}
      <Card>
        <CardHeader>
          <CardTitle>Seniority targeting</CardTitle>
          <p className="text-sm text-muted-foreground">Turn levels on or off. The system suggests new ones as it learns.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {SENIORITY.map((level) => (
            <div key={level} className="flex items-center justify-between">
              <Label className="capitalize">{level}</Label>
              <Switch checked={prefs.seniority.includes(level)} onCheckedChange={(v) => toggleSeniority(level, v)} />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Tracks */}
      <Card>
        <CardHeader>
          <CardTitle>Job tracks</CardTitle>
          <p className="text-sm text-muted-foreground">Which kinds of roles to target.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {prefs.tracks.map((track) => (
            <div key={track.id} className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                {track.label}
                {track.suggested ? <Badge variant="info">suggested</Badge> : null}
              </Label>
              <Switch checked={track.enabled} onCheckedChange={(v) => toggleTrack(track, v)} />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Search locations */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Search locations</CardTitle>
          <p className="text-sm text-muted-foreground">
            Where LinkedIn discovery looks. Comma-separated — e.g. <span className="font-medium">Finland, European Union, Remote</span>. Leave blank to default to Finland + the EU.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Input value={locationsText} onChange={(e) => setLocationsText(e.target.value)} placeholder="Finland, European Union" className="max-w-md" />
          <Button variant="outline" onClick={saveLocations}>Save</Button>
        </CardContent>
      </Card>

      {/* Stretch policy */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>CV stretch policy</CardTitle>
          <p className="text-sm text-muted-foreground">
            Governs how aggressively the tailoring engine auto-matches experience and skills. Every claim is recorded in your claims ledger.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <ToggleRow label="Allow experience stretch" desc="Adjust stated years toward the posting." checked={policy.allowExperienceStretch} onChange={(v) => savePolicy({ allowExperienceStretch: v })} />
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label>Max years to add</Label>
              <p className="text-xs text-muted-foreground">Cap beyond your true total.</p>
            </div>
            <Input
              type="number"
              min={0}
              max={15}
              value={policy.maxYearsStretch}
              className="w-20"
              onChange={(e) => setPolicy((p) => ({ ...p, maxYearsStretch: Number(e.target.value) }))}
              onBlur={(e) => savePolicy({ maxYearsStretch: Number(e.target.value) })}
            />
          </div>
          <ToggleRow label="Adjacent skill claims" desc="Claim skills adjacent to ones you have." checked={policy.allowAdjacentSkillClaims} onChange={(v) => savePolicy({ allowAdjacentSkillClaims: v })} />
          <ToggleRow label="Adapt job titles" desc="Rephrase past titles to mirror the role." checked={policy.allowTitleAdaptation} onChange={(v) => savePolicy({ allowTitleAdaptation: v })} />
          <ToggleRow label="Require approval before applying" desc="Review every application before anything is sent." checked={policy.requireApprovalBeforeApply} onChange={(v) => savePolicy({ requireApprovalBeforeApply: v })} />
        </CardContent>
      </Card>

      {/* Adaptive suggestions */}
      {open.length > 0 && (
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Suggested by the learning loop</CardTitle>
            <p className="text-sm text-muted-foreground">Proposed from your results. Accept to apply, or dismiss.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {open.map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <div className="flex-1">
                  <div className="text-sm font-medium">{s.label}</div>
                  <div className="text-xs text-muted-foreground">{s.rationale}</div>
                </div>
                <Button size="sm" variant="outline" className="gap-1" onClick={() => resolve(s, true)}><Check className="size-3.5" />Apply</Button>
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => resolve(s, false)}><X className="size-3.5" />Dismiss</Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ToggleRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label>{label}</Label>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
