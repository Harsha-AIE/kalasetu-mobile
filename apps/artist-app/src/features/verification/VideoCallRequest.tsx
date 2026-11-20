import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../shared/src/theme/spacing';
import { font } from '../../../../../shared/src/theme/typography';
import { formatDate, formatTime } from '../../../../../shared/src/utils/format';
import { Button, Chip, Icon, KText, TrustStrip } from '../../../../../shared/src/ui';
import type { VerificationCheck, VerificationCheckSubmission } from '../../../../../shared/src/api';
import { t } from '../../i18n';

type Slot = 'morning' | 'afternoon' | 'evening';

const SLOTS: { key: Slot; time: string; label: () => string }[] = [
  { key: 'morning', time: '10:00', label: () => t('verification.slotMorning') },
  { key: 'afternoon', time: '14:00', label: () => t('verification.slotAfternoon') },
  { key: 'evening', time: '17:00', label: () => t('verification.slotEvening') },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const dayLabel = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return y && m && d ? formatDate(new Date(y, m - 1, d), true) : key;
};

const slotForTime = (iso: string): Slot | null => {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):/.exec(iso);
  if (!match) return null;
  const hour = Number(match[2]);
  if (hour < 12) return 'morning';
  if (hour < 15) return 'afternoon';
  return 'evening';
};

/** First requested slot, split into day + slot parts (null when not requested). */
const requestedFrom = (check: VerificationCheck) => {
  const raw = check.details?.preferredSlots;
  if (!Array.isArray(raw) || !raw.length || typeof raw[0] !== 'string') return null;
  const iso = raw[0] as string;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):/.exec(iso);
  if (!match) return null;
  return { iso, day: match[1], slot: slotForTime(iso) };
};

