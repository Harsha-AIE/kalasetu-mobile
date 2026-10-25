import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Colors } from '../theme/colors';
import { font } from '../theme/typography';
import { MoneyChip, MoneyState } from './Chips';
import { Icon, IconName } from './icons/Icon';

export type TimelineStepState = 'done' | 'now' | 'future';

export interface TimelineStep {
  key?: string;
  title: string;
  body?: string;
  state: TimelineStepState;
  /** Icon in the dot for `now` / `future` steps (done steps show a check). */
  icon?: IconName;
  /** Kala Raksha money chip under the step: where the rupees are at this point. */
  money?: { state: MoneyState; label: string };
}

export interface TimelineProps {
  steps: TimelineStep[];
  style?: StyleProp<ViewStyle>;
}

/** Vertical order timeline (`.tl` in the design) with a money chip per step. */
export const Timeline: React.FC<TimelineProps> = ({ steps, style }) => (
  <View style={style} accessibilityRole="list">
    {steps.map((s, i) => {
      const last = i === steps.length - 1;
      const done = s.state === 'done';
      const now = s.state === 'now';
      return (
        <View key={s.key ?? `${i}-${s.title}`} style={[styles.item, last && { paddingBottom: 0 }]}>
          {!last ? <View style={[styles.rail, done && { backgroundColor: Colors.forest }]} /> : null}
          <View style={[styles.dot, done && styles.dotDone, now && styles.dotNow]}>
            <Icon
              name={done ? 'check' : s.icon ?? 'clock'}
              size={16}
              color={done ? Colors.white : now ? Colors.maroon : Colors.muted}
            />
          </View>
          <Text style={styles.title}>{s.title}</Text>
          {s.body ? <Text style={styles.body}>{s.body}</Text> : null}
          {s.money ? (
            <MoneyChip
              state={s.state === 'future' ? 'soon' : s.money.state}
              label={s.money.label}
              style={{ marginTop: 5 }}
            />
          ) : null}
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  item: { position: 'relative', paddingLeft: 42, paddingBottom: 18 },
  rail: { position: 'absolute', left: 13, top: 28, bottom: -2, width: 2, backgroundColor: Colors.line },
  dot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.creamDeep,
    borderWidth: 2,
    borderColor: Colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  dotNow: { backgroundColor: Colors.marigold, borderColor: Colors.maroon },
  title: { ...font('sans', 600), fontSize: 16, lineHeight: 21, color: Colors.ink },
  body: { ...font('sans', 400), fontSize: 13.5, lineHeight: 19, color: Colors.muted },
});
