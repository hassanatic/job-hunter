interface Prefs {
  tracks?: { label: string; enabled: boolean }[];
  locations?: string[];
}

export interface DiscoveredJob {
  title: string;
  company: string;
  location?: string;
  sourceUrl?: string;
  descriptionRaw: string;
}

/** Dry-run sample jobs (so the full discovery → import pipeline is testable without hitting LinkedIn). */
export function sampleJobs(preferences: Prefs): DiscoveredJob[] {
  const loc = preferences?.locations?.[0] ?? "Remote";
  return [
    {
      title: "Senior Backend Engineer (Go)",
      company: "Wolt",
      location: loc,
      sourceUrl: "https://www.linkedin.com/jobs/view/sample-1",
      descriptionRaw:
        "Senior Backend Engineer. 5+ years with Go, distributed systems, Kubernetes, PostgreSQL, and gRPC. Build high-scale services powering millions of orders.",
    },
    {
      title: "Full-Stack Engineer",
      company: "Supercell",
      location: loc,
      sourceUrl: "https://www.linkedin.com/jobs/view/sample-2",
      descriptionRaw:
        "Full-Stack Engineer. Node.js, React, TypeScript, AWS. 3+ years shipping product features end to end in a fast-moving team.",
    },
    {
      title: "Platform Engineer",
      company: "RELEX Solutions",
      location: loc,
      sourceUrl: "https://www.linkedin.com/jobs/view/sample-3",
      descriptionRaw:
        "Platform Engineer. Go, Docker, Kubernetes, CI/CD, observability (Prometheus, Grafana). 4+ years building reliable infrastructure.",
    },
  ];
}
