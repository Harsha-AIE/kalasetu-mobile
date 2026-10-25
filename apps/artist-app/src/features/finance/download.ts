/**
 * A10 downloads: fetch a statement / invoice / receipt PDF with the artist's
 * token, then hand it to the share sheet (save to Files, WhatsApp, print).
 * The backend answers 501 `pdf_unavailable` until PDFs are switched on; that
 * comes back as 'coming_soon' so the screen can say so calmly.
 */
import { Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { API_BASE_URL, getAuthToken, isMockMode } from '../../../../../shared/src/utils/api';
import type { StatementDownload } from '../../../../../shared/src/api';

export type DownloadResult = 'shared' | 'saved' | 'coming_soon' | 'failed';

/** `downloads[].url` is relative to /api/v1 and may point at the JSON route; always ask for the PDF. */
export function pdfUrlFor(d: StatementDownload): string {
  let path = d.url.trim();
  if (/^https?:\/\//i.test(path)) return path;
  path = path.replace(/^\/?api\/v1/, '');
  if (!path.startsWith('/')) path = `/${path}`;
  const isPdf = /(\.pdf|\/pdf)(\?|$)/i.test(path);
  if (!isPdf) path = d.kind === 'payout_receipt' ? `${path}/receipt.pdf` : `${path}/pdf`;
  return `${API_BASE_URL}${path}`;
}

const fileNameFor = (d: StatementDownload) =>
  `${d.label.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'kalasetu'}.pdf`;

export async function downloadPdf(d: StatementDownload): Promise<DownloadResult> {
  // Sample data has no real files behind it.
  if (isMockMode()) return 'coming_soon';
  const url = pdfUrlFor(d);
  const token = getAuthToken();

  if (Platform.OS === 'web') {
    try {
      const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (res.status === 501) return 'coming_soon';
      if (!res.ok) return 'failed';
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      await Linking.openURL(href);
      return 'saved';
    } catch {
      return 'failed';
    }
  }

  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!dir) return 'failed';
  const target = `${dir}${fileNameFor(d)}`;
  try {
    const res = await FileSystem.downloadAsync(url, target, {
      headers: { Accept: 'application/pdf', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    const type = (res.headers['Content-Type'] ?? res.headers['content-type'] ?? '').toLowerCase();
    if (res.status === 501 || (res.status < 300 && type.includes('json'))) {
      await FileSystem.deleteAsync(res.uri, { idempotent: true }).catch(() => undefined);
      return 'coming_soon';
    }
    if (res.status >= 300) {
      await FileSystem.deleteAsync(res.uri, { idempotent: true }).catch(() => undefined);
      return 'failed';
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(res.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: d.label });
      return 'shared';
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}
