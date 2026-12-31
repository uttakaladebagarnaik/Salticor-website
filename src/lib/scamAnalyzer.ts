export type RiskLevel = 'Low' | 'Caution' | 'High Risk'

export type ScamFlag = {
  code: string
  label: string
  detail: string
  weight: number
}

export type ScamReport = {
  level: RiskLevel
  score: number
  flags: ScamFlag[]
  urlsFound: string[]
  advice: string[]
}

const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'is.gd', 'cutt.ly', 'shorturl.at', 'ow.ly']
const RISKY_TLDS = ['.xyz', '.top', '.click', '.loan', '.work', '.zip', '.mov', '.gq', '.tk', '.ml', '.cf', '.vip', '.rest', '.icu', '.buzz']
const BRAND_LOOKALIKES = ['paytm', 'phonepe', 'gpay', 'hdfc', 'sbi', 'icici', 'axis', 'uidai', 'aadhaar', 'pan', 'flipkart', 'amazon', 'irctc', 'indiapost', 'telegram']

function extractUrls(input: string): string[] {
  const matches = input.match(/\bhttps?:\/\/[^\s<>"')]+/gi) ?? []
  const bare = input.match(/\b(?:[a-z0-9-]+\.)+(?:xyz|top|click|loan|work|zip|tk|ml|gq|cf|icu|buzz|ly|com|in|org|net)(?:\/[^\s<>"')]*)?/gi) ?? []
  return Array.from(new Set([...matches, ...bare.filter(b => !matches.some(m => m.includes(b)))]))
}

export function analyzeScamInput(rawInput: string): ScamReport {
  const text = rawInput.trim()
  if (!text) {
    return {
      level: 'Low',
      score: 0,
      flags: [],
      urlsFound: [],
      advice: ['Paste any suspicious SMS, WhatsApp forward, job offer, or URL to inspect it safely on your device.'],
    }
  }

  const lower = text.toLowerCase()
  const urls = extractUrls(text)
  const flags: ScamFlag[] = []
  let score = 0

  const add = (code: string, label: string, detail: string, weight: number) => {
    if (flags.some(f => f.code === code)) return
    flags.push({ code, label, detail, weight })
    score += weight
  }

  // URL checks
  for (const rawUrl of urls) {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`
    try {
      const u = new URL(normalized)
      const host = u.hostname.toLowerCase()

      if (/^http:\/\//i.test(rawUrl)) {
        add('http-insecure', 'Unencrypted HTTP link', `Uses plain http:// instead of HTTPS (${host}).`, 18)
      }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
        add('ip-url', 'Direct IP address URL', `Points straight to an IP (${host}) instead of a verified domain.`, 35)
      }
      if (SHORTENERS.some(s => host === s || host.endsWith(`.${s}`))) {
        add('shortener', 'Shortened / masked URL', `Hides the true destination behind ${host}.`, 22)
      }
      const badTld = RISKY_TLDS.find(t => host.endsWith(t))
      if (badTld) {
        add('risky-tld', `High-risk domain ending (${badTld})`, `Scam campaigns frequently abuse ${badTld} domains (${host}).`, 28)
      }
      const brand = BRAND_LOOKALIKES.find(b => host.includes(b) && !host.endsWith('.gov.in') && !host.endsWith('.nic.in'))
      if (brand && (host.includes('-') || badTld || !host.includes(`${brand}.com`))) {
        const isSafeOfficial =
          host === 'github.com' ||
          host.endsWith('.github.com') ||
          host === 'sbi.co.in' ||
          host === 'hdfcbank.com' ||
          host === 'icicibank.com' ||
          host === 'amazon.in' ||
          host === 'flipkart.com'
        if (!isSafeOfficial) {
          add('lookalike', 'Possible brand lookalike domain', `Host "${host}" references "${brand}" in an unusual domain pattern.`, 28)
        }
      }
    } catch {
      // Ignore unparseable URL tokens
    }
  }

  // Message pattern checks
  if (/\b(otp|one time password|cvv|pin|mpin|password)\b/i.test(lower)) {
    add('otp-request', 'Requests OTP / secret PIN', 'Legitimate banks, HR teams, and government agencies never ask for OTP, CVV, or PIN.', 36)
  }
  if (/\b(kyc|account (will be )?block|suspended|freeze|deactivat|electricity bill|power cut|disconnected tonight)\b/i.test(lower)) {
    add('kyc-urgency', 'Urgent KYC / account-block threat', 'Creates panic to push you into tapping a link or sharing banking details.', 30)
  }
  if (/\b(upi|collect request|scan qr to receive|refund link|claim cashback|lottery|won ₹|won rs)\b/i.test(lower)) {
    add('upi-bait', 'UPI collect / prize bait', 'Never enter your UPI PIN or scan a QR code to "receive" money or refunds.', 32)
  }
  if (/\b(registration fee|security deposit|training fee|offer letter.*fee|pay ₹\s?\d+|pay rs\.?\s?\d+|task scam|like youtube|telegram task|part[- ]time job.*daily)\b/i.test(lower)) {
    add('job-fee', 'Fake job / internship fee pattern', 'Real employers never charge registration, deposit, or offer-letter fees.', 38)
  }
  if (/\b(urgent|immediately|within \d+ ?(hours?|mins?|minutes?)|last warning|legal action|arrest|cbi|police)\b/i.test(lower)) {
    add('pressure', 'High-pressure urgency / threat wording', 'Artificial deadlines stop victims from double-checking before acting.', 18)
  }
  if (/\.apk\b/i.test(lower)) {
    add('apk-malware', 'Suspicious APK file reference', 'Installing unknown `.apk` files outside official stores can steal SMS/OTPs.', 40)
  }

  const finalScore = Math.min(100, score)
  const level: RiskLevel = finalScore >= 60 ? 'High Risk' : finalScore >= 25 ? 'Caution' : 'Low'

  const advice =
    level === 'High Risk'
      ? [
          'Do NOT tap the link, scan any QR, install any APK, or share OTP/UPI PIN.',
          'If money was lost or credentials were entered, call 1930 (National Cybercrime Helpline) immediately.',
          'File an official complaint at https://cybercrime.gov.in and block/report the sender.',
        ]
      : level === 'Caution'
      ? [
          'Verify independently by opening the official app or typing the organization URL yourself.',
          'Never pay upfront fees for internships, jobs, or prize claims.',
          'If unsure, ask a trusted mentor or report suspicious numbers via 1930 / cybercrime.gov.in.',
        ]
      : [
          'No major heuristic scam signals were detected in this text.',
          'Still double-check the sender identity before entering passwords, OTPs, or payments.',
        ]

  return { level, score: finalScore, flags, urlsFound: urls, advice }
}
