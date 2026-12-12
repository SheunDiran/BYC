import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export type EmailProviderKind = 'gmail' | 'resend' | 'none';

export interface EmailDeliveryConfig {
  provider: EmailProviderKind;
  configured: boolean;
  fromEmail: string;
  sandboxMode: boolean;
  gmailConfigured: boolean;
  resendConfigured: boolean;
  gmailUser: string;
  gmailAppPassword: string;
  resendKey: string;
}

export function getEmailDeliveryConfig(): EmailDeliveryConfig {
  const gmailUser = process.env.GMAIL_USER?.trim() || '';
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const resendFrom =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'Beyond the Classroom <onboarding@resend.dev>';

  const gmailConfigured = Boolean(gmailUser && gmailAppPassword);
  const resendConfigured = Boolean(resendKey);

  if (gmailConfigured) {
    return {
      provider: 'gmail',
      configured: true,
      fromEmail: `Beyond the Classroom <${gmailUser}>`,
      sandboxMode: false,
      gmailConfigured: true,
      resendConfigured,
      gmailUser,
      gmailAppPassword,
      resendKey,
    };
  }

  if (resendConfigured) {
    return {
      provider: 'resend',
      configured: true,
      fromEmail: resendFrom,
      sandboxMode: resendFrom.toLowerCase().includes('resend.dev'),
      gmailConfigured: false,
      resendConfigured: true,
      gmailUser,
      gmailAppPassword,
      resendKey,
    };
  }

  return {
    provider: 'none',
    configured: false,
    fromEmail: resendFrom,
    sandboxMode: true,
    gmailConfigured: false,
    resendConfigured: false,
    gmailUser,
    gmailAppPassword,
    resendKey,
  };
}

let cachedTransporter: Transporter | null = null;
let cachedTransporterKey = '';

function getGmailTransporter(user: string, pass: string): Transporter {
  const key = `${user}:${pass.slice(0, 4)}:${pass.length}`;
  if (cachedTransporter && cachedTransporterKey === key) {
    return cachedTransporter;
  }
  cachedTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
  cachedTransporterKey = key;
  return cachedTransporter;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  ok: boolean;
  id?: string | null;
  provider: EmailProviderKind;
  from: string;
  sandboxMode: boolean;
  status?: number;
  error?: string;
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const cfg = getEmailDeliveryConfig();

  if (cfg.provider === 'gmail') {
    try {
      const transporter = getGmailTransporter(cfg.gmailUser, cfg.gmailAppPassword);
      const info = await transporter.sendMail({
        from: cfg.fromEmail,
        to: input.to,
        replyTo: cfg.gmailUser,
        subject: input.subject,
        html: input.html,
        text: input.text,
      });
      return {
        ok: true,
        id: info.messageId || null,
        provider: 'gmail',
        from: cfg.fromEmail,
        sandboxMode: false,
      };
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Gmail SMTP delivery failed.';
      const friendly =
        rawMsg.includes('Invalid login') || rawMsg.includes('Username and Password not accepted')
          ? 'Gmail rejected login. Make sure GMAIL_APP_PASSWORD is a 16-character Google App Password (with 2-Step Verification turned on), not your regular Gmail password.'
          : rawMsg;
      return {
        ok: false,
        provider: 'gmail',
        from: cfg.fromEmail,
        sandboxMode: false,
        status: 502,
        error: friendly,
      };
    }
  }

  if (cfg.provider === 'resend') {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.fromEmail,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
      };
      if (resp.ok) {
        return {
          ok: true,
          id: data.id || null,
          provider: 'resend',
          from: cfg.fromEmail,
          sandboxMode: cfg.sandboxMode,
        };
      }
      return {
        ok: false,
        provider: 'resend',
        from: cfg.fromEmail,
        sandboxMode: cfg.sandboxMode,
        status: resp.status,
        error:
          data.message ||
          `Resend returned HTTP ${resp.status}. To send free to anyone without buying a domain, add GMAIL_USER and GMAIL_APP_PASSWORD instead.`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: 'resend',
        from: cfg.fromEmail,
        sandboxMode: cfg.sandboxMode,
        status: 502,
        error: err instanceof Error ? err.message : 'Network error sending via Resend.',
      };
    }
  }

  return {
    ok: false,
    provider: 'none',
    from: cfg.fromEmail,
    sandboxMode: true,
    status: 400,
    error:
      'No email sender configured yet. Add free GMAIL_USER + GMAIL_APP_PASSWORD (no domain needed) or RESEND_API_KEY in Secrets.',
  };
}
