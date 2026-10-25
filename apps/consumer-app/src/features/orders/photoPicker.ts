import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { uploadFile } from '../../../../../shared/src/utils/api';
import type { UploadKind } from '../../../../../shared/src/api';
import { t } from '../../i18n';

/** Longest side after resizing. Keeps uploads small on mobile data. */
const MAX_SIDE = 1600;

export interface PickedPhoto {
  /** Local file, used for the preview while the upload runs. */
  localUri: string;
  /** Stored URL from POST /storage/upload. */
  url: string;
}

/** Asks camera or gallery. Resolves null when the person cancels. */
const askSource = (): Promise<'camera' | 'library' | null> =>
  new Promise((resolve) => {
    Alert.alert(
      t('photo.title'),
      undefined,
      [
        { text: t('photo.camera'), onPress: () => resolve('camera') },
        { text: t('photo.library'), onPress: () => resolve('library') },
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });

const pickRaw = async (source: 'camera' | 'library') => {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(t('photo.permissionTitle'), t('photo.permissionBody'));
    return null;
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets?.length) return null;
  return res.assets[0];
};

/** Resizes to MAX_SIDE on the long edge and re-encodes as JPEG. */
const shrink = async (asset: ImagePicker.ImagePickerAsset): Promise<string> => {
  try {
    const ctx = ImageManipulator.manipulate(asset.uri);
    const w = asset.width ?? 0;
    const h = asset.height ?? 0;
    if (w > MAX_SIDE || h > MAX_SIDE) {
      ctx.resize(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const ref = await ctx.renderAsync();
    const out = await ref.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
    return out.uri;
  } catch {
    // Manipulation is not available everywhere (web); upload the original.
    return asset.uri;
  }
};

/**
 * Lets the person take or choose one photo, shrinks it, then uploads it.
 * `onLocal` fires with the local preview before the upload finishes.
 */
export async function pickAndUploadPhoto(
  kind: UploadKind,
  onLocal?: (localUri: string) => void,
): Promise<PickedPhoto | null> {
  const source = await askSource();
  if (!source) return null;
  const asset = await pickRaw(source);
  if (!asset) return null;
  const localUri = await shrink(asset);
  onLocal?.(localUri);
  const name = `${kind}-${Date.now()}.jpg`;
  const uploaded = await uploadFile({ uri: localUri, name, type: 'image/jpeg' }, kind);
  return { localUri, url: uploaded.url };
}
