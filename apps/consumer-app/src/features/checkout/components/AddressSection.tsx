import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { consumerApi, type Address, type AddressInput } from '../../../../../../shared/src/api';
import { Button, Input, PhoneInput } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';
import { errorMessage } from '../../explore/components/format';
import { OptionSheet } from '../../explore/components/OptionSheet';
import { PayOption } from './PayOption';

export const addressLines = (a: Address): string =>
  [a.line1, a.line2, a.area, `${a.city}${a.pincode ? ` ${a.pincode}` : ''}`].filter(Boolean).join(', ');

interface AddressSectionProps {
  addresses: Address[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** New list after an address is added (the new one is selected by the caller). */
  onAdded: (list: Address[], added: Address | undefined) => void;
  defaultName?: string | null;
  defaultPhone?: string | null;
}

/** C8 "Deliver to": the chosen address, a picker when there are several, or a form when there are none. */
export const AddressSection: React.FC<AddressSectionProps> = ({ addresses, selectedId, onSelect, onAdded, defaultName, defaultPhone }) => {
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(addresses.length === 0);
  const selected = addresses.find((a) => a.id === selectedId) ?? null;

  if (adding || !selected) {
    return (
      <AddressForm
        defaultName={defaultName}
        defaultPhone={defaultPhone}
        onCancel={addresses.length ? () => setAdding(false) : undefined}
        onSaved={(list, added) => {
          setAdding(false);
          onAdded(list, added);
        }}
      />
    );
  }

  return (
    <View style={styles.gap}>
      <PayOption icon="pin" selected title={selected.fullName} body={addressLines(selected)} />
      <View style={styles.row}>
        {addresses.length > 1 ? (
          <Button title={t('checkout.changeAddress')} variant="ghost" size="sm" onPress={() => setPicking(true)} />
        ) : null}
        <Button title={t('checkout.addAddress')} icon="plus" variant="ghost" size="sm" onPress={() => setAdding(true)} />
      </View>
      <OptionSheet
        visible={picking}
        title={t('checkout.chooseAddress')}
        value={selectedId}
        options={addresses.map((a) => ({ value: a.id, label: a.fullName, sublabel: addressLines(a) }))}
        onSelect={onSelect}
        onClose={() => setPicking(false)}
      />
    </View>
  );
};

/* ---------------- Add address form ---------------- */

const AddressForm: React.FC<{
  defaultName?: string | null;
  defaultPhone?: string | null;
  onSaved: (list: Address[], added: Address | undefined) => void;
  onCancel?: () => void;
}> = ({ defaultName, defaultPhone, onSaved, onCancel }) => {
  const [form, setForm] = useState({
    fullName: defaultName ?? '',
    phone: (defaultPhone ?? '').replace(/\D/g, '').slice(-10),
    line1: '',
    area: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const ok =
      form.fullName.trim() &&
      form.phone.length === 10 &&
      form.line1.trim() &&
      form.city.trim() &&
      form.state.trim() &&
      /^\d{6}$/.test(form.pincode);
    if (!ok) {
      setError(t('checkout.addressMissing'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const input: AddressInput = {
        fullName: form.fullName.trim(),
        phone: form.phone,
        line1: form.line1.trim(),
        area: form.area.trim() || null,
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode,
        isDefault: true,
      };
      const list = await consumerApi.addAddress(input);
      const added = list.find((a) => a.line1 === input.line1 && a.pincode === input.pincode) ?? list[list.length - 1];
      onSaved(list, added);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <Input label={t('checkout.addressName')} value={form.fullName} onChangeText={set('fullName')} autoComplete="name" />
      <PhoneInput label={t('checkout.addressPhone')} value={form.phone} onChangeText={(v) => set('phone')(v.replace(/\D/g, ''))} />
      <Input label={t('checkout.addressLine1')} value={form.line1} onChangeText={set('line1')} autoComplete="street-address" />
      <Input label={t('checkout.addressArea')} value={form.area} onChangeText={set('area')} />
      <View style={styles.two}>
        <Input label={t('checkout.addressCity')} value={form.city} onChangeText={set('city')} containerStyle={styles.flex} />
        <Input
          label={t('checkout.addressPincode')}
          value={form.pincode}
          onChangeText={(v) => set('pincode')(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          maxLength={6}
          containerStyle={styles.flex}
        />
      </View>
      <Input label={t('checkout.addressState')} value={form.state} onChangeText={set('state')} error={error} />
      <View style={styles.row}>
        <Button title={t('checkout.addressSave')} onPress={save} loading={saving} style={styles.flex} />
        {onCancel ? <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} /> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  gap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  two: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
