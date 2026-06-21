import { z } from "zod";
import { ParsedRequirementsSchema } from "./job";
import { ClaimSchema, ResumeContentSchema } from "./document";

/**
 * Schemas for Claude structured outputs. Each AI call validates against one of
 * these, so the rest of the system always receives well-formed data (the model
 * retries on mismatch). One source of truth for prompt contracts.
 */

/** Output of the JD parser. */
export const JdParseOutputSchema = z.object({
  company: z.string(),
  title: z.string(),
  requirements: ParsedRequirementsSchema,
});
export type JdParseOutput = z.infer<typeof JdParseOutputSchema>;

/** Output of the fit scorer. */
export const FitScoreOutputSchema = z.object({
  fitScore: z.number().min(0).max(100),
  strengths: z.array(z.string()).default([]),
  gaps: z.array(z.string()).default([]),
  /** Skills the user can credibly claim via adjacency to close gaps. */
  stretchableSkills: z.array(z.string()).default([]),
});
export type FitScoreOutput = z.infer<typeof FitScoreOutputSchema>;

/** Output of the CV tailoring engine. */
export const TailorCvOutputSchema = z.object({
  resume: ResumeContentSchema,
  /** Every claim made, including stretches — written straight to the ledger. */
  claims: z.array(ClaimSchema).default([]),
  /** Short note on what was emphasized/adjusted, for the user's review. */
  tailoringNotes: z.string().optional(),
});
export type TailorCvOutput = z.infer<typeof TailorCvOutputSchema>;

/** Output of the cover-letter generator. */
export const CoverLetterOutputSchema = z.object({
  body: z.string(),
  tone: z.string().optional(),
});
export type CoverLetterOutput = z.infer<typeof CoverLetterOutputSchema>;

/** Output of the outreach message drafter. */
export const OutreachDraftOutputSchema = z.object({
  connectionNote: z.string().max(300),
  followUpMessage: z.string(),
});
export type OutreachDraftOutput = z.infer<typeof OutreachDraftOutputSchema>;

/**
 * Output of the application-question answerer. Given a form question (+ options)
 * and the candidate profile, Claude returns the best answer to fill. `confidence`
 * lets the worker skip low-confidence answers (→ human review) so we never submit
 * a guessed answer to a real employer.
 */
export const ApplicationAnswerOutputSchema = z.object({
  /** For selects/radios: the exact option text to choose. For text/number: the value to type. */
  answer: z.string(),
  confidence: z.number().min(0).max(1),
  /** Brief reason (for the audit trail / review UI). */
  reasoning: z.string().optional(),
});
export type ApplicationAnswerOutput = z.infer<typeof ApplicationAnswerOutputSchema>;
