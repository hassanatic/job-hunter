import type { MasterProfile, ParsedRequirements, StretchPolicy } from "@job-hunter/shared";

/**
 * Prompt builders — the contracts between the app and Claude. Each returns a
 * `{ system, prompt }` pair; the matching Zod schema in @job-hunter/shared
 * constrains the output.
 */

export function jdParsePrompt(descriptionRaw: string, _sourceUrl?: string) {
  return {
    system:
      "You are an expert technical recruiter and ATS analyst. Extract structured requirements from a job description. Identify the exact keywords an ATS would scan for (skills, tools, methodologies), the minimum years of experience if stated, and the seniority level. " +
      "Work ONLY from the text provided below — never browse the web, fetch URLs, or ask for more input. If the text is sparse (e.g. only a title and company), infer requirements conservatively from the role title and return your best-effort JSON anyway.",
    prompt: `Job description:\n"""\n${descriptionRaw}\n"""\n\nReturn JSON: { company, title, requirements: { requiredSkills[], preferredSkills[], minYearsExperience|null, seniority|null, atsKeywords[], responsibilities[], techStack[], employmentType|null, workArrangement|null } }.`,
  };
}

export function fitScorePrompt(profile: MasterProfile, requirements: ParsedRequirements) {
  return {
    system:
      "You assess how well a candidate's real background fits a role. Be honest. Identify genuine strengths, real gaps, and which missing skills the candidate could credibly claim because they are ADJACENT to skills they already have.",
    prompt: `Candidate profile:\n${JSON.stringify(profileForPrompt(profile))}\n\nRole requirements:\n${JSON.stringify(requirements)}\n\nReturn JSON: { fitScore (0-100), strengths[], gaps[], stretchableSkills[] }.`,
  };
}

