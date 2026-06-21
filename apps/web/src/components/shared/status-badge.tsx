import type { ApplicationStatus, ContactStatus, OutcomeSignal } from "@job-hunter/shared";
import { Badge, type BadgeProps } from "@/components/ui/badge";

const STATUS_VARIANT: Record<ApplicationStatus, BadgeProps["variant"]> = {
  draft: "secondary",
  queued: "info",
  applied: "default",
  viewed: "info",
  replied: "success",
  screen: "success",
  interview: "success",
  offer: "success",
  rejected: "destructive",
  withdrawn: "secondary",
};

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Draft", queued: "Queued", applied: "Applied", viewed: "Viewed", replied: "Replied",
  screen: "Screen", interview: "Interview", offer: "Offer", rejected: "Rejected", withdrawn: "Withdrawn",
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

const OUTCOME: Record<OutcomeSignal, { variant: BadgeProps["variant"]; label: string }> = {
  pending: { variant: "secondary", label: "Pending" },
  positive: { variant: "success", label: "Positive" },
  negative: { variant: "destructive", label: "Negative" },
  neutral: { variant: "outline", label: "Neutral" },
};

export function OutcomeBadge({ outcome }: { outcome: OutcomeSignal }) {
  const o = OUTCOME[outcome];
  return <Badge variant={o.variant}>{o.label}</Badge>;
}

const CONTACT: Record<ContactStatus, { variant: BadgeProps["variant"]; label: string }> = {
  identified: { variant: "secondary", label: "Identified" },
  queued: { variant: "info", label: "Queued" },
  connection_sent: { variant: "info", label: "Request sent" },
  connected: { variant: "default", label: "Connected" },
  messaged: { variant: "default", label: "Messaged" },
  replied_positive: { variant: "success", label: "Replied 👍" },
  replied_negative: { variant: "destructive", label: "Replied 👎" },
  no_response: { variant: "outline", label: "No response" },
};

export function ContactStatusBadge({ status }: { status: ContactStatus }) {
  const c = CONTACT[status];
  return <Badge variant={c.variant}>{c.label}</Badge>;
}
