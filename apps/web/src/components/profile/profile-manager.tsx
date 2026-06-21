"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Experience, MasterProfile, Project } from "@job-hunter/shared";
import { updateProfileAction } from "@/server/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const linesToArr = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const arrToLines = (a: string[]) => a.join("\n");

export function ProfileManager({ initial }: { initial: MasterProfile }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState(false);
  const [p, setP] = React.useState<MasterProfile>(initial);
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => setP(initial), [initial]);

  async function save() {
    setPending(true);
    try {
      await updateProfileAction(p);
      toast.success("Profile saved");
      setEditing(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setPending(false);
    }
  }

  if (!editing) return <ReadView p={p} onEdit={() => setEditing(true)} />;
  return (
    <EditView
      p={p}
      setP={setP}
      pending={pending}
      onSave={save}
      onCancel={() => {
        setP(initial);
        setEditing(false);
      }}
    />
  );
}

/* ───────────────────────────── Read view ───────────────────────────── */
function ReadView({ p, onEdit }: { p: MasterProfile; onEdit: () => void }) {
  const c = p.contact;
  const contactLine = [c.email, c.phone, c.location, c.website, c.linkedin, c.github].filter(Boolean).join("  ·  ");
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle className="text-lg">{c.fullName}</CardTitle>
            <p className="text-sm text-primary">{c.headline}</p>
            <p className="mt-1 text-xs text-muted-foreground">{contactLine || "No contact details"}</p>
          </div>
          <Button onClick={onEdit} className="gap-1.5"><Pencil className="size-4" />Edit</Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {p.summary ? <p className="text-sm text-muted-foreground">{p.summary}</p> : null}
          <div className="text-xs text-muted-foreground">{p.totalYearsExperience} years total experience</div>
        </CardContent>
      </Card>

      <Section title={`Experience (${p.experiences.length})`}>
        {p.experiences.length === 0 ? <Empty /> : p.experiences.map((e, i) => (
          <div key={i} className="border-b border-border pb-3 last:border-0 last:pb-0">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium">{e.title} · {e.company}</span>
              <span className="text-xs text-muted-foreground">{e.startDate || "—"} – {e.endDate ?? "Present"}</span>
            </div>
            {e.summary ? <p className="mt-0.5 text-sm text-muted-foreground">{e.summary}</p> : null}
            {e.achievements.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                {e.achievements.map((a, j) => <li key={j}>{a.text}</li>)}
              </ul>
            )}
            {e.skills.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{e.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>}
          </div>
        ))}
      </Section>

      <Section title={`Projects (${p.projects.length})`}>
        {p.projects.length === 0 ? <Empty /> : p.projects.map((pr, i) => (
          <div key={i} className="border-b border-border pb-3 last:border-0 last:pb-0">
            <div className="text-sm font-medium">{pr.name}</div>
            <p className="text-sm text-muted-foreground">{pr.description}</p>
            {pr.highlights.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                {pr.highlights.map((h, j) => <li key={j}>{h}</li>)}
              </ul>
            )}
          </div>
        ))}
      </Section>

      <Section title={`Skills (${p.skills.length})`}>
        {p.skills.length === 0 ? <Empty /> : <div className="flex flex-wrap gap-1.5">{p.skills.map((s, i) => <Badge key={i} variant="secondary">{s.name}{s.category ? ` · ${s.category}` : ""}</Badge>)}</div>}
      </Section>

      <Section title={`Education (${p.education.length})`}>
        {p.education.length === 0 ? <Empty /> : p.education.map((ed, i) => (
          <div key={i} className="text-sm">
            <span className="font-medium">{[ed.degree, ed.field].filter(Boolean).join(", ") || ed.school}</span>
            <span className="text-muted-foreground"> · {ed.school} · {ed.startDate || ""}{ed.endDate ? `–${ed.endDate}` : ""}</span>
          </div>
        ))}
      </Section>

      {p.certifications.length > 0 && (
        <Section title={`Certifications (${p.certifications.length})`}>
          {p.certifications.map((ct, i) => (
            <div key={i} className="text-sm"><span className="font-medium">{ct.name}</span><span className="text-muted-foreground"> · {ct.issuer} {ct.date}</span></div>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm uppercase tracking-wide text-muted-foreground">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}
function Empty() {
  return <p className="text-sm text-muted-foreground">Nothing here yet.</p>;
}

/* ───────────────────────────── Edit view ───────────────────────────── */
function EditView({
  p,
  setP,
  onSave,
  onCancel,
  pending,
}: {
  p: MasterProfile;
  setP: React.Dispatch<React.SetStateAction<MasterProfile>>;
  onSave: () => void;
  onCancel: () => void;
  pending: boolean;
}) {
  const setContact = (k: keyof MasterProfile["contact"], v: string) => setP((s) => ({ ...s, contact: { ...s.contact, [k]: v } }));
  const setExp = (i: number, patch: Partial<Experience>) => setP((s) => ({ ...s, experiences: s.experiences.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));
  const setProj = (i: number, patch: Partial<Project>) => setP((s) => ({ ...s, projects: s.projects.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));

  return (
    <div className="space-y-4">
      <div className="sticky top-16 z-10 flex items-center justify-between rounded-lg border border-border bg-background/95 p-3 backdrop-blur">
        <span className="text-sm font-medium">Editing profile</span>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={pending} className="gap-1"><X className="size-4" />Cancel</Button>
          <Button onClick={onSave} disabled={pending} className="gap-1.5">{pending ? <Loader2 className="size-4 animate-spin" /> : null}Save</Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Contact & summary</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name"><Input value={p.contact.fullName} onChange={(e) => setContact("fullName", e.target.value)} /></Field>
          <Field label="Headline"><Input value={p.contact.headline ?? ""} onChange={(e) => setContact("headline", e.target.value)} /></Field>
          <Field label="Email"><Input value={p.contact.email ?? ""} onChange={(e) => setContact("email", e.target.value)} /></Field>
          <Field label="Phone"><Input value={p.contact.phone ?? ""} onChange={(e) => setContact("phone", e.target.value)} /></Field>
          <Field label="Location"><Input value={p.contact.location ?? ""} onChange={(e) => setContact("location", e.target.value)} /></Field>
          <Field label="Website"><Input value={p.contact.website ?? ""} onChange={(e) => setContact("website", e.target.value)} /></Field>
          <Field label="LinkedIn"><Input value={p.contact.linkedin ?? ""} onChange={(e) => setContact("linkedin", e.target.value)} /></Field>
          <Field label="GitHub"><Input value={p.contact.github ?? ""} onChange={(e) => setContact("github", e.target.value)} /></Field>
          <Field label="Total years experience"><Input type="number" min={0} value={p.totalYearsExperience} onChange={(e) => setP((s) => ({ ...s, totalYearsExperience: Number(e.target.value) }))} /></Field>
          <div className="sm:col-span-2"><Field label="Summary"><Textarea rows={3} value={p.summary ?? ""} onChange={(e) => setP((s) => ({ ...s, summary: e.target.value }))} /></Field></div>
        </CardContent>
      </Card>

      {/* Experiences */}
      <EditList
        title="Experience"
        items={p.experiences}
        onAdd={() => setP((s) => ({ ...s, experiences: [...s.experiences, { company: "", title: "", startDate: "", endDate: null, achievements: [], skills: [], domain: [] }] }))}
        onRemove={(i) => setP((s) => ({ ...s, experiences: s.experiences.filter((_, j) => j !== i) }))}
        render={(e, i) => (
          <div className="grid gap-2 sm:grid-cols-2">
            <Input placeholder="Title" value={e.title} onChange={(ev) => setExp(i, { title: ev.target.value })} />
            <Input placeholder="Company" value={e.company} onChange={(ev) => setExp(i, { company: ev.target.value })} />
            <Input placeholder="Start (YYYY-MM)" value={e.startDate} onChange={(ev) => setExp(i, { startDate: ev.target.value })} />
            <Input placeholder="End (blank = present)" value={e.endDate ?? ""} onChange={(ev) => setExp(i, { endDate: ev.target.value || null })} />
            <div className="sm:col-span-2"><Textarea placeholder="One achievement per line" rows={3} value={arrToLines(e.achievements.map((a) => a.text))} onChange={(ev) => setExp(i, { achievements: linesToArr(ev.target.value).map((t) => ({ text: t, skills: [] })) })} /></div>
            <div className="sm:col-span-2"><Input placeholder="Skills (comma separated)" value={e.skills.join(", ")} onChange={(ev) => setExp(i, { skills: ev.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></div>
          </div>
        )}
      />

      {/* Projects */}
      <EditList
        title="Projects"
        items={p.projects}
        onAdd={() => setP((s) => ({ ...s, projects: [...s.projects, { name: "", description: "", highlights: [], skills: [], domain: [], relevantFor: [] }] }))}
        onRemove={(i) => setP((s) => ({ ...s, projects: s.projects.filter((_, j) => j !== i) }))}
        render={(pr, i) => (
          <div className="grid gap-2">
            <Input placeholder="Project name" value={pr.name} onChange={(ev) => setProj(i, { name: ev.target.value })} />
            <Textarea placeholder="Description" rows={2} value={pr.description} onChange={(ev) => setProj(i, { description: ev.target.value })} />
            <Textarea placeholder="One highlight per line" rows={2} value={arrToLines(pr.highlights)} onChange={(ev) => setProj(i, { highlights: linesToArr(ev.target.value) })} />
          </div>
        )}
      />

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Skills</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            rows={4}
            placeholder="One per line. Optional category after a | — e.g. React | frontend"
            value={arrToLines(p.skills.map((s) => (s.category ? `${s.name} | ${s.category}` : s.name)))}
            onChange={(e) =>
              setP((s) => ({
                ...s,
                skills: linesToArr(e.target.value).map((line) => {
                  const [name, category] = line.split("|").map((x) => x.trim());
                  return { name: name ?? line, category: category || undefined, adjacentTo: [] };
                }),
              }))
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function EditList<T>({
  title,
  items,
  onAdd,
  onRemove,
  render,
}: {
  title: string;
  items: T[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  render: (item: T, i: number) => React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
        <Button variant="outline" size="sm" className="gap-1" onClick={onAdd}><Plus className="size-3.5" />Add</Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : items.map((item, i) => (
          <div key={i} className="rounded-lg border border-border p-3">
            <div className="mb-2 flex justify-end">
              <Button variant="ghost" size="sm" className="gap-1 text-destructive" onClick={() => onRemove(i)}><Trash2 className="size-3.5" />Remove</Button>
            </div>
            {render(item, i)}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
