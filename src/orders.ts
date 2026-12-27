import type { JobStore } from './queue/jobStore';

export type Order = { id: string; email: string; photoIds: string[]; createdAt: number };

/** Taking an order is instant; the slow work is queued for the worker. */
export class Orders {
  private readonly orders = new Map<string, Order>();
  private sequence = 1040;

  constructor(private readonly store: JobStore, private readonly now: () => number) {}

  create(email: string, photoIds: string[]): Order {
    this.sequence += 1;
    const order: Order = { id: `ord_${this.sequence}`, email, photoIds, createdAt: this.now() };
    this.orders.set(order.id, order);
    for (const photoId of photoIds) this.store.enqueue('render-preview', { orderId: order.id, photoId });
    this.store.enqueue('send-confirmation', { orderId: order.id, email });
    this.store.enqueue('notify-lab', { orderId: order.id });
    return order;
  }

  get(id: string): Order | undefined {
    return this.orders.get(id);
  }
}
