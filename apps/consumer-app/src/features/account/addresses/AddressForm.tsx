import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Address, AddressInput } from '../../../../../../shared/src/api';
import { Button, CheckRow, Chip, Input, KText, PhoneInput } from '../../../../../../shared/src/ui';
import { t } from '../../../i18n';

export interface AddressFormProps {
  initial?: Address | null;
  defaultName?: string;
  defaultPhone?: string;
  busy?: boolean;
  error?: string | null;
  onSubmit: (input: AddressInput) => void;
}

type Errors = Partial<Record<'fullName' | 'phone' | 'line1' | 'city' | 'state' | 'pincode', string>>;

const LABELS = ['Home', 'Office', 'Other'] as const;

/** Add or edit one delivery address. */
export const AddressForm: React.FC<AddressFormProps> = ({ initial, defaultName, defaultPhone, busy, error, onSubmit }) => {
  const [label, setLabel] = useState(initial?.label ?? 'Home');
  const [fullName, setFullName] = useState(initial?.fullName ?? defaultName ?? '');
  const [phone, setPhone] = useState((initial?.phone ?? defaultPhone ?? '').replace(/\D/g, '').slice(-10));
  const [line1, setLine1] = useState(initial?.line1 ?? '');
  const [line2, setLine2] = useState(initial?.line2 ?? '');
  const [area, setArea] = useState(initial?.area ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [state, setState] = useState(initial?.state ?? '');
  const [pincode, setPincode] = useState(initial?.pincode ?? '');
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [errors, setErrors] = useState<Errors>({});

  const submit = () => {
    const e: Errors = {};
    if (fullName.trim().length < 2) e.fullName = t('addresses.errName');
    if (!/^\d{10}$/.test(phone)) e.phone = t('login.invalidPhone');
    if (line1.trim().length < 3) e.line1 = t('addresses.errLine1');
    if (!city.trim()) e.city = t('addresses.errCity');
    if (!state.trim()) e.state = t('addresses.errState');
    if (!/^\d{6}$/.test(pincode)) e.pincode = t('addresses.errPincode');
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({
      label,
      fullName: fullName.trim(),
      phone,
      line1: line1.trim(),
      line2: line2.trim() || null,
      area: area.trim() || null,
      city: city.trim(),
      state: state.trim(),
      pincode,
      isDefault,
    });
  };

  return (
    <View>
      <KText variant="label">{t('addresses.labelTitle')}</KText>
      <View style={styles.chips}>
        {LABELS.map((l) => (
          <Chip key={l} label={t(`addresses.label${l}` as 'addresses.labelHome')} selected={label === l} onPress={() => setLabel(l)} />
        ))}
      </View>
      <Input label={t('addresses.fullName')} value={fullName} onChangeText={setFullName} autoComplete="name" error={errors.fullName} />
      <PhoneInput label={t('addresses.phone')} value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, ''))} error={errors.phone} hint={t('addresses.phoneHint')} />
      <Input label={t('addresses.line1')} value={line1} onChangeText={setLine1} autoComplete="street-address" error={errors.line1} />
      <Input label={t('addresses.line2')} value={line2} onChangeText={setLine2} />
      <Input label={t('addresses.area')} value={area} onChangeText={setArea} />
      <View style={styles.two}>
        <Input label={t('addresses.city')} value={city} onChangeText={setCity} error={errors.city} containerStyle={styles.half} />
        <Input
          label={t('addresses.pincode')}
          value={pincode}
          onChangeText={(v) => setPincode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="postal-code"
          error={errors.pincode}
          containerStyle={styles.half}
        />
      </View>
      <Input label={t('addresses.state')} value={state} onChangeText={setState} error={errors.state} />
      <CheckRow label={t('addresses.makeDefault')} checked={isDefault} onToggle={() => setIsDefault((d) => !d)} />
      {error ? <KText variant="caption" color="roseInk" style={styles.err}>{error}</KText> : null}
      <Button title={initial ? t('addresses.saveChanges') : t('addresses.add')} block loading={busy} onPress={submit} style={styles.btn} />
    </View>
  );
};

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8, marginTop: 6, marginBottom: 12 },
  two: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  err: { marginTop: 8 },
  btn: { marginTop: 12 },
});
