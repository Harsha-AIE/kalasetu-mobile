/**
 * Shared helpers for the artist order, money, help, review, profile and story
 * screens (A7-A13, A-SIG1): remote loading, a bottom sheet, photo pick + upload,
 * thumbnails and date formatting.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { ImageLike, toImageSource } from '../../../../../shared/src/utils/images';
import { ApiError, uploadFile } from '../../../../../shared/src/utils/api';
import { Button, EmptyState, Icon, IconButton, KText, type IconName } from '../../../../../shared/src/ui';
import type { UploadKind } from '../../../../../shared/src/api';
import { t } from '../../i18n';

/* ---------------- errors ---------------- */

export const errorMessage = (err: unknown): string => {
  if (err instanceof ApiError) {
    if (err.code === 'network') return t('common.errorNetwork');
    return err.message || t('common.errorGeneric');
  }
  return t('common.errorGeneric');
};

/* ---------------- useRemote: load + refresh + retry ---------------- */

export interface Remote<T> {
  data: T | null;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  /** Pull-to-refresh: keeps the current data on screen while loading. */
  refresh: () => void;
  /** Reload quietly (after a mutation). */
  reload: () => Promise<void>;
}

export function useRemote<T>(loader: () => Promise<T>, deps: React.DependencyList = []): Remote<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(async (mode: 'initial' | 'refresh' | 'quiet') => {
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const result = await loaderRef.current();
      if (!alive.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (!alive.current) return;
      setError(errorMessage(err));
    } finally {
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    run('initial');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return {
    data,
    setData,
    loading,
    refreshing,
    error,
    refresh: () => run('refresh'),
    reload: () => run('quiet'),
  };
}

/** Spinner on first load, a retry panel on failure, the content otherwise. */
export const LoadGate: React.FC<{
  remote: Pick<Remote<unknown>, 'data' | 'loading' | 'error' | 'refresh'>;
  children: React.ReactNode;
}> = ({ remote, children }) => {
  if (remote.data == null && remote.loading) {
    return (
      <View style={styles.center} accessibilityLabel={t('common.loading')}>
        <ActivityIndicator color={Colors.terracotta} size="large" />
      </View>
    );
  }
  if (remote.data == null && remote.error) {
    return (
      <EmptyState icon="wifi-off" title={t('common.errorGeneric')} body={remote.error}>
        <Button title={t('common.retry')} icon="refresh" variant="secondary" block onPress={remote.refresh} />
      </EmptyState>
    );
  }
  return <>{children}</>;
};

/** A one-line success or error message that sits above a CTA. */
export const Notice: React.FC<{ tone: 'good' | 'bad' | 'info'; text: string; style?: StyleProp<ViewStyle> }> = ({ tone, text, style }) => {
  const c =
    tone === 'good'
      ? { bg: Colors.forestTint, fg: Colors.forestDeep, icon: 'check' as IconName }
      : tone === 'bad'
        ? { bg: Colors.roseTint, fg: Colors.roseInk, icon: 'alert' as IconName }
        : { bg: Colors.amberTint, fg: Colors.amberInk, icon: 'clock' as IconName };
  return (
    <View style={[styles.notice, { backgroundColor: c.bg }, style]} accessibilityLiveRegion="polite">
      <Icon name={c.icon} size={18} color={c.fg} />
      <KText variant="bodySm" color={c.fg} weight={600} style={{ flex: 1 }}>
        {text}
      </KText>
    </View>
  );
};

/* ---------------- Thumb (artwork image with a fallback tile) ---------------- */

export const Thumb: React.FC<{ source?: ImageLike; size?: number; radius?: number; style?: StyleProp<ViewStyle> }> = ({
  source,
  size = 56,
  radius = 12,
  style,
}) => {
  const src = toImageSource(source);
  return (
    <View style={[{ width: size, height: size, borderRadius: radius }, styles.thumb, style]}>
      {src ? (
        <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <Icon name="frame-arch" size={size * 0.5} color={Colors.terracotta} />
      )}
    </View>
  );
};

/* ---------------- Sheet (bottom modal) ---------------- */

export const Sheet: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Fixed actions under the scrolling body. */
  footer?: React.ReactNode;
}> = ({ visible, title, onClose, children, footer }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
          <View style={styles.grabber} />
          <View style={styles.sheetHead}>
            <KText variant="h2" style={{ flex: 1 }} accessibilityRole="header">
              {title}
            </KText>
            <IconButton icon="x" label={t('common.close')} onPress={onClose} size={48} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ gap: 8, paddingTop: 8 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ---------------- photos: pick from camera or gallery, then upload ---------------- */

const fromCamera = async (): Promise<ImagePicker.ImagePickerAsset | null> => {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  return res.canceled ? null : res.assets[0] ?? null;
};

const fromGallery = async (): Promise<ImagePicker.ImagePickerAsset | null> => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
  return res.canceled ? null : res.assets[0] ?? null;
};

/**
 * Web: the browser file picker is not a camera. Capture with getUserMedia so
 * the "Take photo" option really uses the device camera on the web build too.
 */
const fromWebCamera = (): Promise<ImagePicker.ImagePickerAsset | null> =>
  new Promise((resolve) => {
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.getUserMedia) {
      resolve(null);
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
    capture.textContent = t('pickup.takePhoto');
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
      const uri = canvas.toDataURL('image/jpeg', 0.85);
      cleanup();
      resolve({ uri, width, height, type: 'image', mimeType: 'image/jpeg' });
    };

    mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        stream = s;
        video.srcObject = s;
        video.play().catch(() => undefined);
      })
      .catch(() => {
        cleanup();
        resolve(null);
      });
  });

