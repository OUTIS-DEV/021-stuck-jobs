import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runWorker, startApi, type RunningApi } from './helpers';

let api: RunningApi;
beforeEach(async () => { api = await startApi(); });
afterEach(async () => { await api.close(); });

const post = (path: string, body?: unknown) => fetch(`${api.url}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const get = (path: string) => fetch(`${api.url}${path}`);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const body = async (response: Response | Promise<Response>): Promise<any> => (await response).json();

describe('orders API', () => {
  it('takes an order and queues its jobs', async () => {
    const response = await post('/api/orders', { email: 'li.wen@example.test', photoIds: ['ph_2094', 'ph_2095'] });
    expect(response.status).toBe(201);
    const { order, jobs } = await body(response);
    expect(order).toMatchObject({ email: 'li.wen@example.test', photoIds: ['ph_2094', 'ph_2095'] });
    expect(jobs.map((job: { type: string }) => job.type)).toEqual(['render-preview', 'render-preview', 'send-confirmation', 'notify-lab']);
    expect(jobs.every((job: { status: string }) => job.status === 'queued')).toBe(true);

    const found = await get(`/api/orders/${order.id}`);
    expect(found.status).toBe(200);
    expect((await body(found)).jobs).toHaveLength(4);
  });

  it('refuses an order without an email or photos, and an unknown order', async () => {
    expect((await post('/api/orders', { email: 'a@example.test', photoIds: [] })).status).toBe(400);
    expect((await post('/api/orders', { photoIds: ['ph_2094'] })).status).toBe(400);
    expect((await get('/api/orders/ord_9999')).status).toBe(404);
  });
});

describe('queue API', () => {
  it('reports counts and the job at the front of the queue', async () => {
    await post('/api/orders', { email: 'li.wen@example.test', photoIds: ['ph_2094'] });
    const stats = await body(get('/api/queue'));
    expect(stats.counts).toEqual({ queued: 3, running: 0, done: 0, dead: 0 });
    expect(stats.oldestQueuedJob).toMatchObject({ type: 'render-preview', attempts: 0 });
    expect((await get('/api/queue/jobs?status=lost')).status).toBe(400);
  });

  it('lets the on-call engineer bury a queued job by hand', async () => {
    const { jobs } = await body(post('/api/orders', { email: 'li.wen@example.test', photoIds: ['ph_2094'] }));
    const buried = await post(`/api/queue/jobs/${jobs[0].id}/bury`);
    expect(buried.status).toBe(200);
    expect((await body(buried)).job).toMatchObject({ status: 'dead' });
    expect((await body(get('/api/queue/dead'))).jobs.map((job: { id: string }) => job.id)).toEqual([jobs[0].id]);

    await runWorker(api.shop, 10);
    expect((await post(`/api/queue/jobs/${jobs[1].id}/bury`)).status).toBe(409);
    expect((await post('/api/queue/jobs/job_9999/bury')).status).toBe(404);
    // A buried job is never run.
    expect(api.shop.images.renderCalls).toHaveLength(0);
  });
});
