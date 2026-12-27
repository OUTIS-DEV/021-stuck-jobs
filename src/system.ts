import type { Clock } from './clock';
import { createHandlers } from './jobs/handlers';
import type { Logger } from './logger';
import { Orders } from './orders';
import { JobStore } from './queue/jobStore';
import { Worker } from './queue/worker';
import { ImageService, type Photo } from './services/images';
import { Mailer } from './services/mailer';
import { PrintLab } from './services/printLab';

/** Uploaded photos. ph_2093 came from a phone upload that was cut off. */
export const PHOTOS: Photo[] = [
  { id: 'ph_2091', fileName: 'harbour-sunrise.jpg', bytes: 'JPEG:ffd8ffe0…' },
  { id: 'ph_2092', fileName: 'grandma-90th.png', bytes: 'PNG:89504e47…' },
  { id: 'ph_2093', fileName: 'IMG_4471.HEIC', bytes: 'HEIC:0000' },
  { id: 'ph_2094', fileName: 'puppy.jpg', bytes: 'JPEG:ffd8ffe1…' },
  { id: 'ph_2095', fileName: 'wedding-arch.jpg', bytes: 'JPEG:ffd8ffe2…' },
];

/** Builds the whole shop: job store, services, worker and orders. */
export function createSystem(clock: Clock, log: Logger, options: { latencyMs: number }) {
  const photos = new Map(PHOTOS.map((photo) => [photo.id, photo]));
  const store = new JobStore(clock);
  const images = new ImageService(photos, clock, options.latencyMs);
  const mailer = new Mailer(clock, options.latencyMs);
  const lab = new PrintLab(clock, options.latencyMs);
  const worker = new Worker(store, createHandlers({ images, mailer, lab }), clock, log);
  const orders = new Orders(store, () => clock.now());
  return { store, images, mailer, lab, worker, orders };
}

export type System = ReturnType<typeof createSystem>;
