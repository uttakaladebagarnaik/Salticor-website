import { safeExternalUrl, type MemberPortfolioRecord } from '../data/portfolios'

function isInProgress(text: string | undefined): boolean {
  return Boolean(text && /in\s*progress/i.test(text))
}

/**
 * Generates a clean, multi-page A4 SALTICOR portfolio PDF dynamically from
 * approved public profile data only. Never includes private emails, phones,
 * OTPs, or internal UUIDs. Lazy-loads jsPDF to keep homepage bundle minimal.
 */
export async function downloadPortfolioPdf(record: MemberPortfolioRecord, publicUrl: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = pdf.internal.pageSize.getWidth()
  const pageH = pdf.internal.pageSize.getHeight()
  const margin = 16
  const maxW = pageW - margin * 2
  let y = margin

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - margin) {
      pdf.addPage()
      y = margin
    }
  }

  const addSectionHeading = (title: string) => {
    ensureSpace(14)
    y += 4
    pdf.setDrawColor(255, 31, 56)
    pdf.setLineWidth(0.6)
    pdf.line(margin, y, margin + 12, y)
    y += 5
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10.5)
    pdf.setTextColor(22, 30, 46)
    pdf.text(title.toUpperCase(), margin, y)
    y += 6
  }

  const addWrappedText = (text: string, size = 9.5, color: [number, number, number] = [45, 55, 72]) => {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(size)
    pdf.setTextColor(color[0], color[1], color[2])
    const lines = pdf.splitTextToSize(text, maxW) as string[]
    for (const line of lines) {
      ensureSpace(5)
      pdf.text(line, margin, y)
      y += 4.6
    }
  }

  // Header Banner
  pdf.setFillColor(4, 6, 11)
  pdf.rect(0, 0, pageW, 38, 'F')
  pdf.setFillColor(255, 31, 56)
  pdf.rect(0, 38, pageW, 1.2, 'F')

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8.5)
  pdf.setTextColor(255, 77, 97)
  pdf.text('SALTICOR — THE CYBER SPIDER  |  OFFICIAL PUBLIC PORTFOLIO', margin, 12)

  pdf.setFontSize(20)
  pdf.setTextColor(255, 255, 255)
  pdf.text(record.full_name, margin, 22)

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10.5)
  pdf.setTextColor(190, 206, 228)
  pdf.text(`${record.designation}  ·  ${record.member_id}`, margin, 29)

  pdf.setFontSize(8)
  pdf.setTextColor(110, 198, 255)
  pdf.textWithLink(publicUrl, margin, 34.5, { url: publicUrl })

  y = 47

  // Tagline & About
  if (record.tagline) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(9.5)
    pdf.setTextColor(80, 92, 110)
    const tl = pdf.splitTextToSize(record.tagline, maxW) as string[]
    pdf.text(tl, margin, y)
    y += tl.length * 4.6 + 2
  }

  if (record.bio) {
    addSectionHeading('About')
    for (const para of record.bio.split('\n\n').filter(Boolean)) {
      addWrappedText(para)
      y += 2
    }
  }

  // Education
  if (record.education.length > 0) {
    addSectionHeading('Education')
    for (const edu of record.education) {
      ensureSpace(10)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9.5)
      pdf.setTextColor(20, 28, 42)
      pdf.text(edu.title, margin, y)
      y += 4.5
      const meta = [edu.org, edu.period].filter(Boolean).join(' · ')
      if (meta) addWrappedText(meta, 8.8, [78, 92, 112])
      y += 1.5
    }
  }

  // Skills, Languages & Tools
  if (record.skills.length > 0) {
    addSectionHeading('Skills')
    addWrappedText(record.skills.join('  •  '), 9)
  }
  if (record.languages.length > 0) {
    addSectionHeading('Languages')
    addWrappedText(record.languages.join('  •  '), 9)
  }
  if (record.tools.length > 0) {
    addSectionHeading('Tools & Technologies')
    addWrappedText(record.tools.join('  •  '), 9)
  }

  // Projects
  if (record.projects.length > 0) {
    addSectionHeading('Projects & Practical Experience')
    for (const p of record.projects) {
      ensureSpace(14)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(10)
      pdf.setTextColor(20, 28, 42)
      pdf.text(p.title, margin, y)
      y += 4.5
      if (p.description) addWrappedText(p.description, 8.8)
      if (p.stack?.length) addWrappedText(`Stack: ${p.stack.join(', ')}`, 8.3, [70, 90, 120])
      const link = safeExternalUrl(p.url)
      if (link) {
        ensureSpace(5)
        pdf.setFontSize(8.2)
        pdf.setTextColor(27, 126, 255)
        pdf.textWithLink(link, margin, y, { url: link })
        y += 4.6
      }
      y += 2
    }
  }

  // Achievements
  if (record.achievements.length > 0) {
    addSectionHeading('Achievements & Activities')
    for (const a of record.achievements) {
      ensureSpace(10)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9.5)
      pdf.setTextColor(20, 28, 42)
      pdf.text(`${a.title}${a.period ? ` (${a.period})` : ''}`, margin, y)
      y += 4.5
      const detail = [a.org, a.description].filter(Boolean).join(' — ')
      if (detail) addWrappedText(detail, 8.8, [70, 82, 100])
      y += 1.5
    }
  }

  // Certificates separated cleanly
  const verifiedCerts = record.certifications.filter(c => safeExternalUrl(c.url))
  const inProgressCerts = record.certifications.filter(c => !safeExternalUrl(c.url) && isInProgress(c.period || c.org))
  const reportedCerts = record.certifications.filter(c => !safeExternalUrl(c.url) && !isInProgress(c.period || c.org))

  const renderCertGroup = (heading: string, list: typeof record.certifications) => {
    if (!list.length) return
    addSectionHeading(heading)
    for (const c of list) {
      ensureSpace(8)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(22, 30, 46)
      pdf.text(c.title, margin, y)
      y += 4.2
      const meta = [c.org, c.period].filter(Boolean).join(' · ')
      if (meta) addWrappedText(meta, 8.3, [85, 96, 114])
      const link = safeExternalUrl(c.url)
      if (link) {
        pdf.setFontSize(8)
        pdf.setTextColor(27, 126, 255)
        pdf.textWithLink(link, margin, y, { url: link })
        y += 4.2
      }
    }
  }

  renderCertGroup('Verified Credentials', verifiedCerts)
  renderCertGroup('Reported Certificates', reportedCerts)
  renderCertGroup('Learning in Progress', inProgressCerts)

  // Career Interests & Social Links
  if (record.career_interests.length > 0) {
    addSectionHeading('Career Interests')
    addWrappedText(record.career_interests.join('  •  '), 9)
  }

  const socialEntries = Object.entries(record.social_links)
    .map(([k, v]) => [k, safeExternalUrl(v)] as const)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))

  if (socialEntries.length > 0 || record.approved_contact) {
    addSectionHeading('Approved Links & Contact')
    if (record.approved_contact) {
      addWrappedText(`Contact: ${record.approved_contact}`, 9)
    }
    for (const [platform, url] of socialEntries) {
      ensureSpace(5)
      pdf.setFontSize(8.5)
      pdf.setTextColor(27, 126, 255)
      pdf.textWithLink(`${platform.toUpperCase()}: ${url}`, margin, y, { url })
      y += 4.6
    }
  }

  // Footer on every page
  const totalPages = pdf.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7.5)
    pdf.setTextColor(120, 130, 146)
    pdf.text('FIVE MINDS. ONE WEB. ZERO LIMITS.  ·  Public approved portfolio only', margin, pageH - 8)
    pdf.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 8, { align: 'right' })
  }

  pdf.save(`${record.member_id}-salticor-portfolio.pdf`)
}
