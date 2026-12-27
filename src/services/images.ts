import type { Clock } from '../clock';

export type Photo = { id: string; fileName: string; bytes: string };

/**
 * The image service that renders print previews. Photos are stored with a
 * short header that says what format they are in.
 */
export class ImageService {
  readonly previews = new Map<string, string>();
  readonly renderCalls: { photoId: string; at: number }[] = [];

  constructor(private readonly photos: Map<string, Photo>, private readonly clock: Clock, private readonly latencyMs: number) {}

  async renderPreview(photoId: string): Promise<void> {
    this.renderCalls.push({ photoId, at: this.clock.now() });
    await this.clock.sleep(this.latencyMs);
    const photo = this.photos.get(photoId);
    if (!photo) throw new Error(`Photo ${photoId} not found`);
    if (photo.bytes.startsWith('JPEG:') || photo.bytes.startsWith('PNG:')) {
      this.previews.set(photoId, `preview-of-${photo.fileName}`);
      return;
    }
    if (photo.bytes.startsWith('HEIC:') && photo.bytes.length < 12) {
      throw new Error(`Unsupported image: HEIC header truncated (${photo.fileName})`);
    }
    throw new Error(`Unsupported image format (${photo.fileName})`);
  }
}
