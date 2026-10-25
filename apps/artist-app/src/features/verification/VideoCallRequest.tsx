import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatDate } from '../../../../../shared/src/utils/format';
import { Button, Chip, KText, TrustStrip } from '../../../../../shared/src/ui';
import type { VerificationCheck, VerificationCheckSubmission } from '../../../../../shared/src/api';
import { t } from '../../i18n';

type Slot = 'morning' | 'afternoon' | 'evening';

const SLOTS: { key: Slot; label: () => string }[] = [
  { key: 'morning', label: () => t('verification.slotMorning') },
  { key: 'afternoon', label: () => t('verification.slotAfternoon') },
  { key: 'evening', label: () => t('verification.slotEvening') },
];

const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The next four days, starting tomorrow (KalaSetu needs a day to arrange the call). */
const nextDays = () => {
  const out: { key: string; label: string }[] = [];
  const d = new Date();
  for (let i = 1; i <= 4; i++) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    out.push({ key: toKey(day), label: formatDate(day, true) });
  }
  return out;
};

const dayLabel = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return y && m && d ? formatDate(new Date(y, m - 1, d), true) : key;
};

export interface VideoCallRequestProps {
  check: VerificationCheck;
  busy: boolean;
  onSubmit: (input: VerificationCheckSubmission) => void;
}

/** A2 check 5: the artist asks for a video call by picking a day and a time. */
export const VideoCallRequest: React.FC<VideoCallRequestProps> = ({ check, busy, onSubmit }) => {
  const days = useMemo(nextDays, []);
  const requestedDay = typeof check.details?.preferredDate === 'string' ? (check.details.preferredDate as string) : null;
  const requestedSlot = SLOTS.find((s) => s.key === check.details?.preferredSlot);
  const hasRequest = check.status === 'submitted' && !!requestedDay && !!requestedSlot;

  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (check.status === 'verified') return null;

  if (hasRequest && !editing) {
    return (
      <View style={styles.wrap}>
        <TrustStrip
          icon="calendar"
          text={t('verification.videoRequested', { day: dayLabel(requestedDay!), slot: requestedSlot!.label() })}
        />
        <Button title={t('verification.videoChange')} variant="secondary" icon="edit" onPress={() => setEditing(true)} />
      </View>
    );
  }

  const send = () => {
    if (!day || !slot) {
      setError(t('verification.videoNeedBoth'));
      return;
    }
    setError(null);
    onSubmit({ details: { preferredDate: day, preferredSlot: slot } });
    setEditing(false);
  };

  return (
    <View style={styles.wrap}>
      <KText variant="label">{t('verification.videoPickDay')}</KText>
      <View style={styles.chips}>
        {days.map((d) => (
          <Chip key={d.key} label={d.label} selected={day === d.key} onPress={() => setDay(d.key)} style={styles.chip} />
        ))}
      </View>
      <KText variant="label">{t('verification.videoPickTime')}</KText>
      <View style={styles.chips}>
        {SLOTS.map((s) => (
          <Chip key={s.key} label={s.label()} selected={slot === s.key} onPress={() => setSlot(s.key)} style={styles.chip} />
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
});
