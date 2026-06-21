import type { ContactInfo, ResumeContent } from "@job-hunter/shared";
import { themeFor } from "./templates";

/** Escape LaTeX special characters in user text. */
function esc(s: string | undefined): string {
  if (!s) return "";
  return s
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

/**
 * Render a CV as self-contained LaTeX (article class + only standard packages:
 * geometry, enumitem, hyperref) so it compiles anywhere — Overleaf or local
 * TeX Live — with no exotic dependencies. ATS isn't relevant for .tex, so this
 * is the "pretty, editable source" export the user asked for.
 */
export function resumeToLatex(contact: ContactInfo, resume: ResumeContent, templateId?: string): string {
  const theme = themeFor(templateId);
  const accentHex = theme.accent.replace("#", "").toUpperCase();
  const ruleHex = theme.sectionRule.replace("#", "").toUpperCase();
  const nameColor = theme.nameAccent ? "\\color{accent}" : "";
  const contactLine = [contact.email, contact.phone, contact.location, contact.website, contact.linkedin, contact.github]
    .filter(Boolean)
    .map((v) => esc(v))
    .join(" \\textbullet{} ");

  const section = (title: string, body: string) =>
    `\\cvsection{${esc(title)}}\n${body}\n`;

  const itemBlock = (it: ResumeContent["sections"][number]["items"][number]) => {
    const header =
      it.heading || it.dateRange
        ? `\\noindent\\textbf{${esc(it.heading)}}${it.dateRange ? ` \\hfill {\\small ${esc(it.dateRange)}}` : ""}\\\\\n`
        : "";
    const sub = it.subheading ? `\\textit{${esc(it.subheading)}}\\\\\n` : "";
    const bullets = it.bullets.length
      ? `\\begin{itemize}\n${it.bullets.map((b) => `  \\item ${esc(b)}`).join("\n")}\n\\end{itemize}\n`
      : "";
    return `${header}${sub}${bullets}\\vspace{4pt}\n`;
  };

  const sections = resume.sections
    .map((s) => section(s.title, s.items.map(itemBlock).join("")))
    .join("\n");

  const skills = resume.skills.length
    ? section("Skills", resume.skills.map(esc).join("  \\textbullet{}  ")) // escape each skill, THEN join with the raw separator
    : "";

  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=1.6cm]{geometry}
\\usepackage{enumitem}
\\usepackage{xcolor}
\\usepackage[hidelinks]{hyperref}
\\definecolor{accent}{HTML}{${accentHex}}
\\definecolor{rule}{HTML}{${ruleHex}}
\\setlist[itemize]{leftmargin=1.2em,itemsep=1pt,topsep=2pt}
\\newcommand{\\cvsection}[1]{\\vspace{6pt}\\noindent{\\large\\bfseries\\color{accent} #1}\\par\\vspace{-6pt}{\\color{rule}\\rule{\\linewidth}{0.6pt}}\\vspace{3pt}\\par}
\\setlength{\\parindent}{0pt}
\\pagestyle{empty}
\\begin{document}

{${nameColor}\\Huge \\textbf{${esc(contact.fullName)}}}\\\\[2pt]
{\\large ${esc(resume.headline)}}\\\\[3pt]
{\\small ${contactLine}}\\\\[6pt]

${esc(resume.summary)}

${sections}
${skills}
\\end{document}
`;
}
