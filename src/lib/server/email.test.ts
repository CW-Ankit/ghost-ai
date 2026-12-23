import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildOrgInviteEmail,
  buildProjectInviteEmail,
  sendEmail,
  type EmailTransportPort,
} from './email'

describe('email adapter', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('skips sending cleanly when SMTP env vars are missing', async () => {
    vi.stubEnv('SMTP_USER', '')
    vi.stubEnv('SMTP_PASS', '')

    const result = await sendEmail({
      to: 'teammate@example.com',
      subject: 'Test',
      text: 'Hello',
      html: '<p>Hello</p>',
    })

    expect(result).toEqual({ sent: false, skipped: true })
  })

  it('sends via provided transport override and catches errors without throwing', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'ok' })
    const transport: EmailTransportPort = { sendMail }

    const ok = await sendEmail(
      {
        to: 'teammate@example.com',
        subject: 'Invite',
        text: 'Join us',
        html: '<p>Join us</p>',
      },
      transport,
      'Ghost AI <test@example.com>'
    )
    expect(ok).toEqual({ sent: true })
    expect(sendMail).toHaveBeenCalledWith({
      from: 'Ghost AI <test@example.com>',
      to: 'teammate@example.com',
      subject: 'Invite',
      text: 'Join us',
      html: '<p>Join us</p>',
    })

    const failingTransport: EmailTransportPort = {
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP auth failed')),
    }
    const failed = await sendEmail(
      {
        to: 'teammate@example.com',
        subject: 'Invite',
        text: 'Join us',
        html: '<p>Join us</p>',
      },
      failingTransport,
      'Ghost AI <test@example.com>'
    )
    expect(failed).toEqual({ sent: false, error: 'SMTP auth failed' })
  })

  it('escapes HTML in project and organization invite templates', () => {
    const projectEmail = buildProjectInviteEmail({
      projectName: '<script>alert(1)</script>',
      inviterName: 'Alice & Bob',
      inviteUrl: 'https://ghost.example/editor/room-1',
    })
    expect(projectEmail.html).not.toContain('<script>')
    expect(projectEmail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(projectEmail.html).toContain('Alice &amp; Bob')

    const orgEmail = buildOrgInviteEmail({
      orgName: 'Acme <b>Labs</b>',
      inviterName: 'Eve',
      role: 'org:admin',
      inviteUrl: 'https://ghost.example/invite/tok-1',
    })
    expect(orgEmail.html).not.toContain('<b>Labs</b>')
    expect(orgEmail.html).toContain('Acme &lt;b&gt;Labs&lt;/b&gt;')
    expect(orgEmail.text).toContain('Admin')
  })
})
