import {
  Document, Page, Text, View, Link as PDFLink, StyleSheet, Font,
} from '@react-pdf/renderer';
import type { ParsedResume } from '@/lib/ai/schemas';

/**
 * ATS-friendly single-column resume template.
 *
 * Design goals:
 *   - Parsers-first: no multi-column, no icons as text, real hyperlinks
 *   - One letter-size page by default, clean 11pt body with 1.15 line height
 *   - Bullets start with a literal "•" (not a font glyph) for max compatibility
 *   - Dates right-aligned, role/company left-aligned — standard recruiter pattern
 */

Font.register({
  family: 'Inter',
  fonts: [
    { src: 'https://rsms.me/inter/font-files/Inter-Regular.otf', fontWeight: 400 },
    { src: 'https://rsms.me/inter/font-files/Inter-Medium.otf', fontWeight: 500 },
    { src: 'https://rsms.me/inter/font-files/Inter-SemiBold.otf', fontWeight: 600 },
    { src: 'https://rsms.me/inter/font-files/Inter-Bold.otf', fontWeight: 700 },
  ],
});

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingHorizontal: 48,
    fontFamily: 'Inter',
    fontSize: 10.5,
    lineHeight: 1.35,
    color: '#0f172a',
  },
  // Header
  name: { fontSize: 20, fontWeight: 700, marginBottom: 2 },
  contactLine: { fontSize: 9.5, color: '#475569', marginBottom: 12 },
  contactItem: { },
  contactSep: { color: '#cbd5e1' },
  // Section
  sectionTitle: {
    fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1,
    color: '#0f172a',
    borderBottom: '0.75 solid #0f172a',
    paddingBottom: 2, marginTop: 10, marginBottom: 6,
  },
  // Entry
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 1 },
  entryTitle: { fontSize: 11, fontWeight: 600 },
  entrySubtitle: { fontSize: 10, fontWeight: 500, fontStyle: 'italic', color: '#1e293b' },
  entryDates: { fontSize: 9.5, color: '#64748b' },
  entryBlock: { marginBottom: 8 },
  // Bullet
  bulletRow: { flexDirection: 'row', marginTop: 2, paddingLeft: 2 },
  bulletMark: { width: 10, fontSize: 10 },
  bulletText: { flex: 1, fontSize: 10, lineHeight: 1.4 },
  // Skills
  skillsRow: { flexDirection: 'row', marginTop: 1 },
  skillsLabel: { width: 70, fontWeight: 600, fontSize: 10 },
  skillsContent: { flex: 1, fontSize: 10, lineHeight: 1.4 },
});

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow} wrap={false}>
      <Text style={styles.bulletMark}>•</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

function formatDateRange(start: string | null, end: string | null) {
  if (!start && !end) return '';
  if (start && end) return `${start} — ${end}`;
  return start || end || '';
}

