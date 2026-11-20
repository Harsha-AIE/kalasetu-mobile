import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { t } from '../../../i18n';

export type PhotoSource = 'camera' | 'library';

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
  mimeType: string;
  name: string;
}

/** A problem the artist can fix (permission, size, format). The message is ready to show. */
export class PhotoPickError extends Error {}

/** BUILD_PLAN 8: high quality, JPEG/PNG/WebP, at least 1200 px on the long side. */
export const MIN_LONG_SIDE = 1200;
/** Larger photos are scaled down before upload so they send quickly on mobile data. */
export const MAX_LONG_SIDE = 2400;

const ALLOWED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const CONVERTIBLE = ['image/heic', 'image/heif'];

const extFor = (mime: string) => (mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg');

/**
 * Web: "Take photo" must open the device camera, not the file picker.
 * expo-image-picker on web only opens an <input type=file> (which looks like
 * "upload photo"), so we drive the camera directly with getUserMedia and
 * snapshot the video into a JPEG.
 */
const fromWebCamera = (): Promise<PickedPhoto | null> =>
  new Promise((resolve, reject) => {
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.getUserMedia) {
      reject(new PhotoPickError(t('upload.cameraDenied')));
      return;
    }

    const root = document.createElement('div');
    root.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:#171310;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;';
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = 'width:100%;max-width:640px;border-radius:12px;background:#000;';
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:12px;';
    const capture = document.createElement('button');
    capture.textContent = t('upload.takePhoto');
    capture.style.cssText =
      'padding:12px 24px;border-radius:999px;border:0;background:#E0603C;color:#fff;font:600 16px sans-serif;';
    const cancel = document.createElement('button');
    cancel.textContent = t('common.cancel');
    cancel.style.cssText =
      'padding:12px 24px;border-radius:999px;border:1.5px solid #8a3d2a;background:transparent;color:#E0B49C;font:600 16px sans-serif;';
    bar.append(capture, cancel);
    root.append(video, bar);
    document.body.appendChild(root);

    let stream: MediaStream | null = null;
    const cleanup = () => {
      stream?.getTracks().forEach((track) => track.stop());
      root.remove();
    };

    cancel.onclick = () => {
      cleanup();
      resolve(null);
    };
    capture.onclick = () => {
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(video, 0, 0, width, height);
      const uri = canvas.toDataURL('image/jpeg', 0.9);
      cleanup();
      resolve({ uri, width, height, mimeType: 'image/jpeg', name: `camera-${Date.now()}.jpg` });
    };

    mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        stream = s;
        video.srcObject = s;
        video.play().catch(() => undefined);
      })
      .catch(() => {
        cleanup();
        reject(new PhotoPickError(t('upload.cameraDenied')));
      });
  });

export interface PickOptions {
  /** Minimum long side in px. 0 skips the check (documents). */
  minLongSide?: number;
  maxLongSide?: number;
  /** File name stem, e.g. "front". */
  name?: string;
}

/**
 * Opens the camera or gallery and returns a photo that meets the upload rules,
 * or null when the artist cancels. Throws PhotoPickError with a readable message.
 */
export async function pickPhoto(source: PhotoSource, opts: PickOptions = {}): Promise<PickedPhoto | null> {
  const minLongSide = opts.minLongSide ?? MIN_LONG_SIDE;
  const maxLongSide = opts.maxLongSide ?? MAX_LONG_SIDE;

  if (source === 'camera') {
    // On web, go straight to the real device camera (see fromWebCamera).
    if (Platform.OS === 'web') return fromWebCamera();
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PhotoPickError(t('upload.cameraDenied'));
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new PhotoPickError(t('upload.galleryDenied'));
  }

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, allowsEditing: false };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  const mime = (asset.mimeType ?? 'image/jpeg').toLowerCase();
  const needsConvert = CONVERTIBLE.includes(mime);
  if (!ALLOWED.includes(mime) && !needsConvert) throw new PhotoPickError(t('upload.photoBadFormat'));

  const w = asset.width ?? 0;
  const h = asset.height ?? 0;
  const longSide = Math.max(w, h);
  // Width is unknown on some web pickers; the server checks again.
  if (minLongSide > 0 && longSide > 0 && longSide < minLongSide) {
    throw new PhotoPickError(t('upload.photoTooSmall', { w, h, px: minLongSide }));
  }

  const stem = opts.name ?? 'photo';
  const tooBig = longSide > maxLongSide;
  if (!tooBig && !needsConvert) {
    return { uri: asset.uri, width: w, height: h, mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime, name: `${stem}.${extFor(mime)}` };
  }

  try {
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (tooBig) ctx.resize(w >= h ? { width: maxLongSide } : { height: maxLongSide });
    const ref = await ctx.renderAsync();
    const saved = await ref.saveAsync({ compress: 0.88, format: SaveFormat.JPEG });
    return { uri: saved.uri, width: saved.width, height: saved.height, mimeType: 'image/jpeg', name: `${stem}.jpg` };
  } catch {
    if (needsConvert) throw new PhotoPickError(t('upload.photoBadFormat'));
    // Resizing is only an optimisation; send the original.
    return { uri: asset.uri, width: w, height: h, mimeType: mime, name: `${stem}.${extFor(mime)}` };
  }
}

/** "Sharp" from 2000 px, "Good" from the minimum. */
export const photoQuality = (width?: number, height?: number): string | null => {
  const long = Math.max(width ?? 0, height ?? 0);
  if (!long) return null;
  return long >= 2000 ? t('upload.qualitySharp') : t('upload.qualityGood');
};
