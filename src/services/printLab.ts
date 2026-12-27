import type { Clock } from '../clock';

/**
 * The print lab's order API. It is sometimes busy for a moment and answers
 * 503; the next call works.
 */
export class PrintLab {
  readonly received: string[] = [];
  private readonly busyOnce = new Set<string>();

  constructor(private readonly clock: Clock, private readonly latencyMs: number) {}

  /** The next call for this order answers 503, as the real lab does at peak times. */
  beBusyOnceFor(orderId: string): void {
    this.busyOnce.add(orderId);
  }

  async notify(orderId: string): Promise<void> {
    await this.clock.sleep(this.latencyMs);
    if (this.busyOnce.delete(orderId)) throw new Error('Print lab answered 503 Service Unavailable');
    this.received.push(orderId);
  }
}