export function ResumePDF({ resume }: { resume: ParsedResume }) {
  const contact = resume.personal;
  const contactItems = [
    contact.email,
    contact.phone,
    contact.location,
    contact.linkedin,
    contact.github,
    contact.portfolio,
  ].filter(Boolean);

  return (
    <Document
      title={`${contact.fullName ?? 'Resume'} — Resume`}
      author={contact.fullName ?? undefined}
      producer="JobFlow AI"
    >
      <Page size="LETTER" style={styles.page}>
        {/* Header */}
        <Text style={styles.name}>{contact.fullName ?? 'Your Name'}</Text>
        <Text style={styles.contactLine}>
          {contactItems.map((item, i) => (
            <Text key={i}>
              {i > 0 && <Text style={styles.contactSep}>  ·  </Text>}
              {item}
            </Text>
          ))}
        </Text>

        {/* Education */}
        {resume.education.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Education</Text>
            {resume.education.map((edu, i) => (
              <View key={i} style={styles.entryBlock} wrap={false}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>{edu.school}</Text>
                  <Text style={styles.entryDates}>{formatDateRange(edu.startDate, edu.endDate)}</Text>
                </View>
                <Text style={styles.entrySubtitle}>
                  {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ')}
                  {edu.gpa && `   ·   GPA: ${edu.gpa}`}
                </Text>
                {edu.relevantCourses.length > 0 && (
                  <Text style={{ fontSize: 9.5, color: '#475569', marginTop: 2 }}>
                    <Text style={{ fontWeight: 600 }}>Relevant coursework:</Text>{' '}
                    {edu.relevantCourses.join(', ')}
                  </Text>
                )}
                {edu.honors.length > 0 && (
                  <Text style={{ fontSize: 9.5, color: '#475569', marginTop: 1 }}>
                    <Text style={{ fontWeight: 600 }}>Honors:</Text>{' '}
                    {edu.honors.join(', ')}
                  </Text>
                )}
              </View>
            ))}
          </>
        )}

        {/* Experience */}
        {resume.experience.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Experience</Text>
            {resume.experience.map((exp, i) => (
              <View key={i} style={styles.entryBlock}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>{exp.role}</Text>
                  <Text style={styles.entryDates}>
                    {formatDateRange(exp.startDate, exp.current ? 'Present' : exp.endDate)}
                  </Text>
                </View>
                <Text style={styles.entrySubtitle}>
                  {exp.company}{exp.location ? `   ·   ${exp.location}` : ''}
                </Text>
                {exp.bullets.map((b, j) => (
                  <Bullet key={j}>{b.text}</Bullet>
                ))}
              </View>
            ))}
          </>
        )}

        {/* Projects */}
        {resume.projects.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Projects</Text>
            {resume.projects.map((proj, i) => (
              <View key={i} style={styles.entryBlock}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryTitle}>
                    {proj.name}
                    {proj.url && (
                      <Text style={{ fontSize: 9, fontWeight: 400, color: '#3b82f6' }}>
                        {'   '}{proj.url}
                      </Text>
                    )}
                  </Text>
                  {proj.technologies.length > 0 && (
                    <Text style={styles.entryDates}>{proj.technologies.join(', ')}</Text>
                  )}
                </View>
                {proj.description && (
                  <Text style={{ fontSize: 10, marginTop: 1, marginBottom: 1 }}>
                    {proj.description}
                  </Text>
                )}
                {proj.bullets.map((b, j) => (
                  <Bullet key={j}>{b}</Bullet>
                ))}
              </View>
            ))}
          </>
        )}

        {/* Skills */}
        {(resume.skills.languages.length > 0 ||
          resume.skills.frameworks.length > 0 ||
          resume.skills.tools.length > 0) && (
          <>
            <Text style={styles.sectionTitle}>Skills</Text>
            {resume.skills.languages.length > 0 && (
              <View style={styles.skillsRow}>
                <Text style={styles.skillsLabel}>Languages:</Text>
                <Text style={styles.skillsContent}>{resume.skills.languages.join(', ')}</Text>
              </View>
            )}
            {resume.skills.frameworks.length > 0 && (
              <View style={styles.skillsRow}>
                <Text style={styles.skillsLabel}>Frameworks:</Text>
                <Text style={styles.skillsContent}>{resume.skills.frameworks.join(', ')}</Text>
              </View>
            )}
            {resume.skills.tools.length > 0 && (
              <View style={styles.skillsRow}>
                <Text style={styles.skillsLabel}>Tools:</Text>
                <Text style={styles.skillsContent}>{resume.skills.tools.join(', ')}</Text>
              </View>
            )}
            {resume.skills.other.length > 0 && (
              <View style={styles.skillsRow}>
                <Text style={styles.skillsLabel}>Other:</Text>
                <Text style={styles.skillsContent}>{resume.skills.other.join(', ')}</Text>
              </View>
            )}
          </>
        )}

        {/* Certifications */}
        {resume.certifications.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {resume.certifications.map((cert, i) => (
              <View key={i} style={{ marginBottom: 2 }}>
                <Text style={{ fontSize: 10 }}>
                  <Text style={{ fontWeight: 600 }}>{cert.name}</Text>
                  {cert.issuer && `   ·   ${cert.issuer}`}
                  {cert.date && <Text style={{ color: '#64748b' }}>{`   ·   ${cert.date}`}</Text>}
                </Text>
              </View>
            ))}
          </>
        )}
      </Page>
    </Document>
  );
}
