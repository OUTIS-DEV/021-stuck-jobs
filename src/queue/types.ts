export type JobType = 'render-preview' | 'send-confirmation' | 'notify-lab';
export type JobStatus = 'queued' | 'running' | 'done' | 'dead';

export type Job = {
  id: string;
  type: JobType;
  payload: Record<string, string>;
  status: JobStatus;
  /** How many times a worker has started this job. */
  attempts: number;
  /** The job is not picked up before this time (ms since the epoch). */
  runAt: number;
  createdAt: number;
  lastError?: string;
  finishedAt?: number;
};
