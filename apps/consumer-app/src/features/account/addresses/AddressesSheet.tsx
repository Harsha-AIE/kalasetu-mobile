import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { consumerApi, type Address, type AddressInput } from '../../../../../../shared/src/api';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Badge, Button, Card, KText, TrustStrip } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { useUserStore } from '../../../store';
import { errorMessage } from '../../orders/orderHelpers';
import { Sheet } from '../components/Sheet';
import { AddressForm } from './AddressForm';

type Mode = { kind: 'list' } | { kind: 'form'; address: Address | null };

export interface AddressesSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Manage delivery addresses: list, add, edit, delete, choose the default. */
export const AddressesSheet: React.FC<AddressesSheetProps> = ({ visible, onClose }) => {
  const me = useUserStore((s) => s.me);
  const refreshMe = useUserStore((s) => s.refreshMe);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [list, setList] = useState<Address[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMode({ kind: 'list' });
    setError(null);
    consumerApi
      .addresses()
      .then(setList)
      .catch((err) => {
        setError(errorMessage(err));
        setList((l) => l ?? me?.addresses ?? []);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const apply = async (fn: () => Promise<Address[]>) => {
    setBusy(true);
    setError(null);
    try {
      setList(await fn());
      refreshMe();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (input: AddressInput) => {
    const editing = mode.kind === 'form' ? mode.address : null;
    const ok = await apply(async () => {
      if (!editing) return consumerApi.addAddress(input);
      const { isDefault, ...rest } = input;
      let res = await consumerApi.updateAddress(editing.id, rest);
      if (isDefault && !editing.isDefault) res = await consumerApi.setDefaultAddress(editing.id);
      return res;
    });
    if (ok) setMode({ kind: 'list' });
  };

  const remove = (a: Address) =>
    Alert.alert(t('addresses.deleteTitle'), a.line1, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('addresses.delete'), style: 'destructive', onPress: () => apply(() => consumerApi.deleteAddress(a.id)) },
    ]);

  const isForm = mode.kind === 'form';

  return (
    <Sheet
      visible={visible}
      title={isForm ? (mode.address ? t('addresses.editTitle') : t('addresses.newTitle')) : t('addresses.title')}
      onClose={onClose}
      onBack={isForm ? () => setMode({ kind: 'list' }) : undefined}
      tall
    >
      {isForm ? (
        <AddressForm
          initial={mode.address}
          defaultName={me?.name ?? ''}
          defaultPhone={me?.phone ?? ''}
          busy={busy}
          error={error}
          onSubmit={save}
        />
      ) : list === null ? (
        <ActivityIndicator color={Colors.terracotta} style={styles.loading} accessibilityLabel={t('common.loading')} />
      ) : (
        <View style={styles.list}>
          {list.length === 0 ? <KText variant="caption" center>{t('addresses.none')}</KText> : null}
          {list.map((a) => (
            <Card key={a.id} flat padding={14} tone={a.isDefault ? 'trust' : 'paper'}>
              <View style={styles.head}>
                <KText variant="h3" style={styles.grow}>{a.label || t('addresses.labelOther')}</KText>
                {a.isDefault ? <Badge label={t('addresses.default')} tone="verified" icon="check" small /> : null}
              </View>
              <KText variant="bodySm" weight={600}>{a.fullName}</KText>
              <KText variant="bodySm">{[a.line1, a.line2, a.area].filter(Boolean).join(', ')}</KText>
              <KText variant="bodySm">{`${a.city}, ${a.state} ${a.pincode}`}</KText>
              <View style={styles.actions}>
                {!a.isDefault ? (
                  <Button title={t('addresses.setDefault')} size="sm" variant="secondary" disabled={busy} onPress={() => apply(() => consumerApi.setDefaultAddress(a.id))} />
                ) : null}
                <Button title={t('addresses.edit')} size="sm" variant="ghost" icon="edit" disabled={busy} onPress={() => setMode({ kind: 'form', address: a })} />
                <Button title={t('addresses.delete')} size="sm" variant="ghost" icon="trash" disabled={busy} onPress={() => remove(a)} />
              </View>
            </Card>
          ))}
          {error ? <KText variant="caption" color="roseInk">{error}</KText> : null}
          <Button title={t('addresses.addNew')} icon="plus" block onPress={() => setMode({ kind: 'form', address: null })} />
          <TrustStrip icon="lock" text={t('common.privacyArtist')} />
        </View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  loading: { marginVertical: 24 },
  list: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  grow: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 10, alignItems: 'center' },
});
