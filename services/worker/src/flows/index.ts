import type { FlowRegistry } from "./types.js";
import { applyCompanySite } from "./apply-company-site.js";
import { linkedinConnect, linkedinEasyApply, linkedinMessage } from "./linkedin.js";

/** Map task types → handlers. Add a new automation = implement a Flow + register it. */
export const flows: FlowRegistry = {
  apply_company_site: applyCompanySite,
  linkedin_easy_apply: linkedinEasyApply,
  linkedin_connect: linkedinConnect,
  linkedin_message: linkedinMessage,
};

/** Which tasks are paced by the human-speed scheduler (vs the limit-aware one). */
export const HUMAN_SPEED_TASKS = new Set(["linkedin_connect", "linkedin_message"]);
