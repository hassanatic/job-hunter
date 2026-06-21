import {
  CoverLetterOutputSchema,
  FitScoreOutputSchema,
  JdParseOutputSchema,
  MasterProfileSchema,
  OutreachDraftOutputSchema,
  TailorCvOutputSchema,
  type CoverLetterOutput,
  type FitScoreOutput,
  type JdParseOutput,
  type MasterProfile,
  type OutreachDraftOutput,
  type ParsedRequirements,
  type StretchPolicy,
  type TailorCvOutput,
} from "@job-hunter/shared";

/**
 * Deterministic mock AI — used when ANTHROPIC_API_KEY is unset so the entire
 * product (parse → score → tailor → cover letter) is demoable offline. The real
 * engine produces far richer output; this keeps shapes identical.
 */

const TECH_DICTIONARY = [
  "javascript", "typescript", "react", "next.js", "node.js", "node", "python", "django", "flask",
  "fastapi", "c++", "go", "rust", "java", "spring", "laravel", "php", "vue", "angular", "svelte",
  "graphql", "rest", "postgresql", "postgres", "mysql", "mongodb", "redis", "kafka", "rabbitmq",
  "aws", "gcp", "azure", "docker", "kubernetes", "terraform", "ci/cd", "machine learning", "ml",
  "deep learning", "pytorch", "tensorflow", "nlp", "llm", "data science", "pandas", "numpy",
  "tailwind", "html", "css", "microservices", "system design", "agile", "scrum",
];

function extractKeywords(text: string): string[] {
  const lower = text.toLowerCase();
  return TECH_DICTIONARY.filter((t) => lower.includes(t));
}

function guessSeniority(text: string): ParsedRequirements["seniority"] {
  const l = text.toLowerCase();
  if (l.includes("principal") || l.includes("staff")) return "principal";
  if (l.includes("lead")) return "lead";
  if (l.includes("senior") || l.includes("sr.")) return "senior";
  if (l.includes("junior") || l.includes("entry")) return "junior";
  if (l.includes("intern")) return "intern";
  return "mid";
}

export function mockParseJd(descriptionRaw: string, company?: string, title?: string): JdParseOutput {
  const kws = extractKeywords(descriptionRaw);
  const yearsMatch = descriptionRaw.match(/(\d+)\s*\+?\s*years?/i);
  const required = kws.slice(0, Math.ceil(kws.length / 2));
  const preferred = kws.slice(Math.ceil(kws.length / 2));
  return JdParseOutputSchema.parse({
    company: company || firstLine(descriptionRaw, "Company") || "Unknown Company",
    title: title || firstLine(descriptionRaw, "Role") || "Software Engineer",
    requirements: {
      requiredSkills: required.length ? required : ["JavaScript", "React"],
      preferredSkills: preferred,
      minYearsExperience: yearsMatch?.[1] ? Number(yearsMatch[1]) : null,
      seniority: guessSeniority(descriptionRaw),
      atsKeywords: kws.length ? kws : ["JavaScript", "React", "Node.js"],
      responsibilities: sentences(descriptionRaw).slice(0, 4),
      techStack: kws.slice(0, 8),
      employmentType: descriptionRaw.toLowerCase().includes("contract") ? "contract" : "full_time",
      workArrangement: /remote/i.test(descriptionRaw) ? "remote" : /hybrid/i.test(descriptionRaw) ? "hybrid" : null,
    },
  });
}

export function mockFitScore(profile: MasterProfile, req: ParsedRequirements): FitScoreOutput {
  const have = new Set(profile.skills.map((s) => s.name.toLowerCase()));
  const required = req.requiredSkills;
  const matched = required.filter((s) => have.has(s.toLowerCase()));
  const gaps = required.filter((s) => !have.has(s.toLowerCase()));
  const fitScore = required.length ? Math.round((matched.length / required.length) * 100) : 70;
  const stretchable = gaps.filter((g) =>
    profile.skills.some((s) => s.adjacentTo.map((a) => a.toLowerCase()).includes(g.toLowerCase())),
  );
  return FitScoreOutputSchema.parse({
    fitScore: Math.max(40, fitScore),
    strengths: matched.length ? matched.map((m) => `Solid ${m} experience`) : ["Relevant engineering background"],
    gaps: gaps.map((g) => `Limited explicit ${g} experience`),
    stretchableSkills: stretchable.length ? stretchable : gaps.slice(0, 2),
  });
}

