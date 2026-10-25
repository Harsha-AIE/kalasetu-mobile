import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { publicApi, type CertificateView } from '../../../../../../shared/src/api';
import { Badge, Button, Input, KText, Stamp } from '../../../../../../shared/src/ui';
import { formatDate } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';
import { Sheet } from '../../account/components/Sheet';
import { errorMessage } from '../../orders/orderHelpers';
import { ArtworkRow } from '../../orders/components/ArtworkRow';

export interface CertificateLookupSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Check any KalaSetu certificate by its number (the code printed under the QR).
 * Camera scanning needs a barcode module that is not in this build.
 */
export const CertificateLookupSheet: React.FC<CertificateLookupSheetProps> = ({ visible, onClose }) => {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CertificateView | null>(null);

  useEffect(() => {
    if (visible) {
      setResult(null);
      setError(null);
    }
  }, [visible]);

  const check = async () => {
    const id = code.trim().toUpperCase();
    if (!/^KS-AC-[A-Z0-9-]{4,}$/.test(id)) {
      setError(t('shelf.lookupFormat'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setResult(await publicApi.certificate(id));
    } catch (err) {
      setResult(null);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={t('shelf.lookupTitle')} onClose={onClose}>
      <KText variant="bodySm">{t('shelf.lookupBody')}</KText>
      <Input
        label={t('shelf.lookupLabel')}
        value={code}
        onChangeText={(v) => { setCode(v); setError(null); }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="KS-AC-2026-04417"
        error={error}
        returnKeyType="search"
        onSubmitEditing={check}
      />
      <Button title={t('shelf.lookupCheck')} icon="search" block loading={busy} onPress={check} />
      {result ? (
        <View style={styles.result}>
          <View style={styles.between}>
            <Badge
              tone={result.status === 'valid' ? 'verified' : 'pending'}
              icon={result.status === 'valid' ? 'check' : 'clock'}
              label={result.status === 'valid' ? t('shelf.lookupValid') : t('shelf.lookupPending')}
            />
            <Stamp size={48} />
          </View>
          <ArtworkRow
            imageUrl={result.imageUrl}
            title={result.artworkTitle}
            subtitle={[result.artistName, result.artForm, result.issuedAt ? t('shelf.issued', { date: formatDate(result.issuedAt) }) : null]
              .filter(Boolean)
              .join(' · ')}
            size={64}
          />
        </View>
      ) : null}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  result: { gap: 12, marginTop: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
