import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";
import type { ContactInfo, ResumeContent } from "@job-hunter/shared";
import { themeFor, type TemplateTheme } from "./templates";

// Don't hyphenate — avoids odd breaks like "Docker •-\nPython" in the skills row
// and mid-word splits anywhere. Keeps the CV clean and ATS-friendly.
Font.registerHyphenationCallback((word) => [word]);

/**
 * ATS-safe CV: single column, built-in Helvetica, real selectable text, standard
 * section headings, no tables/images/columns. The chosen template only varies
 * typography/spacing/accent — never the ATS-safe structure.
 */
function makeStyles(t: TemplateTheme) {
  return StyleSheet.create({
    page: { paddingVertical: t.pageMargin * 0.85, paddingHorizontal: t.pageMargin, fontSize: t.fontSize, fontFamily: "Helvetica", color: "#111827", lineHeight: 1.4 },
    name: { fontSize: t.fontSize * 2, fontFamily: "Helvetica-Bold", marginBottom: 2, color: t.nameAccent ? t.accent : "#111827" },
    headline: { fontSize: t.fontSize + 1, color: t.accent, marginBottom: 4 },
    contactRow: { fontSize: t.fontSize - 1, color: "#374151", marginBottom: t.itemGap + 4 },
    summary: { marginBottom: t.itemGap + 4, color: "#1f2937" },
    sectionTitle: { fontSize: t.fontSize + 1, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 1, color: t.accent, borderBottomWidth: 1, borderBottomColor: t.sectionRule, paddingBottom: 2, marginBottom: 6, marginTop: 6 },
    item: { marginBottom: t.itemGap },
    itemHeaderRow: { flexDirection: "row", justifyContent: "space-between" },
    itemHeading: { fontFamily: "Helvetica-Bold", fontSize: t.fontSize + 0.5 },
    itemSub: { fontSize: t.fontSize, color: "#374151" },
    itemDate: { fontSize: t.fontSize - 1, color: "#6b7280" },
    bullet: { flexDirection: "row", marginTop: 2 },
    bulletDot: { width: 10, fontSize: t.fontSize },
    bulletText: { flex: 1 },
    skills: { fontSize: t.fontSize },
  });
}

export function ResumeDocument({
  contact,
  resume,
  templateId,
}: {
  contact: ContactInfo;
  resume: ResumeContent;
  templateId?: string;
}) {
  const styles = makeStyles(themeFor(templateId));
  const contactLine = [contact.email, contact.phone, contact.location, contact.website, contact.linkedin, contact.github]
    .filter(Boolean)
    .join("  •  ");

  return (
    <Document title={`${contact.fullName} — CV`} author={contact.fullName}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.name}>{contact.fullName}</Text>
        <Text style={styles.headline}>{resume.headline}</Text>
        <Text style={styles.contactRow}>{contactLine}</Text>

        {resume.summary ? <Text style={styles.summary}>{resume.summary}</Text> : null}

        {resume.sections.map((section, si) => (
          <View key={si}>
            <Text style={styles.sectionTitle} minPresenceAhead={40}>{section.title}</Text>
            {section.items.map((item, ii) => (
              <View key={ii} style={styles.item} wrap={false}>
                {(item.heading || item.dateRange) && (
                  <View style={styles.itemHeaderRow}>
                    <Text style={styles.itemHeading}>{item.heading}</Text>
                    {item.dateRange ? <Text style={styles.itemDate}>{item.dateRange}</Text> : null}
                  </View>
                )}
                {item.subheading ? <Text style={styles.itemSub}>{item.subheading}</Text> : null}
                {item.bullets.map((b, bi) => (
                  <View key={bi} style={styles.bullet}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{b}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}

        {resume.skills.length > 0 && (
          <View>
            <Text style={styles.sectionTitle}>Skills</Text>
            <Text style={styles.skills}>{resume.skills.join("  •  ")}</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}
