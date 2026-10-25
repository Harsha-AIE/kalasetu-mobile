import { useCallback, useState } from 'react';
import type { UploadKind } from '../../../../../shared/src/api';
import { emptySlot, SlotState } from './components/PhotoPickSlot';
import { errorMessage } from './orderHelpers';
import { pickAndUploadPhoto } from './photoPicker';

/** State for N photo slots that upload as soon as a photo is chosen. */
export function usePhotoSlots(count: number, kind: UploadKind) {
  const [slots, setSlots] = useState<SlotState[]>(() => Array.from({ length: count }, emptySlot));

  const patch = useCallback((i: number, p: Partial<SlotState>) => {
    setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  }, []);

  const pick = useCallback(
    async (i: number) => {
      try {
        const res = await pickAndUploadPhoto(kind, (localUri) =>
          patch(i, { localUri, url: null, uploading: true, error: null }),
        );
        if (res) patch(i, { localUri: res.localUri, url: res.url, uploading: false, error: null });
      } catch (err) {
        patch(i, { uploading: false, url: null, error: errorMessage(err) });
      }
    },
    [kind, patch],
  );

  const remove = useCallback((i: number) => patch(i, emptySlot()), [patch]);

  const urls = slots.map((s) => s.url).filter((u): u is string => !!u);
  const uploading = slots.some((s) => s.uploading);
  const dirty = slots.some((s) => s.localUri);

  return { slots, pick, remove, urls, uploading, dirty };
}
