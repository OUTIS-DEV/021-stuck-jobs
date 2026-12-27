import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app';
import type { Clock } from '../src/clock';
import { createLogger } from '../src/logger';
import { createSystem, type System } from '../src/system';

/** A clock the tests move by hand. Waiting (sleep) moves it forward at once. */
export class FakeClock implements Clock {
  private time = Date.UTC(2026, 2, 14, 9, 40);
  now(): number { return this.time; }
  async sleep(ms: number): Promise<void> { this.time += ms; }
  advance(ms: number): void { this.time += ms; }
}

export type TestShop = System & { clock: FakeClock; logs: string[] };

export function createTestShop(): TestShop {
  const clock = new FakeClock();
  const logs: string[] = [];
  const system = createSystem(clock, createLogger(clock, (line) => logs.push(line)), { latencyMs: 20 });
  return { ...system, clock, logs };
}

/**
 * Lets the worker run: it takes the next ready job each step, and when nothing
 * is ready, half a second passes. 400 steps cover at least three minutes.
 */
export async function runWorker(shop: TestShop, steps = 400, idleMs = 500): Promise<void> {
  for (let step = 0; step < steps; step += 1) {
    if (!(await shop.worker.runOnce())) shop.clock.advance(idleMs);
  }
}

/** The order with the cut-off phone photo, ph_2093. */
export function orderWithBrokenPhoto(shop: TestShop) {
  return shop.orders.create('maya.osei@example.test', ['ph_2093', 'ph_2091']);
}

export function renderCallsFor(shop: TestShop, photoId: string): number[] {
  return shop.images.renderCalls.filter((call) => call.photoId === photoId).map((call) => call.at);
}

export type RunningApi = { url: string; shop: TestShop; close: () => Promise<void> };

export async function startApi(): Promise<RunningApi> {
  const shop = createTestShop();
  const server = createApp(shop, () => undefined).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    shop,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
