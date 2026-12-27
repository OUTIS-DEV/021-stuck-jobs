import express from 'express';
import type { Logger } from './logger';
import type { JobStatus } from './queue/types';
import type { System } from './system';

const STATUSES: JobStatus[] = ['queued', 'running', 'done', 'dead'];

export function createApp(system: System, log: Logger) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    res.on('finish', () => log('http', `${req.method} ${req.originalUrl} ${res.statusCode}`));
    next();
  });

  app.post('/api/orders', (req, res) => {
    const { email, photoIds } = req.body ?? {};
    if (typeof email !== 'string' || !Array.isArray(photoIds) || photoIds.length === 0 || !photoIds.every((id) => typeof id === 'string')) {
      res.status(400).json({ error: 'Send an email and a non-empty list of photoIds.' });
      return;
    }
    const order = system.orders.create(email, photoIds);
    res.status(201).json({ order, jobs: system.store.list({ orderId: order.id }) });
  });

  app.get('/api/orders/:id', (req, res) => {
    const order = system.orders.get(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order, jobs: system.store.list({ orderId: order.id }) });
  });

  /** Queue health: counts per status and the job at the front of the queue. */
  app.get('/api/queue', (_req, res) => {
    res.json(system.store.stats());
  });

  app.get('/api/queue/jobs', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status as JobStatus : undefined;
    if (status && !STATUSES.includes(status)) {
      res.status(400).json({ error: `status must be one of ${STATUSES.join(', ')}` });
      return;
    }
    res.json({ jobs: system.store.list({ status }) });
  });

  /** Dead letters: jobs that will not be run again, kept for people to look at. */
  app.get('/api/queue/dead', (_req, res) => {
    res.json({ jobs: system.store.list({ status: 'dead' }) });
  });

  /** Lets the on-call engineer give up on a job by hand. */
  app.post('/api/queue/jobs/:id/bury', (req, res) => {
    const job = system.store.get(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (job.status !== 'queued') {
      res.status(409).json({ error: `Only queued jobs can be buried; this one is ${job.status}.` });
      return;
    }
    system.store.bury(job.id, `Buried by hand. Last error: ${job.lastError ?? 'none'}`);
    res.json({ job: system.store.get(job.id) });
  });

  return app;
}
