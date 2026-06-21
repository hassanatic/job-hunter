import { z } from "zod";
import { SeniorityLevel } from "./enums";

/**
 * The "career graph" — the user's full, structured, TRUTHFUL source of record.
 * The tailoring engine selects and re-emphasizes from this; it is never the
 * place where claims are stretched (that happens per-application, recorded in
 * the claims ledger).
 */

export const SkillSchema = z.object({
  name: z.string().min(1),
  /** Free-form family grouping, e.g. "frontend", "backend", "ai/ml", "devops". */
  category: z.string().optional(),
  /** Self-rated 1–5; used for ordering and honest matching. */
  proficiency: z.number().int().min(1).max(5).optional(),
  yearsOfExperience: z.number().min(0).max(50).optional(),
  /** Adjacent families this skill can credibly "stretch" toward when matching. */
  adjacentTo: z.array(z.string()).default([]),
});
export type Skill = z.infer<typeof SkillSchema>;

export const AchievementSchema = z.object({
  text: z.string().min(1),
  /** Optional quantified metric, e.g. "reduced p95 latency 38%". */
  metric: z.string().optional(),
  skills: z.array(z.string()).default([]),
});
export type Achievement = z.infer<typeof AchievementSchema>;

export const ExperienceSchema = z.object({
  id: z.string().uuid().optional(),
  company: z.string().min(1),
  title: z.string().min(1),
  seniority: SeniorityLevel.optional(),
  location: z.string().optional(),
  startDate: z.string().default(""), // ISO yyyy-mm; lenient so messy CVs still import
  endDate: z.string().nullable().default(null), // null = present
  summary: z.string().optional(),
  achievements: z.array(AchievementSchema).default([]),
  skills: z.array(z.string()).default([]),
  domain: z.array(z.string()).default([]), // e.g. ["fintech", "saas"]
});
export type Experience = z.infer<typeof ExperienceSchema>;

export const ProjectSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  description: z.string().min(1),
  url: z.string().optional(),
  repoUrl: z.string().optional(),
  highlights: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  domain: z.array(z.string()).default([]),
  /** Roles/tracks this project showcases — used to surface per job, e.g. ["frontend","ai"]. */
  relevantFor: z.array(z.string()).default([]),
});
export type Project = z.infer<typeof ProjectSchema>;

export const EducationSchema = z.object({
  id: z.string().uuid().optional(),
  school: z.string().min(1),
  degree: z.string().optional(),
  field: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().nullable().default(null),
  notes: z.string().optional(),
});
export type Education = z.infer<typeof EducationSchema>;

export const CertificationSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  issuer: z.string().optional(),
  date: z.string().optional(),
  url: z.string().optional(),
});
export type Certification = z.infer<typeof CertificationSchema>;

export const ContactInfoSchema = z.object({
  fullName: z.string().min(1),
  headline: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  website: z.string().optional(),
  linkedin: z.string().optional(),
  github: z.string().optional(),
});
export type ContactInfo = z.infer<typeof ContactInfoSchema>;

export const MasterProfileSchema = z.object({
  contact: ContactInfoSchema,
  summary: z.string().optional(),
  /** True total professional years — the honest baseline the stretch policy bounds. */
  totalYearsExperience: z.number().min(0).max(60).default(0),
  experiences: z.array(ExperienceSchema).default([]),
  projects: z.array(ProjectSchema).default([]),
  skills: z.array(SkillSchema).default([]),
  education: z.array(EducationSchema).default([]),
  certifications: z.array(CertificationSchema).default([]),
});
export type MasterProfile = z.infer<typeof MasterProfileSchema>;