export function mockTailorCv(
  profile: MasterProfile,
  req: ParsedRequirements,
  policy: StretchPolicy,
): TailorCvOutput {
  const stretchedYears = policy.allowExperienceStretch
    ? Math.min(profile.totalYearsExperience + policy.maxYearsStretch, (req.minYearsExperience ?? profile.totalYearsExperience))
    : profile.totalYearsExperience;
  const years = Math.max(profile.totalYearsExperience, stretchedYears);

  const targetSkills = dedupe([...req.requiredSkills, ...req.atsKeywords, ...profile.skills.map((s) => s.name)]).slice(0, 16);

  const claims: TailorCvOutput["claims"] = [];
  if (years > profile.totalYearsExperience) {
    claims.push({
      type: "years_experience",
      value: String(years),
      baseline: String(profile.totalYearsExperience),
      isStretch: true,
      rationale: `Aligned to the posting's ${req.minYearsExperience ?? years}+ year requirement, within stretch policy.`,
    });
  }
  for (const skill of req.requiredSkills) {
    const has = profile.skills.some((s) => s.name.toLowerCase() === skill.toLowerCase());
    if (!has && policy.allowAdjacentSkillClaims && !policy.bannedSkillClaims.includes(skill)) {
      claims.push({ type: "skill", value: skill, isStretch: true, rationale: "Adjacent to existing skills." });
    }
  }

  return TailorCvOutputSchema.parse({
    resume: {
      headline: `${req.seniority ? cap(req.seniority) + " " : ""}${profile.contact.headline ?? "Software Engineer"}`,
      summary: `${cap(req.seniority ?? "experienced")} engineer with ${years}+ years building ${req.techStack.slice(0, 3).join(", ") || "production software"}. Proven impact across ${profile.experiences[0]?.domain?.join(", ") || "high-growth teams"}, focused on ${req.responsibilities[0] ?? "shipping reliable systems"}.`,
      sections: [
        {
          title: "Experience",
          items: profile.experiences.map((e) => ({
            heading: e.title,
            subheading: e.company,
            dateRange: `${e.startDate} – ${e.endDate ?? "Present"}`,
            bullets: e.achievements.length ? e.achievements.map((a) => a.text) : [e.summary ?? "Delivered key features and improvements."],
          })),
        },
        {
          title: "Projects",
          items: profile.projects.slice(0, 3).map((p) => ({
            heading: p.name,
            bullets: [p.description, ...p.highlights].filter(Boolean),
          })),
        },
        {
          title: "Education",
          items: profile.education.map((ed) => ({
            heading: ed.degree ? `${ed.degree}${ed.field ? `, ${ed.field}` : ""}` : ed.field,
            subheading: ed.school,
          })),
        },
      ],
      skills: targetSkills,
    },
    claims,
    tailoringNotes: `Reordered experience to lead with ${req.techStack[0] ?? "relevant"} work, mirrored ${req.atsKeywords.length} ATS keywords, and surfaced the most relevant projects.`,
  });
}

export function mockCoverLetter(
  profile: MasterProfile,
  req: ParsedRequirements,
  company: string,
  title: string,
): CoverLetterOutput {
  const top = profile.experiences[0];
  return CoverLetterOutputSchema.parse({
    body: `Dear ${company} Hiring Team,\n\nI'm excited to apply for the ${title} role. ${req.techStack.length ? `Your focus on ${req.techStack.slice(0, 2).join(" and ")} maps directly to my work` : "Your mission resonates with my work"} at ${top?.company ?? "my current role"}, where I ${top?.achievements[0]?.text ?? "delivered measurable impact across the stack"}.\n\nI'd bring strength in ${req.requiredSkills.slice(0, 3).join(", ") || "modern engineering"} and a track record of shipping. I'd welcome the chance to discuss how I can help ${company} ${req.responsibilities[0] ?? "build great products"}.\n\nBest regards,\n${profile.contact.fullName}`,
    tone: "warm-professional",
  });
}

