import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '../theme/colors';
import { Radius } from '../theme/spacing';
import { GoldFill } from './GoldFill';

export interface SectionPanelProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Golden gradient panel that wraps one feed section (its heading plus content),
 * following the "Featured brands" reference: pale cream at the top shading into
 * warm gold at the bottom, with a gold frame and an inset hairline.
 */
export const SectionPanel: React.FC<SectionPanelProps> = ({ children, style }) => (
  <View style={[styles.panel, style]}>
    <GoldFill />
    <View pointerEvents="none" style={styles.frame} />
    <View style={styles.content}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1.5,
    borderColor: Colors.goldPanelEdge,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  frame: {
    position: 'absolute',
    top: 5,
    left: 5,
    right: 5,
    bottom: 5,
    borderWidth: 1,
    borderColor: Colors.goldPanelHairline,
    borderRadius: Radius.lg - 4,
  },
  content: { padding: 14, gap: 12 },
});
