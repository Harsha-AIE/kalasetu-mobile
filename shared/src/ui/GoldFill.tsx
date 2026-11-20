import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../theme/colors';

/**
 * Gold gradient fill for a container. Render it as the first child of a view
 * with `overflow: 'hidden'` (and usually a border); it paints behind the
 * siblings that follow it.
 *
 * The ramp runs top → bottom rather than diagonally: on wide, short cards a
 * diagonal vector lies almost along the width, so the colour saturates by
 * mid-card and the left side stays near the page cream (it reads as unfilled).
 * A vertical ramp gives every column the full pale → gold range.
 *
 * Each instance owns its gradient id: react-native-svg resolves `url(#id)`, so
 * a fixed id would make every surface paint the first one's gradient.
 */
export const GoldFill: React.FC = () => {
  const rawId = React.useId();
  const gradientId = `gold-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Colors.goldPanelTop} />
          <Stop offset="0.55" stopColor={Colors.goldPanelMid} />
          <Stop offset="1" stopColor={Colors.goldPanelBottom} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
    </Svg>
  );
};