export function tailorCvPrompt(
  profile: MasterProfile,
  requirements: ParsedRequirements,
  policy: StretchPolicy,
) {
  const policyText = [
    policy.allowExperienceStretch
      ? `You MAY present total experience up to ${profile.totalYearsExperience + policy.maxYearsStretch} years (true baseline is ${profile.totalYearsExperience}). Never exceed that.`
      : "Do NOT alter the stated years of experience.",
    policy.allowAdjacentSkillClaims
      ? "You MAY add skills the candidate can credibly claim via adjacency to real skills."
      : "Only use skills explicitly in the profile.",
    policy.allowTitleAdaptation
      ? "You MAY rephrase past job titles to mirror the role (keep them believable)."
      : "Keep past job titles verbatim.",
    policy.bannedSkillClaims.length
      ? `NEVER claim these skills: ${policy.bannedSkillClaims.join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    system: `You are an elite resume writer optimizing for ATS keyword match AND human readability. Produce a single-column, ATS-safe CV tailored to the role. Mirror the posting's language and surface the most relevant real experience and projects first. ${policyText} Record EVERY claim you make (years, skills, titles, seniority) in the claims array, marking isStretch=true when it exceeds the candidate's baseline, with a short rationale.`,
    prompt: `Candidate profile:\n${JSON.stringify(profileForPrompt(profile))}\n\nTarget role requirements (match these keywords):\n${JSON.stringify(requirements)}\n\nReturn JSON: { resume: { headline, summary, sections: [{ title, items: [{ heading, subheading, dateRange, bullets[] }] }], skills[] }, claims: [{ type, value, baseline, isStretch, rationale }], tailoringNotes }.`,
  };
}

export function coverLetterPrompt(
  profile: MasterProfile,
  requirements: ParsedRequirements,
  company: string,
  title: string,
) {
  return {
    system:
      "You write concise, specific, non-generic cover letters (under 250 words). Open with genuine interest in the company, connect 2-3 real achievements to the role's needs, and close with a clear call to action. " +
      HUMAN_VOICE,
    prompt: `Candidate: ${profile.contact.fullName}, ${profile.summary ?? ""}\nKey experience: ${JSON.stringify(profileForPrompt(profile).experiences?.slice(0, 3))}\n\nApplying for ${title} at ${company}.\nRole needs: ${JSON.stringify(requirements.responsibilities)}\n\nReturn JSON: { body, tone }.`,
  };
}

export function outreachPrompt(profile: MasterProfile, contactRole: string, company: string, title: string) {
  return {
    system:
      "You write warm, personalized, non-spammy LinkedIn outreach. The connection note must be under 280 characters. The follow-up references a shared interest and asks one specific, low-friction question. " +
      HUMAN_VOICE,
    prompt: `You are ${profile.contact.fullName} (${profile.contact.headline ?? "a software engineer"}). Reaching out to a ${contactRole} at ${company} about a ${title} role. Return JSON: { connectionNote, followUpMessage }.`,
  };
}

/**
 * Shared voice guidance to keep generated prose sounding like a real person, not
 * an LLM. The em-dash ban matters most — it's the strongest AI tell — and is also
 * enforced deterministically after generation (see engine.humanizeProse).
 */
const HUMAN_VOICE =
  "Write in plain, natural, human language a real person would use. " +
  "Do NOT use em dashes (—) or en dashes (–); use commas, periods, or the word 'to' instead. " +
  "Avoid clichés, corporate buzzwords, and AI-sounding phrasing (e.g. 'I am thrilled', 'leverage', 'passionate about leveraging', 'in today's fast-paced world'). " +
  "Vary sentence length and keep it grounded and specific.";

export function applicationAnswerPrompt(
  profile: MasterProfile,
  question: string,
  field: { type: string; options?: string[] },
  context?: { company?: string; title?: string },
) {
  const optionText = field.options?.length ? `\nChoose EXACTLY one of these options (return its text verbatim): ${JSON.stringify(field.options)}` : "";
  return {
    system:
      "You fill out job-application forms on the candidate's behalf, truthfully. Answer using ONLY facts from their profile. " +
      "For yes/no work-authorization and sponsorship questions, infer from their location but be conservative. For experience-years questions, use their real totals. " +
      "If you cannot answer truthfully and confidently from the profile, return confidence below 0.5 — do NOT guess. Never fabricate.",
    prompt:
      `Candidate profile:\n${JSON.stringify(profileForPrompt(profile))}\n` +
      `Contact: ${JSON.stringify({ location: profile.contact.location, phone: profile.contact.phone, email: profile.contact.email })}\n` +
      (context ? `Applying for ${context.title ?? "a role"} at ${context.company ?? "a company"}.\n` : "") +
      `\nForm question: "${question}" (input type: ${field.type})${optionText}\n\n` +
      `Return JSON: { answer (string — the option text or the value to type), confidence (0-1), reasoning }.`,
  };
}

export function profileExtractPrompt(cvText: string) {
  return {
    system:
      "You are an expert resume parser. Extract the candidate's full, structured career profile from their CV text. Capture every role, project, skill (with a category like frontend/backend/ai-ml/devops/data), education, and certifications. Infer totalYearsExperience from the work history. Be accurate — never invent facts that aren't supported by the text.",
    prompt: `CV text:\n"""\n${cvText.slice(0, 16000)}\n"""\n\nReturn JSON: { contact: { fullName, headline, email, phone, location, website, linkedin, github }, summary, totalYearsExperience, experiences: [{ company, title, seniority, location, startDate, endDate, summary, achievements: [{ text, metric, skills }], skills, domain }], projects: [{ name, description, url, highlights, skills, domain, relevantFor }], skills: [{ name, category, proficiency, yearsOfExperience, adjacentTo }], education: [{ school, degree, field, startDate, endDate }], certifications: [{ name, issuer, date }] }. Dates as "YYYY-MM"; endDate null for current.`,
  };
}

/** Trim the profile to what prompts need (keeps token use down). */
function profileForPrompt(profile: MasterProfile) {
  return {
    summary: profile.summary,
    totalYearsExperience: profile.totalYearsExperience,
    experiences: profile.experiences.map((e) => ({
      company: e.company,
      title: e.title,
      dateRange: `${e.startDate}–${e.endDate ?? "present"}`,
      summary: e.summary,
      achievements: e.achievements.map((a) => a.text),
      skills: e.skills,
    })),
    projects: profile.projects.map((p) => ({ name: p.name, description: p.description, skills: p.skills, relevantFor: p.relevantFor })),
    skills: profile.skills.map((s) => s.name),
    education: profile.education.map((ed) => ({ school: ed.school, degree: ed.degree, field: ed.field })),
  };
}
