import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, IconName } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';

interface PayOptionProps {
  title: string;
  subtitle?: string;
  /** Multi-line body (address). */
  body?: string;
  icon?: IconName;
  selected: boolean;
  /** Radio dot on the right (payment methods). */
  radio?: boolean;
  onPress?: () => void;
  right?: React.ReactNode;
}

/** `.pay-opt`: selectable 56px row, forest when chosen. */
export const PayOption: React.FC<PayOptionProps> = ({ title, subtitle, body, icon, selected, radio, onPress, right }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    accessibilityRole={radio ? 'radio' : onPress ? 'button' : undefined}
    accessibilityState={radio ? { checked: selected } : undefined}
    accessibilityLabel={[title, subtitle, body].filter(Boolean).join(', ')}
    style={({ pressed }) => [styles.opt, selected && styles.on, pressed && { opacity: 0.9 }]}
  >
    {icon ? <Icon name={icon} size={20} color={selected ? Colors.forestDeep : Colors.maroon} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      {body ? <Text style={styles.body}>{body}</Text> : null}
    </View>
    {right}
    {radio ? <View style={[styles.rd, selected && styles.rdOn]} /> : null}
  </Pressable>
);

const styles = StyleSheet.create({
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 56,
    backgroundColor: Colors.paper,
  },
  on: { borderColor: Colors.forest, backgroundColor: Colors.forestTint },
  title: { ...font('sans', 600), fontSize: 15.5, lineHeight: 20, color: Colors.ink },
  sub: { ...font('sans', 500), fontSize: 13.5, lineHeight: 18, color: Colors.muted },
  body: { ...font('sans', 500), fontSize: 14.5, lineHeight: 20, color: Colors.ink },
  rd: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.radioBorder },
  rdOn: { borderWidth: 7, borderColor: Colors.forest, backgroundColor: Colors.white },
});
