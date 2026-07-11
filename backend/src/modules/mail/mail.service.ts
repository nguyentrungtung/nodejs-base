import nodemailer, { Transporter } from 'nodemailer';
import { timeout, retry, circuitBreaker, ConsecutiveBreaker, handleAll, wrap, ExponentialBackoff, TimeoutStrategy } from 'cockatiel';
import { MailOptions } from './mail.types';
import { logger } from '../../common/logger/logger';
import { readFileSync } from 'fs';
import { join } from 'path';

class MailService {
  private transporter: Transporter | null = null;
  private policy = wrap(
    timeout(5_000, TimeoutStrategy.Cooperative),
    wrap(
      retry(handleAll, { maxAttempts: 3, backoff: new ExponentialBackoff({ initialDelay: 1_000 }) }),
      circuitBreaker(handleAll, { halfOpenAfter: 60_000, breaker: new ConsecutiveBreaker(5) })
    )
  );

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const host = process.env['SMTP_HOST'] ?? 'localhost';
      const port = parseInt(process.env['SMTP_PORT'] ?? '1025', 10);
      const user = process.env['SMTP_USER'];
      const pass = process.env['SMTP_PASS'];

      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        ...(user && pass ? { auth: { user, pass } } : {}),
        tls: { rejectUnauthorized: false },
      });
    }
    return this.transporter;
  }

  async sendMail(options: MailOptions): Promise<void> {
    const from = options.from ?? (process.env['SMTP_FROM'] ?? 'noreply@example.com');

    await this.policy.execute(async () => {
      const transport = this.getTransporter();
      await transport.sendMail({
        from,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        replyTo: options.replyTo,
        attachments: options.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType,
        })),
      });
    });

    logger.debug({ to: options.to, subject: options.subject }, 'Email sent');
  }

  renderTemplate(templateName: string, variables: Record<string, string>): string {
    const templatePath = join(__dirname, 'templates', `${templateName}.html`);
    let html = readFileSync(templatePath, 'utf-8');
    for (const [key, value] of Object.entries(variables)) {
      html = html.replace(new RegExp(`{{${key}}}`, 'g'), value);
    }
    return html;
  }
}

export const mailService = new MailService();
