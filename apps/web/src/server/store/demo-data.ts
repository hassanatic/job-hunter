import { DEFAULT_PREFERENCES, DEFAULT_STRETCH_POLICY, MasterProfileSchema, type MasterProfile } from "@job-hunter/shared";
import type { DemoState } from "./types";

/** Build a rich, realistic demo dataset so the product looks alive with zero setup. */
export function buildDemoState(): DemoState {
  const now = new Date();
  const iso = (d: Date) => d.toISOString();
  const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86_400_000));
  const daysFromNow = (n: number) => iso(new Date(now.getTime() + n * 86_400_000));
  const hoursFromNow = (n: number) => iso(new Date(now.getTime() + n * 3_600_000));

  const profile: MasterProfile = MasterProfileSchema.parse({
    contact: {
      fullName: "Hassan Abdullah",
      headline: "Full-Stack & AI Engineer",
      email: "habdullah.code@gmail.com",
      location: "Remote",
      github: "github.com/hassan",
      linkedin: "linkedin.com/in/hassan",
    },
    summary:
      "Full-stack engineer who ships across the stack — React/Next.js front ends, Node and Python services, and applied AI features. Comfortable from prototype to production.",
    totalYearsExperience: 3,
    experiences: [
      {
        company: "Nimbus Labs",
        title: "Software Engineer",
        seniority: "mid",
        location: "Remote",
        startDate: "2023-02",
        endDate: null,
        summary: "Built customer-facing web apps and internal AI tooling.",
        achievements: [
          { text: "Shipped a Next.js dashboard that cut support resolution time by 28%.", metric: "-28% resolution time" },
          { text: "Built a Python/FastAPI service powering an LLM-based document classifier in production." },
          { text: "Introduced CI checks that reduced regressions by 40%.", metric: "-40% regressions" },
        ],
        skills: ["TypeScript", "React", "Next.js", "Node.js", "Python", "FastAPI", "PostgreSQL", "AWS"],
        domain: ["saas", "ai"],
      },
      {
        company: "Bytewave",
        title: "Junior Developer",
        seniority: "junior",
        location: "Remote",
        startDate: "2021-06",
        endDate: "2023-01",
        summary: "Full-stack feature development on a Laravel + Vue product.",
        achievements: [
          { text: "Delivered a payments module handling 10k+ monthly transactions." },
          { text: "Optimized MySQL queries, improving p95 latency by 35%.", metric: "-35% p95" },
        ],
        skills: ["PHP", "Laravel", "Vue", "MySQL", "JavaScript"],
        domain: ["fintech"],
      },
    ],
    projects: [
      {
        name: "Resume Tailor",
        description: "An AI tool that rewrites resumes to match a job's keywords using Claude.",
        repoUrl: "https://github.com/hassan/resume-tailor",
        highlights: ["LLM prompt pipeline", "ATS keyword scoring"],
        skills: ["TypeScript", "Next.js", "LLM", "Anthropic"],
        domain: ["ai"],
        relevantFor: ["frontend", "ai", "fullstack"],
      },
      {
        name: "RealtimeBoard",
        description: "A collaborative whiteboard with WebSocket sync and CRDT conflict resolution.",
        highlights: ["WebSockets", "CRDT", "1k concurrent users"],
        skills: ["Node.js", "WebSockets", "Redis", "React"],
        domain: ["saas"],
        relevantFor: ["backend", "fullstack"],
      },
      {
        name: "VisionSort",
        description: "An image classification pipeline using PyTorch deployed on AWS Lambda.",
        highlights: ["PyTorch", "Computer vision", "Serverless inference"],
        skills: ["Python", "PyTorch", "AWS", "ML"],
        domain: ["ai", "ml"],
        relevantFor: ["ai", "ml", "backend"],
      },
    ],
    skills: [
      { name: "TypeScript", category: "frontend", proficiency: 5, yearsOfExperience: 3, adjacentTo: ["JavaScript"] },
      { name: "React", category: "frontend", proficiency: 5, yearsOfExperience: 3, adjacentTo: ["Next.js", "Vue", "Angular"] },
      { name: "Next.js", category: "frontend", proficiency: 5, yearsOfExperience: 3, adjacentTo: ["React"] },
      { name: "Node.js", category: "backend", proficiency: 4, yearsOfExperience: 3, adjacentTo: ["Express", "NestJS"] },
      { name: "Python", category: "backend", proficiency: 4, yearsOfExperience: 3, adjacentTo: ["FastAPI", "Django", "Flask"] },
      { name: "FastAPI", category: "backend", proficiency: 4, yearsOfExperience: 2, adjacentTo: ["Django", "Flask"] },
      { name: "PostgreSQL", category: "data", proficiency: 4, yearsOfExperience: 3, adjacentTo: ["MySQL"] },
      { name: "AWS", category: "devops", proficiency: 3, yearsOfExperience: 2, adjacentTo: ["GCP", "Azure"] },
      { name: "Docker", category: "devops", proficiency: 3, yearsOfExperience: 2, adjacentTo: ["Kubernetes"] },
      { name: "PyTorch", category: "ai/ml", proficiency: 3, yearsOfExperience: 1, adjacentTo: ["TensorFlow", "ML"] },
      { name: "Laravel", category: "backend", proficiency: 3, yearsOfExperience: 2, adjacentTo: ["PHP"] },
      { name: "Vue", category: "frontend", proficiency: 3, yearsOfExperience: 2, adjacentTo: ["React"] },
    ],
    education: [
      { school: "National University", degree: "BSc", field: "Computer Science", startDate: "2017-09", endDate: "2021-06" },
    ],
    certifications: [{ name: "AWS Certified Developer – Associate", issuer: "Amazon", date: "2024-03" }],
  });

  const companies: DemoState["companies"] = [
    { id: "cmp_stripe", name: "Stripe", website: "stripe.com" },
    { id: "cmp_vercel", name: "Vercel", website: "vercel.com" },
    { id: "cmp_openai", name: "Aurora AI", website: "aurora.ai" },
    { id: "cmp_shopify", name: "Shopify", website: "shopify.com" },
    { id: "cmp_datadog", name: "Datadog", website: "datadoghq.com" },
  ];

  const jobs: DemoState["jobs"] = [
    {
      id: "job_1", companyId: "cmp_vercel", source: "linkedin", company: "Vercel", title: "Senior Frontend Engineer",
      location: "Remote", workArrangement: "remote", createdAt: daysAgo(9),
      descriptionRaw: "Senior Frontend Engineer. 5+ years building React/Next.js apps. TypeScript, performance, design systems.",
      parsedRequirements: {
        requiredSkills: ["React", "Next.js", "TypeScript"], preferredSkills: ["Design Systems", "Performance"],
        minYearsExperience: 5, seniority: "senior", atsKeywords: ["React", "Next.js", "TypeScript", "performance", "design systems"],
        responsibilities: ["Own the component library", "Drive performance"], techStack: ["React", "Next.js", "TypeScript"],
        employmentType: "full_time", workArrangement: "remote",
      },
      fitScore: 88,
    },
    {
      id: "job_2", companyId: "cmp_openai", source: "company_site", company: "Aurora AI", title: "ML Engineer",
      location: "Remote", workArrangement: "remote", createdAt: daysAgo(7),
      descriptionRaw: "ML Engineer. 4+ years. Python, PyTorch, model deployment, AWS. NLP/LLM experience a plus.",
      parsedRequirements: {
        requiredSkills: ["Python", "PyTorch", "AWS"], preferredSkills: ["NLP", "LLM"],
        minYearsExperience: 4, seniority: "mid", atsKeywords: ["Python", "PyTorch", "AWS", "ML", "NLP", "LLM"],
        responsibilities: ["Train and deploy models", "Build inference pipelines"], techStack: ["Python", "PyTorch", "AWS", "ML"],
        employmentType: "full_time", workArrangement: "remote",
      },
      fitScore: 74,
    },
    {
      id: "job_3", companyId: "cmp_stripe", source: "linkedin", company: "Stripe", title: "Full-Stack Engineer",
      location: "Hybrid", workArrangement: "hybrid", createdAt: daysAgo(5),
      descriptionRaw: "Full-Stack Engineer. Node.js, React, PostgreSQL. 3+ years. Payments domain experience valued.",
      parsedRequirements: {
        requiredSkills: ["Node.js", "React", "PostgreSQL"], preferredSkills: ["Payments"],
        minYearsExperience: 3, seniority: "mid", atsKeywords: ["Node.js", "React", "PostgreSQL", "payments", "REST"],
        responsibilities: ["Build payment flows", "Ship full-stack features"], techStack: ["Node.js", "React", "PostgreSQL"],
        employmentType: "full_time", workArrangement: "hybrid",
      },
      fitScore: 91,
    },
    {
      id: "job_4", companyId: "cmp_shopify", source: "company_site", company: "Shopify", title: "Backend Engineer (Python)",
      location: "Remote", workArrangement: "remote", createdAt: daysAgo(3),
      descriptionRaw: "Backend Engineer. Python, FastAPI, PostgreSQL, microservices. 3+ years.",
      parsedRequirements: {
        requiredSkills: ["Python", "FastAPI", "PostgreSQL"], preferredSkills: ["Microservices", "Docker"],
        minYearsExperience: 3, seniority: "mid", atsKeywords: ["Python", "FastAPI", "PostgreSQL", "microservices", "Docker"],
        responsibilities: ["Design APIs", "Scale services"], techStack: ["Python", "FastAPI", "PostgreSQL"],
        employmentType: "full_time", workArrangement: "remote",
      },
      fitScore: 85,
    },
    {
      id: "job_5", companyId: "cmp_datadog", source: "linkedin", company: "Datadog", title: "Frontend Engineer",
      location: "Remote", workArrangement: "remote", createdAt: daysAgo(2),
      descriptionRaw: "Frontend Engineer. React, TypeScript, data visualization. 2+ years.",
      parsedRequirements: {
        requiredSkills: ["React", "TypeScript"], preferredSkills: ["D3", "Data Visualization"],
        minYearsExperience: 2, seniority: "mid", atsKeywords: ["React", "TypeScript", "data visualization", "D3"],
        responsibilities: ["Build dashboards", "Visualize metrics"], techStack: ["React", "TypeScript"],
        employmentType: "full_time", workArrangement: "remote",
      },
      fitScore: 82,
    },
  ];

  const documents: DemoState["documents"] = [
    {
      id: "doc_cv_1", jobId: "job_3", kind: "cv", templateId: "ats-clean", version: 1, createdAt: daysAgo(5),
      atsScore: 92,
      resume: { headline: "Full-Stack Engineer", summary: "Full-stack engineer with 3+ years across Node.js, React, and PostgreSQL.", sections: [], skills: ["Node.js", "React", "PostgreSQL", "TypeScript"] },
    },
    {
      id: "doc_cl_1", jobId: "job_3", kind: "cover_letter", templateId: "ats-clean", version: 1, createdAt: daysAgo(5),
      coverLetterBody: "Dear Stripe Hiring Team, I'm excited to apply for the Full-Stack Engineer role...",
    },
  ];

  const applications: DemoState["applications"] = [
    {
      id: "app_1", jobId: "job_3", companyId: "cmp_stripe", status: "interview", channel: "linkedin_easy_apply", outcome: "positive",
      cvDocumentId: "doc_cv_1", coverLetterDocumentId: "doc_cl_1", claimsSnapshot: [], appliedAt: daysAgo(5), lastActivityAt: daysAgo(1), createdAt: daysAgo(5),
      timeline: [
        { at: daysAgo(5), type: "applied", message: "Applied via LinkedIn Easy Apply" },
        { at: daysAgo(3), type: "viewed", message: "Application viewed by recruiter" },
        { at: daysAgo(2), type: "replied", message: "Recruiter replied — scheduling a screen" },
        { at: daysAgo(1), type: "interview", message: "Interview scheduled" },
      ],
    },
    {
      id: "app_2", jobId: "job_1", companyId: "cmp_vercel", status: "applied", channel: "company_site", outcome: "pending",
      claimsSnapshot: [{ type: "years_experience", value: "5", baseline: "3", isStretch: true, rationale: "Matched 5+ requirement within policy." }],
      appliedAt: daysAgo(4), lastActivityAt: daysAgo(4), createdAt: daysAgo(4),
      timeline: [{ at: daysAgo(4), type: "applied", message: "Applied via company site" }],
    },
    {
      id: "app_3", jobId: "job_4", companyId: "cmp_shopify", status: "replied", channel: "company_site", outcome: "positive",
      claimsSnapshot: [], appliedAt: daysAgo(3), lastActivityAt: hoursFromNow(-6), createdAt: daysAgo(3),
      timeline: [
        { at: daysAgo(3), type: "applied", message: "Applied via company site" },
        { at: hoursFromNow(-6), type: "replied", message: "Hiring manager requested a call" },
      ],
    },
    {
      id: "app_4", jobId: "job_2", companyId: "cmp_openai", status: "rejected", channel: "company_site", outcome: "negative",
      claimsSnapshot: [], appliedAt: daysAgo(6), lastActivityAt: daysAgo(2), createdAt: daysAgo(6),
      timeline: [
        { at: daysAgo(6), type: "applied", message: "Applied via company site" },
        { at: daysAgo(2), type: "rejected", message: "Not moving forward" },
      ],
    },
    {
      id: "app_5", jobId: "job_5", companyId: "cmp_datadog", status: "queued", channel: "linkedin_easy_apply", outcome: "pending",
      claimsSnapshot: [], appliedAt: null, lastActivityAt: daysAgo(1), createdAt: daysAgo(1),
      timeline: [{ at: daysAgo(1), type: "queued", message: "Documents ready — queued for human-speed apply" }],
    },
  ];

  const contacts: DemoState["contacts"] = [
    { id: "ct_1", companyId: "cmp_stripe", name: "Priya Patel", role: "Engineering Manager", status: "replied_positive", lastTouchedAt: daysAgo(2), profileUrl: "linkedin.com/in/priya" },
    { id: "ct_2", companyId: "cmp_vercel", name: "Marcus Lee", role: "Senior Recruiter", status: "connected", lastTouchedAt: daysAgo(3), profileUrl: "linkedin.com/in/marcus" },
    { id: "ct_3", companyId: "cmp_shopify", name: "Dana Kim", role: "Staff Engineer", status: "connection_sent", lastTouchedAt: daysAgo(1), profileUrl: "linkedin.com/in/dana" },
    { id: "ct_4", companyId: "cmp_datadog", name: "Sam Rivera", role: "Recruiter", status: "no_response", lastTouchedAt: daysAgo(5), profileUrl: "linkedin.com/in/sam" },
  ];

  const interviews: DemoState["interviews"] = [
    { id: "iv_1", applicationId: "app_1", company: "Stripe", title: "Full-Stack Engineer", scheduledAt: daysFromNow(2), reminders: [60, 1440], prepNotes: "System design + payments domain. Review idempotency keys." },
    { id: "iv_2", applicationId: "app_3", company: "Shopify", title: "Backend Engineer (Python)", scheduledAt: daysFromNow(5), reminders: [60], prepNotes: "FastAPI internals, async patterns." },
  ];

  const suggestions: DemoState["suggestions"] = [
    { kind: "enable_track", label: "Add a 'Backend (Python)' track", rationale: "Your Python/FastAPI applications reply 2.3× more than frontend ones.", patch: { tracks: [{ id: "backend-python", label: "Backend (Python)", enabled: true, suggested: true }] }, status: "pending" },
    { kind: "adjust_cap", label: "Raise LinkedIn connections to 12/day", rationale: "No checkpoints in 14 days at 8/day — headroom to scale outreach safely.", patch: { dailyCaps: { linkedinConnections: 12 } }, status: "pending" },
  ];

  const events: DemoState["events"] = [
    { id: "ev_1", applicationId: "app_1", type: "outcome", features: { channel: "linkedin_easy_apply", track: "fullstack", seniorityClaimed: "mid", outcome: "positive" }, occurredAt: daysAgo(2) },
    { id: "ev_2", applicationId: "app_3", type: "outcome", features: { channel: "company_site", track: "backend-python", seniorityClaimed: "mid", outcome: "positive" }, occurredAt: daysAgo(1) },
    { id: "ev_3", applicationId: "app_4", type: "outcome", features: { channel: "company_site", track: "ai-ml", seniorityClaimed: "mid", outcome: "negative" }, occurredAt: daysAgo(2) },
    { id: "ev_4", applicationId: "app_2", type: "outcome", features: { channel: "company_site", track: "frontend", seniorityClaimed: "senior", outcome: "pending" }, occurredAt: daysAgo(4) },
  ];

  return {
    userId: "user_demo",
    profile,
    preferences: {
      ...DEFAULT_PREFERENCES,
      seniority: ["junior", "mid", "senior"],
      tracks: [
        { id: "frontend", label: "Frontend (React)", enabled: true, suggested: false },
        { id: "fullstack", label: "Full-Stack (Node)", enabled: true, suggested: false },
        { id: "backend-python", label: "Backend (Python)", enabled: true, suggested: false },
        { id: "ai-ml", label: "AI / ML", enabled: false, suggested: false },
      ],
      locations: ["Remote"],
    },
    stretchPolicy: { ...DEFAULT_STRETCH_POLICY, maxYearsStretch: 2 },
    companies,
    jobs,
    documents,
    applications,
    contacts,
    interviews,
    ledger: [
      { id: "cl_1", companyId: "cmp_vercel", applicationId: "app_2", claim: { type: "years_experience", value: "5", baseline: "3", isStretch: true, rationale: "Matched 5+ requirement." }, createdAt: daysAgo(4) },
    ],
    suggestions,
    events,
  };
}
