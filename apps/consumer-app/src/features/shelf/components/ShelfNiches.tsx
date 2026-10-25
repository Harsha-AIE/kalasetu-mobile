import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ShelfCertificate } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { ArchImage, Icon, PhotoFade } from '../../../../../../shared/src/ui';
import { formatDate } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';

const GAP = 10;
const NOOK_H = 138;

export interface ShelfNichesProps {
  certificates: ShelfCertificate[];
  onOpen: (cert: ShelfCertificate) => void;
  onEmpty: () => void;
}

const nookTag = (c: ShelfCertificate) => {
  if (c.status === 'valid') return t('shelf.onShelf');
  if (c.expectedDeliveryAt) {
    const weekday = formatDate(c.expectedDeliveryAt, true).split(' ')[0];
    return t('shelf.arriving', { day: weekday });
  }
  return t('shelf.onTheWay');
};

/**
 * Signature of C-SIG1: a row of temple-arch niches on a maroon shelf board.
 * Owned pieces fill the niches; the rest invite the next piece.
 */
export const ShelfNiches: React.FC<ShelfNichesProps> = ({ certificates, onOpen, onEmpty }) => {
  const [width, setWidth] = useState(0);
  const slots = Math.max(3, Math.ceil(certificates.length / 3) * 3);
  const nookW = width > 0 ? (width - GAP * 2) / 3 : 0;
  const rows: (ShelfCertificate | null)[][] = [];
  for (let i = 0; i < slots; i += 3) {
    rows.push([0, 1, 2].map((j) => certificates[i + j] ?? null));
  }

  return (
    <View style={styles.shelf}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="shelfbg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Colors.creamDeep} />
            <Stop offset="1" stopColor={Colors.cream} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#shelfbg)" />
      </Svg>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {nookW > 0
          ? rows.map((row, r) => (
              <View key={r}>
                <View style={styles.row}>
                  {row.map((c, j) =>
                    c ? (
                      <Pressable
                        key={c.certificateId}
                        onPress={() => onOpen(c)}
                        accessibilityRole="button"
                        accessibilityLabel={`${c.artwork.title}, ${nookTag(c)}`}
                      >
                        <ArchImage source={c.artwork.imageUrl} width={nookW} height={NOOK_H} maroonBorder bottomRadius={6}>
                          <View style={styles.tagWrap}>
                            <PhotoFade from={0} opacity={0.88} />
                            <Text style={styles.tag} numberOfLines={1}>{nookTag(c)}</Text>
                          </View>
                        </ArchImage>
                      </Pressable>
                    ) : (
                      <Pressable
                        key={`empty-${r}-${j}`}
                        onPress={onEmpty}
                        accessibilityRole="button"
                        accessibilityLabel={t('shelf.nextPieceA11y')}
                        style={[
                          styles.empty,
                          { width: nookW, borderTopLeftRadius: nookW / 2, borderTopRightRadius: nookW / 2 },
                        ]}
                      >
                        <Icon name="plus" size={22} color={Colors.radioBorder} />
                        <Text style={styles.emptyText}>{t('shelf.nextPiece')}</Text>
                      </Pressable>
                    ),
                  )}
                </View>
                <View style={styles.board} />
              </View>
            ))
          : <View style={{ height: NOOK_H + 12 }} />}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  shelf: {
    paddingTop: 18,
    paddingHorizontal: 12,
    marginHorizontal: -4,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', gap: GAP, alignItems: 'flex-end' },
  tagWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 18, paddingBottom: 5, paddingHorizontal: 4 },
  tag: { ...font('sans', 600), fontSize: 11.5, lineHeight: 14, color: Colors.white, textAlign: 'center' },
  empty: {
    height: NOOK_H,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.inputBorder,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    gap: 4,
  },
  emptyText: { ...font('sans', 600), fontSize: 12, lineHeight: 15, color: Colors.radioBorder, textAlign: 'center' },
  board: {
    height: 12,
    marginHorizontal: -12,
    marginBottom: 6,
    backgroundColor: Colors.maroon,
    borderTopWidth: 3,
    borderTopColor: Colors.maroonSoft,
    borderRadius: 3,
    shadowColor: Colors.maroon,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
});
