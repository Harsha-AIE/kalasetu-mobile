/**
 * Full-screen photo preview. Tapping any verification thumbnail opens this
 * so the artist can check the image before confirming.
 */
import React from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { toImageSource } from '../../../../../shared/src/utils/images';
import { Icon } from '../../../../../shared/src/ui';

export const PhotoLightbox: React.FC<{ uri?: string | null; onClose: () => void }> = ({ uri, onClose }) => {
  const src = toImageSource(uri);
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photo">
        {src ? <Image source={src} style={styles.img} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
        <View style={styles.close} pointerEvents="none">
          <Icon name="x" size={24} color={Colors.white} />
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(10,8,7,0.92)', alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '82%' },
  close: { position: 'absolute', top: 48, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
});
