import { z } from "zod";
import { EmploymentType, SeniorityLevel, WorkArrangement } from "./enums";

/**
 * Job preferences. Stored as Zod-validated JSON so new options ship WITHOUT a
 * migration — the adaptive engine can propose new toggles/tracks over time.
 */

/** A user-toggleable "track" the system can target (and later propose new ones). */
export const JobTrackSchema = z.object({
  id: z.string(), // e.g. "backend-python", "frontend-react", "ai-ml"
  label: z.string(),
  enabled: z.boolean().default(true),
  /** True when the adaptive engine proposed this track from observed results. */
  suggested: z.boolean().default(false),
});
export type JobTrack = z.infer<typeof JobTrackSchema>;

export const PreferencesSchema = z.object({
  /** Seniority levels to target — the on/off toggles the user asked for. */
  seniority: z.array(SeniorityLevel).default(["mid", "senior"]),
  workArrangement: z.array(WorkArrangement).default(["remote", "hybrid"]),
  employmentType: z.array(EmploymentType).default(["full_time"]),
  locations: z.array(z.string()).default([]),
  minSalary: z.number().min(0).nullable().default(null),
  /** Tech/role tracks the user is open to; adaptive engine may add suggested ones. */
  tracks: z.array(JobTrackSchema).default([]),
  /** Companies / keywords to never apply to. */
  exclusions: z.array(z.string()).default([]),
  /** Conservative per-day automation caps (human-speed safety). */
  dailyCaps: z
    .object({
      applications: z.number().int().min(0).max(50).default(10),
      linkedinConnections: z.number().int().min(0).max(50).default(8),
      linkedinMessages: z.number().int().min(0).max(50).default(10),
    })
    .default({}),
  /** Working-hours window (user local) the worker is allowed to act within. */
  workingHours: z
    .object({
      timezone: z.string().default("UTC"),
      startHour: z.number().int().min(0).max(23).default(9),
      endHour: z.number().int().min(0).max(23).default(18),
      daysOfWeek: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5]),
    })
    .default({}),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = PreferencesSchema.parse({});

/** A proposed preference change surfaced by the learning loop, pending user decision. */
export const PreferenceSuggestionSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["enable_track", "enable_seniority", "adjust_cap", "add_exclusion"]),
  label: z.string(),
  rationale: z.string(),
  /** The patch to apply to Preferences if accepted. */
  patch: z.record(z.unknown()),
  status: z.enum(["pending", "accepted", "rejected"]).default("pending"),
});
export type PreferenceSuggestion = z.infer<typeof PreferenceSuggestionSchema>;
