import { describe, expect, it } from 'vitest';
import { createTestShop, orderWithBrokenPhoto, renderCallsFor, runWorker } from './helpers';

describe('order jobs', () => {
  it('runs every job of a normal order', async () => {
    const shop = createTestShop();
    const order = shop.orders.create('tom.reyes@example.test', ['ph_2092', 'ph_2094']);
    await runWorker(shop, 20);
    expect(shop.store.list({ orderId: order.id }).map((job) => job.status)).toEqual(['done', 'done', 'done', 'done']);
    expect(shop.mailer.sent.map((email) => email.to)).toEqual(['tom.reyes@example.test']);
    expect(shop.lab.received).toEqual([order.id]);
  });

  it('tries again when the print lab is busy for a moment, and the order still reaches the lab', async () => {
    const shop = createTestShop();
    const order = shop.orders.create('tom.reyes@example.test', ['ph_2092']);
    shop.lab.beBusyOnceFor(order.id);
    await runWorker(shop);
    const labJob = shop.store.list({ orderId: order.id }).find((job) => job.type === 'notify-lab');
    expect(labJob).toMatchObject({ status: 'done', attempts: 2 });
    expect(shop.lab.received).toEqual([order.id]);
  });
});

describe('a job that can never succeed', () => {
  it('does not hold up the orders behind it', async () => {
    const shop = createTestShop();
    orderWithBrokenPhoto(shop);
    for (let customer = 1; customer <= 10; customer += 1) {
      shop.orders.create(`customer${customer}@example.test`, ['ph_2094']);
    }
    await runWorker(shop);
    // Every customer gets a confirmation and every order reaches the lab,
    // including Maya's: only her broken photo's preview cannot be made.
    expect(shop.mailer.sent).toHaveLength(11);
    expect(shop.lab.received).toHaveLength(11);
    expect(shop.store.list().filter((job) => job.status !== 'done').map((job) => job.payload.photoId)).toEqual(['ph_2093']);
  });

  it('waits longer before each new attempt', async () => {
    const shop = createTestShop();
    orderWithBrokenPhoto(shop);
    await runWorker(shop);
    const attempts = renderCallsFor(shop, 'ph_2093');
    expect(attempts.length).toBeGreaterThan(2);
    const waits = attempts.slice(1).map((at, index) => at - attempts[index]);
    expect(waits[0]).toBeGreaterThanOrEqual(1000);
    for (let index = 1; index < waits.length; index += 1) {
      expect(waits[index]).toBeGreaterThan(waits[index - 1]);
    }
  });

  it('is given up after 5 attempts and kept as a dead letter with its last error', async () => {
    const shop = createTestShop();
    orderWithBrokenPhoto(shop);
    await runWorker(shop);
    expect(renderCallsFor(shop, 'ph_2093')).toHaveLength(5);
    const [dead] = shop.store.list({ status: 'dead' });
    expect(dead).toMatchObject({ type: 'render-preview', attempts: 5, payload: { photoId: 'ph_2093' } });
    expect(dead.lastError).toContain('HEIC header truncated');
    expect(shop.store.stats().counts.queued).toBe(0);
  });
});
