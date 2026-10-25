import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, IconName } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { font } from '../../../../../../shared/src/theme/typography';

export interface EscrowNode {
  icon: IconName;
  label: string;
  /** The holding step is filled forest. */
  hold?: boolean;
}

/** `.escrow-flow`: You pay -> KalaSetu holds -> Delivered -> Artist paid. */
export const EscrowFlow: React.FC<{ nodes: EscrowNode[] }> = ({ nodes }) => (
  <View style={styles.flow} accessible accessibilityLabel={nodes.map((n) => n.label).join(', then ')}>
    {nodes.map((n, i) => (
      <React.Fragment key={n.label}>
        {i > 0 ? <View style={styles.line} /> : null}
        <View style={styles.step}>
          <View style={[styles.node, n.hold && styles.nodeHold]}>
            <Icon name={n.icon} size={16} color={n.hold ? Colors.white : Colors.forestDeep} />
          </View>
          <Text style={styles.label} numberOfLines={2}>{n.label}</Text>
        </View>
      </React.Fragment>
    ))}
  </View>
);

const styles = StyleSheet.create({
  flow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 },
  step: { width: 62, alignItems: 'center', gap: 3 },
  node: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.forestTint,
    borderWidth: 2,
    borderColor: Colors.forest,
  },
  nodeHold: { backgroundColor: Colors.forest },
  line: { flex: 1, minWidth: 4, height: 2, backgroundColor: Colors.forest, marginTop: 16 },
  label: { ...font('sans', 600), fontSize: 11.5, lineHeight: 14, color: Colors.forestDeep, textAlign: 'center' },
});
