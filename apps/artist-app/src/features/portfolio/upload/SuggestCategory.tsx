import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { artistApi, type CategoryKind } from '../../../../../../shared/src/api';
import { Button, Card, Input, KText, Segmented, TrustStrip } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { errorText } from '../../dashboard/useRemote';

export interface SuggestCategoryProps {
  /** Names the artist already suggested that are waiting for approval. */
  pending: string[];
  onSent: (name: string) => void;
}

/** BUILD_PLAN 8: "Suggest a missing category". KalaSetu admin approves it before anyone can pick it. */
export const SuggestCategory: React.FC<SuggestCategoryProps> = ({ pending, onSent }) => {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CategoryKind>('style');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const send = async () => {
    const clean = name.trim();
    if (!clean) {
      setError(t('upload.suggestName'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await artistApi.suggestCategory({ kind, name: clean, ...(note.trim() ? { note: note.trim() } : null) });
      onSent(clean);
      setSent(t('upload.suggestSent', { name: clean }));
      setName('');
      setNote('');
      setOpen(false);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      {sent ? <TrustStrip icon="send" text={sent} /> : null}
      {pending.length && !sent ? (
        <KText variant="caption">{t('upload.suggestPending', { names: pending.join(', ') })}</KText>
      ) : null}

      {open ? (
        <Card flat tone="sunken" padding={14} style={{ gap: 10 }}>
          <KText variant="h3" accessibilityRole="header">{t('upload.suggestTitle')}</KText>
          <KText variant="bodySm" color="muted">{t('upload.suggestBody')}</KText>
          <Segmented
            tall
            value={kind}
            onChange={setKind}
            options={[
              { key: 'art_form', label: t('upload.suggestKindArtForm') },
              { key: 'style', label: t('upload.suggestKindStyle') },
            ]}
          />
          <Input
            label={t('upload.suggestName')}
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (error) setError(null);
            }}
            error={error}
            autoCapitalize="words"
            containerStyle={{ marginBottom: 0 }}
          />
          <Input
            label={t('upload.suggestNote')}
            hint={t('upload.optional')}
            value={note}
            onChangeText={setNote}
            multiline
            containerStyle={{ marginBottom: 0 }}
          />
          <View style={styles.row}>
            <Button title={t('common.cancel')} variant="secondary" onPress={() => setOpen(false)} />
            <Button title={t('upload.suggestSend')} icon="send" loading={busy} onPress={send} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : (
        <Button
          title={t('upload.suggestCategory')}
          variant="ghost"
          icon="plus"
          onPress={() => {
            setSent(null);
            setOpen(true);
          }}
          style={styles.link}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 8, marginTop: 6, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  link: { paddingHorizontal: 4 },
});
