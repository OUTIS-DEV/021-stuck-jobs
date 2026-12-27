import type { Clock } from '../clock';

export type Email = { to: string; subject: string; at: number };

/** The mail provider. Sent emails are kept so you can see what customers received. */
export class Mailer {
  readonly sent: Email[] = [];

  constructor(private readonly clock: Clock, private readonly latencyMs: number) {}

  async send(to: string, subject: string): Promise<void> {
    await this.clock.sleep(this.latencyMs);
    if (!to.includes('@')) throw new Error(`Invalid recipient: ${to}`);
    this.sent.push({ to, subject, at: this.clock.now() });
  }
}
