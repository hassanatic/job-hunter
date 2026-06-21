import { z } from "zod";
import { DocumentKind } from "./enums";

/**
 * Stretch policy — bounds the "aggressive auto-match" so claims stay credible
 * and consistent. The tailoring engine may not exceed these limits, and every
 * claim it makes is recorded in the claims ledger.
 */
export const StretchPolicySchema = z.object({
  /** Allow the engine to adjust the stated years of experience toward the posting. */
  allowExperienceStretch: z.boolean().default(true),
  /** Max years it may add beyond the profile's true total (e.g. 2 → 3yrs can read as 5). */
  maxYearsStretch: z.number().min(0).max(15).default(2),
  /** Allow claiming skills the user doesn't list, if adjacent to ones they do. */
  allowAdjacentSkillClaims: z.boolean().default(true),
  /** Allow rephrasing/renaming a past title to better match the posting. */
  allowTitleAdaptation: z.boolean().default(true),
  /** Never claim these skills regardless of the posting (hard exclusions). */
  bannedSkillClaims: z.array(z.string()).default([]),
  /** Require the user to approve each application before anything is claimed externally. */
  requireApprovalBeforeApply: z.boolean().default(true),
});
export type StretchPolicy = z.infer<typeof StretchPolicySchema>;

export const DEFAULT_STRETCH_POLICY: StretchPolicy = {
  allowExperienceStretch: true,
  maxYearsStretch: 2,
  allowAdjacentSkillClaims: true,
  allowTitleAdaptation: true,
  bannedSkillClaims: [],
  requireApprovalBeforeApply: true,
};

/**
 * A single claim made on an application — the unit of the claims ledger.
 * Lets the system keep the user consistent across companies and lets the user
 * review exactly what was asserted.
 */
export const ClaimSchema = z.object({
  type: z.enum(["years_experience", "skill", "title", "seniority"]),
  /** What was claimed, e.g. "5" (years), "Kubernetes", "Senior Engineer". */
  value: z.string(),
  /** The truthful baseline from the profile, for diffing. */
  baseline: z.string().optional(),
  /** Whether this claim exceeds the baseline (a "stretch"). */
  isStretch: z.boolean().default(false),
  rationale: z.string().optional(),
});
export type Claim = z.infer<typeof ClaimSchema>;

/** ATS analysis of a rendered document. */
export const AtsScoreSchema = z.object({
  /** 0–100 overall. */
  overall: z.number().min(0).max(100),
  /** Share of the posting's atsKeywords present in the document, 0–1. */
  keywordCoverage: z.number().min(0).max(1),
  /** Matched / missing keyword breakdown for actionable feedback. */
  matchedKeywords: z.array(z.string()).default([]),
  missingKeywords: z.array(z.string()).default([]),
  /** Parseability flags an ATS cares about. */
  parseability: z
    .object({
      singleColumn: z.boolean().default(true),
      standardSections: z.boolean().default(true),
      noTables: z.boolean().default(true),
      noImages: z.boolean().default(true),
    })
    .default({}),
  warnings: z.array(z.string()).default([]),
});
export type AtsScore = z.infer<typeof AtsScoreSchema>;

/** Structured CV content the renderer turns into ATS-safe HTML/PDF. */
export const ResumeContentSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  sections: z.array(
    z.object({
      title: z.string(),
      items: z.array(
        z.object({
          heading: z.string().optional(),
          subheading: z.string().optional(),
          dateRange: z.string().optional(),
          bullets: z.array(z.string()).default([]),
        }),
      ),
    }),
  ),
  skills: z.array(z.string()).default([]),
});
export type ResumeContent = z.infer<typeof ResumeContentSchema>;

export const GeneratedDocumentSchema = z.object({
  id: z.string().uuid().optional(),
  kind: DocumentKind,
  /** Structured content (CV) or plain markdown body (cover letter). */
  resume: ResumeContentSchema.optional(),
  coverLetterBody: z.string().optional(),
  templateId: z.string().default("ats-clean"),
  atsScore: AtsScoreSchema.optional(),
  /** Storage reference to the rendered PDF, set after rendering. */
  pdfStorageKey: z.string().optional(),
  version: z.number().int().min(1).default(1),
});
export type GeneratedDocument = z.infer<typeof GeneratedDocumentSchema>;
