import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Colors } from '../theme/colors';

/**
 * Gold gradient fill for a container. Render it as the first child of a view
 * with `overflow: 'hidden'` (and usually a border); it paints behind the
 * siblings that follow it.
 *
 * The fill measures its box instead of using percentage sizing. On native, a
 * percentage-sized `Svg` inside a padded card resolves `100%` against the
 * parent's content width while being laid out at the padding edge, so it stops
 * short of the right border (the web build resolves against the padding box and
 * looked correct). `onLayout` + numeric width/height gives the same full-bleed
 * result on both platforms.
 *
 * The ramp runs top → bottom: on wide, short cards a diagonal vector lies almost
 * along the width, so the colour saturates by mid-card and the left side stays
 * near the page cream (it reads as unfilled).
 *
 * Each instance owns its gradient id: react-native-svg resolves `url(#id)`, so
 * a fixed id would make every surface paint the first one's gradient.
 */
export const GoldFill: React.FC = () => {
  const rawId = React.useId();
  const gradientId = `gold-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [size, setSize] = useState({ width: 0, height: 0 });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout}>
      {size.width > 0 && size.height > 0 ? (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Colors.goldPanelTop} />
              <Stop offset="0.55" stopColor={Colors.goldPanelMid} />
              <Stop offset="1" stopColor={Colors.goldPanelBottom} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={size.width} height={size.height} fill={`url(#${gradientId})`} />
        </Svg>
      ) : null}
    </View>
  );
};
