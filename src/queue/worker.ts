import type { Clock } from '../clock';
import type { Logger } from '../logger';
import type { JobStore } from './jobStore';
import type { Job, JobType } from './types';

export type JobHandler = (payload: Job['payload']) => Promise<void>;
export type JobHandlers = Record<JobType, JobHandler>;

/** Runs queued jobs one at a time. */
export class Worker {
  private running = false;

  constructor(
    private readonly store: JobStore,
    private readonly handlers: JobHandlers,
    private readonly clock: Clock,
    private readonly log: Logger,
  ) {}

  /** Runs the next ready job, if there is one. Returns false when nothing was ready. */
  async runOnce(): Promise<boolean> {
    const job = this.store.claimNext();
    if (!job) return false;

    try {
      await this.handlers[job.type](job.payload);
      this.store.complete(job.id);
      this.log('worker', `${job.id} ${job.type} done (attempt ${job.attempts})`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log('worker', `${job.id} ${job.type} failed (attempt ${job.attempts}): ${message}`);
      // Put it back so it is tried again.
      this.store.release(job.id, { error: message });
    }
    return true;
  }

  /** Keeps working until stop() is called. */
  start(idleMs: number): void {
    if (this.running) return;
    this.running = true;
    void (async () => {
      while (this.running) {
        const worked = await this.runOnce().catch((error) => {
          this.log('worker', `unexpected error: ${String(error)}`);
          return false;
        });
        if (!worked) await this.clock.sleep(idleMs);
      }
    })();
  }

  stop(): void {
    this.running = false;
  }
}
