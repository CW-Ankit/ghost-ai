import 'server-only'
import nodemailer from 'nodemailer'

export interface SendEmailInput {
  to: string
  subject: string
  text: string
  html: string
}

export interface SendEmailResult {
  sent: boolean
  skipped?: boolean
  error?: string
}

export interface EmailTransportPort {
  sendMail: (message: {
    from: string
    to: string
    subject: string
    text: string
    html: string
  }) => Promise<unknown>
}

interface SmtpConfig {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
  from: string
}

function resolveSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  if (!user || !pass) return null

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com'
  const rawPort = Number(process.env.SMTP_PORT || '465')
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465
  const secure = port === 465
  const from = process.env.EMAIL_FROM?.trim() || `Ghost AI <${user}>`

  return { host, port, secure, user, pass, from }
}

export function isEmailConfigured(): boolean {
  return resolveSmtpConfig() !== null
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Provider-agnostic transactional email helper.
 * Uses Gmail SMTP (via Nodemailer) during the free public beta; swap the transport
 * inside this module when migrating to Resend, Brevo, or Cloudflare Email Sending.
 */
export async function sendEmail(
  input: SendEmailInput,
  transportOverride?: EmailTransportPort,
  fromOverride?: string
): Promise<SendEmailResult> {
  const config = transportOverride ? null : resolveSmtpConfig()
  if (!transportOverride && !config) {
    return { sent: false, skipped: true }
  }

  try {
    const transport: EmailTransportPort =
      transportOverride ??
      nodemailer.createTransport({
        host: config!.host,
        port: config!.port,
        secure: config!.secure,
        auth: {
          user: config!.user,
          pass: config!.pass,
        },
      })

    await transport.sendMail({
      from: fromOverride ?? config!.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    })

    return { sent: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown email error'
    console.warn('[sendEmail] Failed to send email:', message)
    return { sent: false, error: message }
  }
}

export function buildProjectInviteEmail(params: {
  projectName: string
  inviterName?: string
  inviteUrl: string
}): { subject: string; text: string; html: string } {
  const inviter = params.inviterName?.trim() || 'A teammate'
  const project = params.projectName.trim() || 'a Ghost AI project'
  const safeInviter = escapeHtml(inviter)
  const safeProject = escapeHtml(project)
  const safeUrl = escapeHtml(params.inviteUrl)

  return {
    subject: `${inviter} invited you to collaborate on ${project}`,
    text: `${inviter} invited you to collaborate on "${project}" in Ghost AI.\n\nOpen the workspace: ${params.inviteUrl}\n`,
    html: `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#000814; color:#e5e5e5; padding:28px; border-radius:12px;">
  <h2 style="margin:0 0 12px; font-size:18px; color:#e5e5e5;">You're invited to ${safeProject}</h2>
  <p style="margin:0 0 20px; font-size:14px; color:#c5c8ce; line-height:1.5;">
    <strong>${safeInviter}</strong> invited you to co-design this architecture in Ghost AI.
  </p>
  <a href="${safeUrl}" style="display:inline-block; background:#01497c; color:#e5e5e5; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:600;">Open workspace</a>
  <p style="margin:20px 0 0; font-size:12px; color:#8b9098;">Or copy this link: ${safeUrl}</p>
</div>`,
  }
}

export function buildOrgInviteEmail(params: {
  orgName: string
  inviterName?: string
  role: 'org:admin' | 'org:member'
  inviteUrl: string
}): { subject: string; text: string; html: string } {
  const inviter = params.inviterName?.trim() || 'A teammate'
  const org = params.orgName.trim() || 'a Ghost AI organization'
  const roleLabel = params.role === 'org:admin' ? 'Admin' : 'Member'
  const safeInviter = escapeHtml(inviter)
  const safeOrg = escapeHtml(org)
  const safeUrl = escapeHtml(params.inviteUrl)

  return {
    subject: `${inviter} invited you to join ${org} on Ghost AI`,
    text: `${inviter} invited you to join "${org}" on Ghost AI as a ${roleLabel}.\n\nAccept invitation: ${params.inviteUrl}\n`,
    html: `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#000814; color:#e5e5e5; padding:28px; border-radius:12px;">
  <h2 style="margin:0 0 12px; font-size:18px; color:#e5e5e5;">Join ${safeOrg} on Ghost AI</h2>
  <p style="margin:0 0 20px; font-size:14px; color:#c5c8ce; line-height:1.5;">
    <strong>${safeInviter}</strong> invited you to join as <strong>${roleLabel}</strong>.
  </p>
  <a href="${safeUrl}" style="display:inline-block; background:#01497c; color:#e5e5e5; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:14px; font-weight:600;">Accept invitation</a>
  <p style="margin:20px 0 0; font-size:12px; color:#8b9098;">Or copy this link: ${safeUrl}</p>
</div>`,
  }
}
