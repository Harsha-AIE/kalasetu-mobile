import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { Colors } from '../../theme/colors';
import { ICONS, IconName } from './paths';

export type { IconName } from './paths';

export interface IconProps {
  name: IconName;
  /** Box size in px. Design sizes: 16 (sm), 20 (default), 26 (lg). */
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Fill the shape with `color` too (filled star, saved heart). */
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const TAGS = {
  path: Path,
  circle: Circle,
  rect: Rect,
  polygon: Polygon,
  line: Line,
  polyline: Polyline,
} as const;

export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  color = Colors.maroon,
  strokeWidth = 2,
  filled = false,
  style,
  accessibilityLabel,
}) => {
  const def = ICONS[name];
  if (!def) return null;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={def.vb}
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      accessibilityLabel={accessibilityLabel}
      accessible={!!accessibilityLabel}
    >
      {def.els.map(([tag, attrs], i) => {
        const El = TAGS[tag] as React.ComponentType<any>;
        const props: Record<string, string> = { ...attrs };
        if (props.fill === 'currentColor') {
          props.fill = color;
          // Filled glyphs (QR modules, palette dots) carry no stroke of their own.
          if (name === 'qrcode') props.stroke = 'none';
        }
        return <El key={i} {...props} />;
      })}
    </Svg>
  );
};
