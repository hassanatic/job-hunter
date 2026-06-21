import type { AtsScore, ParsedRequirements, ResumeContent } from "@job-hunter/shared";

/** Flatten all text in a resume for keyword scanning. */
function resumeText(resume: ResumeContent): string {
  const parts: string[] = [resume.headline, resume.summary, ...resume.skills];
  for (const section of resume.sections) {
    parts.push(section.title);
    for (const item of section.items) {
      if (item.heading) parts.push(item.heading);
      if (item.subheading) parts.push(item.subheading);
      parts.push(...item.bullets);
    }
  }
  return parts.join(" \n ").toLowerCase();
}

/**
 * Deterministic ATS analysis — no AI needed. Scores keyword coverage against
 * the posting's atsKeywords and checks structural parseability. The tailoring
 * loop iterates until `overall` clears the threshold.
 */
export function scoreAts(resume: ResumeContent, requirements: ParsedRequirements): AtsScore {
  const haystack = resumeText(resume);
  const keywords = dedupe([...requirements.atsKeywords, ...requirements.requiredSkills]);

  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of keywords) {
    if (haystack.includes(kw.toLowerCase())) matched.push(kw);
    else missing.push(kw);
  }

  const keywordCoverage = keywords.length ? matched.length / keywords.length : 1;

  // Our renderer always emits single-column, standard sections, no tables/images.
  const parseability = { singleColumn: true, standardSections: true, noTables: true, noImages: true };

  const warnings: string[] = [];
  if (missing.length) warnings.push(`Missing ${missing.length} keyword(s): ${missing.slice(0, 6).join(", ")}`);
  if (resume.summary.length < 120) warnings.push("Summary is short — add a sentence with target keywords.");

  // Weighted: coverage dominates, structure is a smaller bonus.
  const structureScore = Object.values(parseability).every(Boolean) ? 1 : 0.7;
  const overall = Math.round((keywordCoverage * 0.8 + structureScore * 0.2) * 100);

  return {
    overall,
    keywordCoverage: Number(keywordCoverage.toFixed(2)),
    matchedKeywords: matched,
    missingKeywords: missing,
    parseability,
    warnings,
  };
}

function dedupe(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of arr) {
    const k = v.trim().toLowerCase();
    if (k && !seen.has(k)) {
      seen.add(k);
      out.push(v.trim());
    }
  }
  return out;
}
