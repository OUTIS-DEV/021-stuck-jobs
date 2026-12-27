import type { Clock } from '../clock';
import type { Job, JobStatus, JobType } from './types';

/**
 * The jobs table. In production this is a Postgres table read with
 * `SELECT … FOR UPDATE SKIP LOCKED`; here it is kept in memory so the project
 * runs without a database. The rules are the same: one row per job, and a
 * worker claims the next ready job in queue order.
 */
export class JobStore {
  private readonly jobs = new Map<string, Job>();
  private sequence = 0;

  constructor(private readonly clock: Clock) {}

  enqueue(type: JobType, payload: Record<string, string>, options: { runAt?: number } = {}): Job {
    this.sequence += 1;
    const now = this.clock.now();
    const job: Job = {
      id: `job_${String(this.sequence).padStart(4, '0')}`,
      type,
      payload,
      status: 'queued',
      attempts: 0,
      runAt: options.runAt ?? now,
      createdAt: now,
    };
    this.jobs.set(job.id, job);
    return { ...job };
  }

  /** Marks the next ready job as running and returns it: oldest first, so the queue stays fair. */
  claimNext(): Job | undefined {
    const now = this.clock.now();
    const next = [...this.jobs.values()]
      .filter((job) => job.status === 'queued' && job.runAt <= now)
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))[0];
    if (!next) return undefined;
    next.status = 'running';
    next.attempts += 1;
    return { ...next };
  }

  complete(id: string): void {
    const job = this.require(id);
    job.status = 'done';
    job.finishedAt = this.clock.now();
    delete job.lastError;
  }

  /**
   * Puts a running job back in the queue, for example when a worker stops in
   * the middle of it. It keeps its place and its attempt count.
   */
  release(id: string, options: { error?: string; runAt?: number } = {}): void {
    const job = this.require(id);
    job.status = 'queued';
    job.runAt = options.runAt ?? this.clock.now();
    if (options.error !== undefined) job.lastError = options.error;
  }

  /** Moves a job to the dead letters: it is kept for people to look at, and never run again. */
  bury(id: string, error: string): void {
    const job = this.require(id);
    job.status = 'dead';
    job.lastError = error;
    job.finishedAt = this.clock.now();
  }

  get(id: string): Job | undefined {
    const job = this.jobs.get(id);
    return job && { ...job };
  }

  list(filter: { status?: JobStatus; orderId?: string } = {}): Job[] {
    return [...this.jobs.values()]
      .filter((job) => (!filter.status || job.status === filter.status)
        && (!filter.orderId || job.payload.orderId === filter.orderId))
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
      .map((job) => ({ ...job }));
  }

  stats() {
    const counts: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, dead: 0 };
    for (const job of this.jobs.values()) counts[job.status] += 1;
    const waiting = this.list({ status: 'queued' });
    const oldest = waiting[0];
    return {
      counts,
      oldestQueuedJob: oldest ? { id: oldest.id, type: oldest.type, attempts: oldest.attempts, ageMs: this.clock.now() - oldest.createdAt } : null,
    };
  }

  private require(id: string): Job {
    const job = this.jobs.get(id);
    if (!job) throw new Error(`Unknown job ${id}`);
    return job;
  }
}
