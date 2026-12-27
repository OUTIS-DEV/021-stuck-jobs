import type { JobHandlers } from '../queue/worker';
import type { ImageService } from '../services/images';
import type { Mailer } from '../services/mailer';
import type { PrintLab } from '../services/printLab';

export function createHandlers(services: { images: ImageService; mailer: Mailer; lab: PrintLab }): JobHandlers {
  return {
    'render-preview': (payload) => services.images.renderPreview(payload.photoId),
    'send-confirmation': (payload) => services.mailer.send(payload.email, `Your Fernhill Prints order ${payload.orderId} is confirmed`),
    'notify-lab': (payload) => services.lab.notify(payload.orderId),
  };
}
