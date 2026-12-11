export const MAX_IMAGES = 4;
export const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export type AttachedImage = { id: string; name: string; dataUrl: string };

export function validateImage(file: File): string | null {
  if (!ACCEPTED.includes(file.type)) return 'Unsupported file. Use PNG, JPG, WebP or GIF.';
  if (file.size > MAX_BYTES) return 'That image is too large. Use one under 10 MB.';
  return null;
}

/** Downscale to max 1024px on the long edge and re-encode as JPEG 0.85 before sending. */
export function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a readable image.'));
      img.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable.'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

export type ChatImage = { name: string; dataUrl: string };

export function messageWithImages(m: { role: 'user' | 'assistant'; content: string; images?: ChatImage[] }) {
  return m;
}