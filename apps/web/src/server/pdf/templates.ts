/** CV template registry. All templates are ATS-safe (single column, real text). */
export interface CvTemplate {
  id: string;
  name: string;
  description: string;
  /** Short reason to help the user pick — surfaced as a suggestion. */
  bestFor: string;
}

export const CV_TEMPLATES: CvTemplate[] = [
  { id: "ats-clean", name: "ATS Clean", description: "Plain, classic, black-and-white.", bestFor: "Maximum ATS compatibility — large companies, strict parsers." },
  { id: "modern", name: "Modern", description: "Blue accent name & section rules.", bestFor: "Startups & design-aware teams — distinctive but still ATS-safe." },
  { id: "compact", name: "Compact", description: "Tighter spacing, smaller type.", bestFor: "Senior CVs with lots of experience that must fit one page." },
];

export const DEFAULT_TEMPLATE = "ats-clean";

export function isTemplate(id: string): boolean {
  return CV_TEMPLATES.some((t) => t.id === id);
}

/** Per-template render knobs shared by the PDF and LaTeX renderers. */
export interface TemplateTheme {
  fontSize: number;
  pageMargin: number;
  accent: string; // hex; "#111827" = no color
  nameAccent: boolean;
  sectionRule: string; // hex
  itemGap: number;
}

const THEMES: Record<string, TemplateTheme> = {
  "ats-clean": { fontSize: 10, pageMargin: 48, accent: "#111827", nameAccent: false, sectionRule: "#d1d5db", itemGap: 8 },
  modern: { fontSize: 10, pageMargin: 48, accent: "#0369A1", nameAccent: true, sectionRule: "#0369A1", itemGap: 8 },
  compact: { fontSize: 9, pageMargin: 36, accent: "#111827", nameAccent: false, sectionRule: "#9ca3af", itemGap: 5 },
};

export function themeFor(templateId: string | undefined): TemplateTheme {
  return THEMES[templateId ?? DEFAULT_TEMPLATE] ?? THEMES[DEFAULT_TEMPLATE]!;
}
