import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { ContactInfo } from "@job-hunter/shared";

const styles = StyleSheet.create({
  page: { paddingVertical: 48, paddingHorizontal: 56, fontSize: 11, fontFamily: "Helvetica", color: "#111827", lineHeight: 1.5 },
  name: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  contact: { fontSize: 9, color: "#374151", marginBottom: 24 },
  para: { marginBottom: 10 },
});

export function CoverLetterDocument({
  contact,
  body,
  company,
}: {
  contact: ContactInfo;
  body: string;
  company?: string;
}) {
  const contactLine = [contact.email, contact.phone, contact.location].filter(Boolean).join("  •  ");
  const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim());

  return (
    <Document title={`${contact.fullName} — Cover Letter${company ? ` (${company})` : ""}`} author={contact.fullName}>
      <Page size="A4" style={styles.page}>
        <View>
          <Text style={styles.name}>{contact.fullName}</Text>
          <Text style={styles.contact}>{contactLine}</Text>
        </View>
        {paragraphs.map((p, i) => (
          <Text key={i} style={styles.para}>
            {p.replace(/\n/g, " ")}
          </Text>
        ))}
      </Page>
    </Document>
  );
}
