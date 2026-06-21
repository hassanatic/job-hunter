import { hostname } from "node:os";
import { workerConfig } from "./config.js";

interface StatusResponse {
  ok?: boolean;
  user?: string;
  error?: string;
}

/**
 * Tell the web app whether LinkedIn is connected via this worker's persistent
 * profile. The web app stores a cookie-less marker (mode = persistent-profile)
 * that gates the "Find jobs" / "Auto-apply" buttons. Secured by the shared
 * secret. Set LINKEDIN_USER_EMAIL to disambiguate when several users exist.
 */
export async function reportLinkedInStatus(connected: boolean): Promise<StatusResponse> {
  const res = await fetch(`${workerConfig.webApiUrl}/api/worker/linkedin/status`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${workerConfig.workerSharedSecret}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      connected,
      host: hostname(),
      email: process.env.LINKEDIN_USER_EMAIL?.trim() || undefined,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as StatusResponse;
  if (!res.ok) throw new Error(body.error || `status → ${res.status}`);
  return body;
}