/** Inline calendar limited to the next 30 days. */
const DayCalendar: React.FC<{
  selected: string | null;
  minKey: string;
  maxKey: string;
  onSelect: (key: string) => void;
}> = ({ selected, minKey, maxKey, onSelect }) => {
  const minDate = useMemo(() => {
    const [y, m, d] = minKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [minKey]);
  const maxDate = useMemo(() => {
    const [y, m, d] = maxKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [maxKey]);

  const [cursor, setCursor] = useState(() => new Date(minDate.getFullYear(), minDate.getMonth(), 1));

  const y = cursor.getFullYear();
  const m = cursor.getMonth();
  const startDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m, d));

  const canPrev = !(y === minDate.getFullYear() && m === minDate.getMonth());
  const canNext = !(y === maxDate.getFullYear() && m === maxDate.getMonth());

  return (
    <View style={styles.calendar}>
      <View style={styles.calHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('verification.prevMonth')}
          onPress={() => canPrev && setCursor(new Date(y, m - 1, 1))}
          hitSlop={8}
          style={[styles.calNav, !canPrev && { opacity: 0.3 }]}
          disabled={!canPrev}
        >
          <Icon name="chev-l" size={20} color={Colors.maroon} />
        </Pressable>
        <KText variant="bodyLg" weight={700} style={styles.calTitle}>
          {MONTHS[m]} {y}
        </KText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('verification.nextMonth')}
          onPress={() => canNext && setCursor(new Date(y, m + 1, 1))}
          hitSlop={8}
          style={[styles.calNav, !canNext && { opacity: 0.3 }]}
          disabled={!canNext}
        >
          <Icon name="chev-r" size={20} color={Colors.maroon} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={styles.weekLabel}>{w}</Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell, i) => {
          if (!cell) return <View key={`b${i}`} style={styles.cell} />;
          const key = toKey(cell);
          const enabled = key >= minKey && key <= maxKey;
          const isSelected = key === selected;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={formatDate(cell, true)}
              disabled={!enabled}
              onPress={() => onSelect(key)}
              style={[
                styles.cell,
                styles.day,
                isSelected && styles.daySelected,
                !enabled && { opacity: 0.25 },
              ]}
            >
              <Text style={[styles.dayText, isSelected && { color: Colors.white }]}>{cell.getDate()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export interface VideoCallRequestProps {
  check: VerificationCheck;
  busy: boolean;
  /** True while the admin desk is verifying: no changes allowed. */
  locked?: boolean;
  onSubmit: (input: VerificationCheckSubmission) => void;
}

/** A2 check 5: the artist asks for a video call by picking any day in the next 30 and a time. */
export const VideoCallRequest: React.FC<VideoCallRequestProps> = ({ check, busy, locked, onSubmit }) => {
  const requested = requestedFrom(check);
  const hasRequest = (check.status === 'uploaded' || check.status === 'submitted') && !!requested;

  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const today = useMemo(() => {
    const d = new Date();
    return toKey(d);
  }, []);
  const maxKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return toKey(d);
  }, []);
  const nowMinutes = useMemo(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }, []);

  /** A time slot is unavailable once its window has passed today (future days keep all slots). */
  const slotUnavailable = (slotKey: Slot, forDay: string | null = day) => {
    if (!forDay || forDay !== today) return false;
    const [h, m] = SLOTS.find((s) => s.key === slotKey)!.time.split(':').map(Number);
    return nowMinutes >= h * 60 + m;
  };

  if (check.status === 'verified') return null;

  if (hasRequest && !editing) {
    const requestedSlot = SLOTS.find((s) => s.key === requested!.slot);
    return (
      <View style={styles.wrap}>
        <TrustStrip
          icon="calendar"
          text={t('verification.videoRequested', {
            day: dayLabel(requested!.day),
            slot: requestedSlot?.label() ?? formatTime(requested!.iso),
          })}
        />
        {!locked ? (
          <Button title={t('verification.videoChange')} variant="secondary" icon="edit" onPress={() => setEditing(true)} />
        ) : null}
      </View>
    );
  }

  const send = () => {
    if (!day || !slot) {
      setError(t('verification.videoNeedBoth'));
      return;
    }
    setError(null);
    // Backend expects 1-3 future ISO datetimes with a timezone.
    const iso = `${day}T${SLOTS.find((s) => s.key === slot)!.time}:00+05:30`;
    onSubmit({ details: { preferredSlots: [iso] } });
    setEditing(false);
  };

  if (locked) return null;

  return (
    <View style={styles.wrap}>
      <KText variant="label">{t('verification.videoPickDay')}</KText>
      <DayCalendar
        selected={day}
        minKey={today}
        maxKey={maxKey}
        onSelect={(k) => {
          setDay(k);
          setError(null);
          if (slot && slotUnavailable(slot, k)) setSlot(null);
        }}
      />
      <KText variant="label">{t('verification.videoPickTime')}</KText>
      <View style={styles.chips}>
        {SLOTS.map((s) => (
          <Chip
            key={s.key}
            label={s.label()}
            selected={slot === s.key}
            disabled={slotUnavailable(s.key)}
            onPress={() => setSlot(s.key)}
            style={styles.chip}
          />
        ))}
      </View>
      {error ? <KText variant="caption" color="roseInk">{error}</KText> : null}
      <Button title={t('verification.videoSend')} icon="video" block loading={busy} onPress={send} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48 },
  calendar: {
    borderWidth: 1.5,
    borderColor: Colors.line,
    borderRadius: Radius.md,
    backgroundColor: Colors.paper,
    padding: 10,
    gap: 8,
  },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calTitle: { flex: 1, textAlign: 'center', color: Colors.maroon },
  calNav: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row' },
  weekLabel: { ...font('sans', 600), fontSize: 12, color: Colors.muted, width: '14.285%', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: Radius.pill },
  daySelected: { backgroundColor: Colors.terracotta },
  dayText: { ...font('sans', 600), fontSize: 14, color: Colors.ink },
});
