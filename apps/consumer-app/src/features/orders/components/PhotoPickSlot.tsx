import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { PhotoSlot } from '../../../../../../shared/src/ui';

export interface SlotState {
  localUri: string | null;
  url: string | null;
  uploading: boolean;
  error: string | null;
}

export const emptySlot = (): SlotState => ({ localUri: null, url: null, uploading: false, error: null });

export interface PhotoPickSlotProps {
  /** Role shown on the tile ("Corner", "Whole piece"). */
  role: string;
  hint: string;
  slot: SlotState;
  onPick: () => void;
  onRemove: () => void;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** PhotoSlot plus an upload spinner. Tapping a filled slot replaces the photo. */
export const PhotoPickSlot: React.FC<PhotoPickSlotProps> = ({ role, hint, slot, onPick, onRemove, height = 112, style }) => (
  <View style={[styles.wrap, style]}>
    <PhotoSlot
      label={role}
      hint={hint}
      source={slot.localUri ?? slot.url}
      onPress={slot.uploading ? undefined : onPick}
      onRemove={slot.localUri && !slot.uploading ? onRemove : undefined}
      error={slot.error ?? undefined}
      height={height}
    />
    {slot.uploading ? (
      <View style={styles.busy} pointerEvents="none">
        <ActivityIndicator color={Colors.white} />
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  busy: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(43,23,16,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