export function mockOutreach(profile: MasterProfile, role: string, company: string, title: string): OutreachDraftOutput {
  return OutreachDraftOutputSchema.parse({
    connectionNote: `Hi! I admire ${company}'s work and noticed the ${title} opening. As a ${profile.contact.headline ?? "software engineer"}, I'd love to connect.`.slice(0, 280),
    followUpMessage: `Thanks for connecting! I'm exploring the ${title} role at ${company} and would value your perspective as a ${role} there — is the team prioritizing any particular stack right now?`,
  });
}

export function mockApplicationAnswer(
  profile: MasterProfile,
  question: string,
  field: { type: string; options?: string[] },
): import("@job-hunter/shared").ApplicationAnswerOutput {
  const q = question.toLowerCase();
  const opts = field.options ?? [];
  const pick = (...needles: string[]) => opts.find((o) => needles.some((n) => o.toLowerCase().includes(n)));

  // Yes/no style questions — conservative deterministic defaults.
  if (opts.length) {
    if (/(authori[sz]ed|eligible|right to work|legally)/.test(q)) return ans(pick("yes") ?? opts[0]!, 0.7);
    if (/(sponsor|visa)/.test(q)) return ans(pick("no") ?? opts[opts.length - 1]!, 0.6);
    if (/(relocat|commute|on-?site|onsite|hybrid|remote)/.test(q)) return ans(pick("yes") ?? opts[0]!, 0.5);
    if (/(notice period|start|available)/.test(q)) return ans(pick("immediately", "2 week", "1 month") ?? opts[0]!, 0.5);
    return ans(opts[0]!, 0.4); // unknown select — low confidence
  }

  // Free-text / numeric.
  if (/(years).*(experience)|experience.*(years)|how many years/.test(q)) return ans(String(profile.totalYearsExperience || 3), 0.7);
  if (/phone|mobile/.test(q)) return ans(profile.contact.phone ?? "", profile.contact.phone ? 0.9 : 0.2);
  if (/email/.test(q)) return ans(profile.contact.email ?? "", profile.contact.email ? 0.9 : 0.2);
  if (/salary|compensation|expected pay/.test(q)) return ans("", 0.2); // never guess salary
  if (/linkedin/.test(q)) return ans(profile.contact.linkedin ?? "", profile.contact.linkedin ? 0.8 : 0.2);
  if (/website|portfolio|github/.test(q)) return ans(profile.contact.website ?? profile.contact.github ?? "", 0.4);
  return ans("", 0.2);
}

function ans(answer: string, confidence: number): import("@job-hunter/shared").ApplicationAnswerOutput {
  return { answer, confidence };
}

export function mockExtractProfile(text: string): MasterProfile {
  const lines = text.split(/[\n\r]+/).map((s) => s.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0];
  const yearsMatch = text.match(/(\d+)\s*\+?\s*years?/i);
  const skills = TECH_DICTIONARY.filter((t) => text.toLowerCase().includes(t))
    .slice(0, 16)
    .map((name) => ({ name: cap(name), proficiency: 3, adjacentTo: [] as string[] }));
  return MasterProfileSchema.parse({
    contact: { fullName: lines[0]?.slice(0, 60) || "Your Name", headline: lines[1]?.slice(0, 80), email },
    summary: lines.slice(0, 6).join(" ").slice(0, 400),
    totalYearsExperience: yearsMatch?.[1] ? Number(yearsMatch[1]) : 0,
    experiences: [],
    projects: [],
    skills,
    education: [],
    certifications: [],
  });
}

// ── helpers ──
function firstLine(text: string, label: string): string | undefined {
  const m = new RegExp(`${label}:\\s*(.+)`, "i").exec(text);
  return m?.[1]?.trim();
}
function sentences(text: string): string[] {
  return text.split(/[.\n]/).map((s) => s.trim()).filter((s) => s.length > 20);
}
function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function dedupe(arr: string[]): string[] {
  return Array.from(new Set(arr.map((s) => s.trim()))).filter(Boolean);
}