/** Asks camera or gallery; on web the camera is a real getUserMedia capture. */
export const pickPhoto = async (): Promise<ImagePicker.ImagePickerAsset | null> => {
  if (Platform.OS === 'web') {
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (mediaDevices?.getUserMedia && typeof globalThis.confirm === 'function') {
      return globalThis.confirm(t('pickup.useCameraPrompt')) ? fromWebCamera() : fromGallery();
    }
    return fromGallery();
  }
  return new Promise((resolve) => {
    // On Android the dismiss callback can fire around a button press; make sure
    // picking "Take photo" is not cancelled before the camera returns.
    let choseButton = false;
    const finish = (value: ImagePicker.ImagePickerAsset | null) => resolve(value);
    Alert.alert(
      t('pickup.addPhotoTitle'),
      undefined,
      [
        {
          text: t('pickup.takePhoto'),
          onPress: () => {
            choseButton = true;
            fromCamera().then(finish, () => finish(null));
          },
        },
        {
          text: t('pickup.chooseGallery'),
          onPress: () => {
            choseButton = true;
            fromGallery().then(finish, () => finish(null));
          },
        },
        { text: t('common.cancel'), style: 'cancel', onPress: () => finish(null) },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          if (!choseButton) finish(null);
        },
      },
    );
  });
};

/** Picks a photo and uploads it. Returns the stored URL, or null when cancelled. */
export async function pickAndUpload(kind: UploadKind): Promise<string | null> {
  const asset = await pickPhoto();
  if (!asset) return null;
  const type = asset.mimeType ?? 'image/jpeg';
  const ext = type.split('/')[1] ?? 'jpg';
  const name = asset.fileName ?? `${kind}-${Date.now()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  const res = await uploadFile({ uri: asset.uri, name, type }, kind);
  return res.url;
}

/** Yes / no question. Uses the browser dialog on web, where Alert buttons do nothing. */
export const confirmAsk = (title: string, body: string, okLabel: string, destructive = false): Promise<boolean> => {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof globalThis.confirm === 'function' ? globalThis.confirm(`${title}\n\n${body}`) : true);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      body,
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
};

/* ---------------- dates ---------------- */

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** '2026-09' -> 'Sep 2026' (or 'September 2026' when long). */
export const formatMonth = (ym: string, long = false): string => {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${(long ? MONTHS_LONG : MONTHS_SHORT)[m - 1]} ${y}`;
};

/** ISO -> '28 Sep 2026'. */
export const formatDateYear = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
};

const hourLabel = (d: Date) => {
  const h = d.getHours();
  const m = d.getMinutes();
  const hh = h % 12 || 12;
  return `${m ? `${hh}:${String(m).padStart(2, '0')}` : hh} ${h < 12 ? 'am' : 'pm'}`;
};

/** Pickup window -> 'Sat 17 Oct, 10 am to 1 pm'. */
export const formatWindow = (start?: string | null, end?: string | null): string => {
  if (!start) return '';
  const s = new Date(start);
  if (isNaN(s.getTime())) return start;
  const day = `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][s.getDay()]} ${s.getDate()} ${MONTHS_SHORT[s.getMonth()]}`;
  if (!end) return `${day}, ${hourLabel(s)}`;
  const e = new Date(end);
  return isNaN(e.getTime()) ? `${day}, ${hourLabel(s)}` : `${day}, ${hourLabel(s)} to ${hourLabel(e)}`;
};

const styles = StyleSheet.create({
  center: { paddingVertical: 64, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 14 },
  thumb: { overflow: 'hidden', backgroundColor: Colors.creamDeep, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(43,23,16,0.45)' },
  sheet: {
    backgroundColor: Colors.cream,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '88%',
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: Colors.line, marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
});
