import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip } from '../../../../../../shared/src/ui';

export interface ChoiceOption<K extends string> {
  key: K;
  label: string;
}

/** Single choice as large wrapping chips (easier than a dropdown for low-literacy users). */
export function ChoiceChips<K extends string>({
  options,
  value,
  onChange,
}: {
  options: ChoiceOption<K>[];
  value?: K | null;
  onChange: (key: K) => void;
}) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Chip
          key={o.key}
          label={o.label}
          selected={o.key === value}
          icon={o.key === value ? 'check' : undefined}
          onPress={() => onChange(o.key)}
          style={styles.chip}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48 },
});
