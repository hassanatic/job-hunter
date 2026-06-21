import { z } from "zod";
import { EmploymentType, JobSource, SeniorityLevel, WorkArrangement } from "./enums";

/** Requirements extracted from a job description by the AI JD parser. */
export const ParsedRequirementsSchema = z.object({
  /** Hard skills the posting explicitly requires. */
  requiredSkills: z.array(z.string()).default([]),
  /** Nice-to-have / preferred skills. */
  preferredSkills: z.array(z.string()).default([]),
  /** Minimum years of experience the posting asks for (null if unstated). */
  minYearsExperience: z.number().min(0).max(50).nullable().default(null),
  seniority: SeniorityLevel.nullable().default(null),
  /** Keyword set an ATS is likely to scan for — drives keyword coverage scoring. */
  atsKeywords: z.array(z.string()).default([]),
  responsibilities: z.array(z.string()).default([]),
  /** Tech families implied by the role, e.g. ["python","ml","aws"]. */
  techStack: z.array(z.string()).default([]),
  employmentType: EmploymentType.nullable().default(null),
  workArrangement: WorkArrangement.nullable().default(null),
  /**
   * True once the REAL AI has analyzed this JD + scored fit against the CV.
   * Jobs imported via bulk discovery start unset (fast heuristic parse) and are
   * upgraded to `true` by the background enrichment pass. Drives the
   * "preliminary vs analyzed" UI marker. Stored in jsonb — no migration needed.
   */
  analyzed: z.boolean().optional(),
});
export type ParsedRequirements = z.infer<typeof ParsedRequirementsSchema>;

export const JobSchema = z.object({
  id: z.string().uuid().optional(),
  source: JobSource.default("manual"),
  sourceUrl: z.string().url().optional(),
  company: z.string().min(1),
  title: z.string().min(1),
  location: z.string().optional(),
  workArrangement: WorkArrangement.optional(),
  /** Raw, unmodified JD text. */
  descriptionRaw: z.string().min(1),
  parsedRequirements: ParsedRequirementsSchema.optional(),
  /** 0–100 match score vs the user's profile. */
  fitScore: z.number().min(0).max(100).optional(),
  salaryText: z.string().optional(),
  postedAt: z.string().optional(),
});
export type Job = z.infer<typeof JobSchema>;

/** Input to create a job — either paste a URL to scrape or paste raw JD text. */
export const CreateJobInputSchema = z
  .object({
    sourceUrl: z.string().url().optional(),
    descriptionRaw: z.string().optional(),
    company: z.string().optional(),
    title: z.string().optional(),
  })
  .refine((v) => Boolean(v.sourceUrl || v.descriptionRaw), {
    message: "Provide a job URL or paste the job description.",
  });
export type CreateJobInput = z.infer<typeof CreateJobInputSchema>;
