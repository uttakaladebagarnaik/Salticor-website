// Branded SALTICOR transactional HTML email templates for Resend.
// Never include passwords in welcome emails, and never log OTP codes.

function wrapLayout(title: string, badge: string, bodyHtml: string, siteUrl: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:#04060b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#eef2f7;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#04060b;padding:36px 16px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#0a101c;border:1px solid rgba(255,31,56,0.35);border-radius:4px;overflow:hidden;">
            <tr>
              <td style="padding:26px 32px;background:linear-gradient(135deg,#091224 0%,#140812 100%);border-bottom:1px solid rgba(168,187,214,0.14);">
                <div style="font-size:20px;font-weight:800;letter-spacing:0.16em;color:#ffffff;">SALTI<span style="color:#ff1f38;">COR</span></div>
                <div style="font-size:10px;letter-spacing:0.24em;color:#93a1b8;margin-top:4px;">THE CYBER SPIDER · ${badge}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;font-size:14px;line-height:1.7;color:#c9d3e3;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#050811;border-top:1px solid rgba(168,187,214,0.12);font-size:11px;color:#74839a;">
                <div style="letter-spacing:0.14em;color:#9fb0c9;margin-bottom:6px;">FIVE MINDS. ONE WEB. ZERO LIMITS.</div>
                <div>SALTICOR — Bhubaneswar, Odisha · <a href="${siteUrl}" style="color:#5ea5ff;text-decoration:none;">${siteUrl}</a></div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function otpVerificationEmail(params: {
  fullName: string
  memberId: string
  otpCode: string
  inviteUrl: string
  expiresMinutes: number
  siteUrl: string
}) {
  return {
    subject: 'SALTICOR — Verify Your Membership Invitation',
    html: wrapLayout(
      'Verify Your Invitation',
      'EMAIL VERIFICATION',
      `<h2 style="margin:0 0 12px;color:#ffffff;font-size:22px;">Hello ${params.fullName},</h2>
       <p style="margin:0 0 16px;">You have been invited by the Founder &amp; Team Leader to join <strong>SALTICOR — The Cyber Spider</strong>. Your reserved permanent Member ID is <strong style="color:#ff475c;">${params.memberId}</strong>.</p>
       <p style="margin:0 0 12px;">Use this one-time verification code to confirm ownership of your email address (expires in ${params.expiresMinutes} minutes):</p>
       <div style="margin:22px 0;padding:18px;text-align:center;background:#050912;border:1px solid #1b7eff;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.32em;color:#ffffff;">${params.otpCode}</div>
       <p style="margin:0 0 22px;">Continue securely here:</p>
       <a href="${params.inviteUrl}" style="display:inline-block;padding:12px 24px;background:#ff1f38;color:#ffffff;text-decoration:none;font-weight:700;letter-spacing:0.08em;font-size:12px;">VERIFY &amp; SET PASSWORD</a>
       <p style="margin:22px 0 0;font-size:12px;color:#8292a8;">If you did not expect this invitation, you can safely ignore this message.</p>`,
      params.siteUrl,
    ),
  }
}

export function welcomeActiveEmail(params: {
  fullName: string
  memberId: string
  designation: string
  department: string
  profileUrl: string
  verifyUrl: string
  portalUrl: string
  siteUrl: string
}) {
  return {
    subject: 'Welcome to SALTICOR — Your Membership Is Active',
    html: wrapLayout(
      'Welcome to SALTICOR',
      'MEMBERSHIP ACTIVE',
      `<h2 style="margin:0 0 12px;color:#ffffff;font-size:24px;">Welcome to the web, ${params.fullName}.</h2>
       <p style="margin:0 0 18px;">Your SALTICOR membership has been approved and activated by the Founder &amp; Team Leader.</p>
       <table width="100%" cellpadding="8" cellspacing="0" style="background:#050912;border:1px solid rgba(255,31,56,0.28);margin:0 0 22px;font-size:13px;">
         <tr><td style="color:#8d99ad;width:140px;">Member ID</td><td style="color:#ff475c;font-weight:700;">${params.memberId}</td></tr>
         <tr><td style="color:#8d99ad;">Designation</td><td style="color:#ffffff;">${params.designation}</td></tr>
         <tr><td style="color:#8d99ad;">Department</td><td style="color:#ffffff;">${params.department}</td></tr>
         <tr><td style="color:#8d99ad;">Status</td><td style="color:#3cd89f;font-weight:700;">ACTIVE</td></tr>
       </table>
       <p style="margin:0 0 20px;">Access your private portal to download your digital CR80 ID card, view your personal QR verification link, and track your activities.</p>
       <div style="margin:0 0 18px;">
         <a href="${params.portalUrl}" style="display:inline-block;padding:12px 22px;background:#ff1f38;color:#ffffff;text-decoration:none;font-weight:700;font-size:12px;margin-right:10px;">OPEN MEMBER PORTAL</a>
         <a href="${params.verifyUrl}" style="display:inline-block;padding:12px 22px;background:#0e2240;border:1px solid #1b7eff;color:#e6f0ff;text-decoration:none;font-weight:700;font-size:12px;">VIEW QR VERIFICATION</a>
       </div>
       <p style="margin:12px 0 0;font-size:12px;color:#8292a8;">Public Profile: <a href="${params.profileUrl}" style="color:#5ea5ff;">${params.profileUrl}</a></p>
       <p style="margin:24px 0 0;color:#d8e2f0;"><strong>SALTICOR — The Cyber Spider</strong><br/>We Learn Together. We Build Together. We Win Together.</p>`,
      params.siteUrl,
    ),
  }
}

export function statusChangeEmail(params: {
  fullName: string
  memberId: string
  newStatus: 'SUSPENDED' | 'REVOKED' | 'ACTIVE'
  reason?: string
  siteUrl: string
}) {
  const color = params.newStatus === 'ACTIVE' ? '#3cd89f' : '#ff475c'
  return {
    subject: `SALTICOR — Membership Status Update (${params.memberId})`,
    html: wrapLayout(
      'Membership Status Update',
      'SECURITY NOTICE',
      `<h2 style="margin:0 0 12px;color:#ffffff;">Hello ${params.fullName},</h2>
       <p>The status of your SALTICOR membership (<strong>${params.memberId}</strong>) has been updated to:</p>
       <div style="margin:18px 0;padding:14px 18px;background:#050912;border-left:3px solid ${color};font-weight:700;letter-spacing:0.12em;color:${color};">${params.newStatus}</div>
       ${params.reason ? `<p style="font-size:13px;color:#aab7ca;">Note: ${params.reason}</p>` : ''}
       <p style="font-size:12px;color:#8292a8;margin-top:20px;">If you believe this update was made in error, please contact the SALTICOR Founder &amp; Team Leader.</p>`,
      params.siteUrl,
    ),
  }
}
