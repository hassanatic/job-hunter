import "server-only";
import {
  ApplicationAnswerOutputSchema,
  CoverLetterOutputSchema,
  FitScoreOutputSchema,
  JdParseOutputSchema,
  MasterProfileSchema,
  OutreachDraftOutputSchema,
  TailorCvOutputSchema,
  DEFAULT_STRETCH_POLICY,
  type ApplicationAnswerOutput,
  type AtsScore,
  type CoverLetterOutput,
  type FitScoreOutput,
  type JdParseOutput,
  type MasterProfile,
  type OutreachDraftOutput,
  type ParsedRequirements,
  type StretchPolicy,
  type TailorCvOutput,
} from "@job-hunter/shared";
import { completeJSON } from "./client";
import { resolveUserAi } from "./resolve";
import {
  applicationAnswerPrompt,
  coverLetterPrompt,
  fitScorePrompt,
  jdParsePrompt,
  outreachPrompt,
  profileExtractPrompt,
  tailorCvPrompt,
} from "./prompts";
import {
  mockApplicationAnswer,
  mockCoverLetter,
  mockExtractProfile,
  mockFitScore,
  mockOutreach,
  mockParseJd,
  mockTailorCv,
} from "./mock";
import { scoreAts } from "./ats";

/**
 * High-level AI engine. Each call resolves the credential for the CURRENT user
 * (their own Claude key/sub, else a global env key, else mock). So every user's
 * generations run on their own account, and demo mode still works offline.
 */

/** Parse an uploaded CV's text into a structured master profile. */
export async function extractProfileFromText(cvText: string): Promise<MasterProfile> {
  const ai = await resolveUserAi();
  if (ai.mode === "mock") return mockExtractProfile(cvText);
  const { system, prompt } = profileExtractPrompt(cvText);
  return completeJSON(MasterProfileSchema, { system, prompt, tier: "smart", maxTokens: 6000 }, ai);
}

export async function parseJobDescription(
  descriptionRaw: string,
  opts: { sourceUrl?: string; company?: string; title?: string } = {},
): Promise<JdParseOutput> {
  const ai = await resolveUserAi();
  if (ai.mode === "mock") return mockParseJd(descriptionRaw, opts.company, opts.title);
  const { system, prompt } = jdParsePrompt(descriptionRaw, opts.sourceUrl);
  return completeJSON(JdParseOutputSchema, { system, prompt, tier: "fast" }, ai);
}

export async function scoreFit(
  profile: MasterProfile,
  requirements: ParsedRequirements,
): Promise<FitScoreOutput> {
  const ai = await resolveUserAi();
  if (ai.mode === "mock") return mockFitScore(profile, requirements);
  const { system, prompt } = fitScorePrompt(profile, requirements);
  return completeJSON(FitScoreOutputSchema, { system, prompt, tier: "fast" }, ai);
}

export interface TailorResult extends TailorCvOutput {
  atsScore: AtsScore;
}

export async function tailorCv(
  profile: MasterProfile,
  requirements: ParsedRequirements,
  policy: StretchPolicy = DEFAULT_STRETCH_POLICY,
): Promise<TailorResult> {
  const ai = await resolveUserAi();
  const out =
    ai.mode !== "mock"
      ? await completeJSON(TailorCvOutputSchema, { ...tailorCvPrompt(profile, requirements, policy), tier: "max", maxTokens: 6000 }, ai)
      : mockTailorCv(profile, requirements, policy);
  const atsScore = scoreAts(out.resume, requirements);
  return { ...out, atsScore };
}

/**
 * Strip the AI tells our prompts already discourage — em/en dashes most of all
 * (the model often ignores the instruction). Belt-and-suspenders so generated
 * prose reads like a person wrote it.
 */
export function humanizeProse(s: string): string {
  return s
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2") // numeric ranges → hyphen
    .replace(/\s*—\s*/g, ", ") // em dash → comma
    .replace(/\s*–\s*/g, ", ") // en dash → comma
    .replace(/ ,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*\./g, ".");
}

export async function generateCoverLetter(
  profile: MasterProfile,
  requirements: ParsedRequirements,
  company: string,
  title: string,
): Promise<CoverLetterOutput> {
  const ai = await resolveUserAi();
  const out =
    ai.mode === "mock"
      ? mockCoverLetter(profile, requirements, company, title)
      : await completeJSON(CoverLetterOutputSchema, { ...coverLetterPrompt(profile, requirements, company, title), tier: "max" }, ai);
  return { ...out, body: humanizeProse(out.body) };
}

export async function answerApplicationQuestion(
  profile: MasterProfile,
  question: string,
  field: { type: string; options?: string[] },
  context?: { company?: string; title?: string },
): Promise<ApplicationAnswerOutput> {
  const ai = await resolveUserAi();
  if (ai.mode === "mock") return mockApplicationAnswer(profile, question, field);
  const { system, prompt } = applicationAnswerPrompt(profile, question, field, context);
  return completeJSON(ApplicationAnswerOutputSchema, { system, prompt, tier: "fast" }, ai);
}

export async function draftOutreach(
  profile: MasterProfile,
  role: string,
  company: string,
  title: string,
): Promise<OutreachDraftOutput> {
  const ai = await resolveUserAi();
  const out =
    ai.mode === "mock"
      ? mockOutreach(profile, role, company, title)
      : await completeJSON(OutreachDraftOutputSchema, { ...outreachPrompt(profile, role, company, title), tier: "max" }, ai);
  return { ...out, connectionNote: humanizeProse(out.connectionNote), followUpMessage: humanizeProse(out.followUpMessage) };
}
