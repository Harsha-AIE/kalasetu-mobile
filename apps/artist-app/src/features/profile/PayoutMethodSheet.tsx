/**
 * A13 payout details: add a bank account or UPI ID. The full account number is
 * sent once and never shown again; the app only ever displays the masked label.
 */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Input, Segmented, TrustStrip } from '../../../../../shared/src/ui';
import { artistApi, type PayoutMethod, type PayoutMethodInput } from '../../../../../shared/src/api';
import { t } from '../../i18n';
import { Notice, Sheet, errorMessage } from '../orders/kit';

type Kind = 'bank' | 'upi';

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$/;

export const PayoutMethodSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  onSaved: (methods: PayoutMethod[]) => void;
}> = ({ visible, onClose, onSaved }) => {
  const [kind, setKind] = useState<Kind>('bank');
  const [holder, setHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [account, setAccount] = useState('');
  const [account2, setAccount2] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [upi, setUpi] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setHolder('');
    setBankName('');
    setAccount('');
    setAccount2('');
    setIfsc('');
    setUpi('');
    setErrors({});
    setError(null);
  }, [visible]);

  const validate = (): PayoutMethodInput | null => {
    const e: Record<string, string> = {};
    if (kind === 'bank') {
      if (holder.trim().length < 2) e.holder = t('profile.errHolder');
      if (bankName.trim().length < 2) e.bankName = t('profile.errBankName');
      if (!/^\d{9,18}$/.test(account)) e.account = t('profile.errAccount');
      else if (account !== account2) e.account2 = t('profile.errAccountMatch');
      if (!IFSC.test(ifsc)) e.ifsc = t('profile.errIfsc');
    } else if (!UPI.test(upi.trim())) {
      e.upi = t('profile.errUpi');
    }
    setErrors(e);
    if (Object.keys(e).length) return null;
    return kind === 'bank'
      ? { type: 'bank', accountHolder: holder.trim(), bankName: bankName.trim(), accountNumber: account, ifsc }
      : { type: 'upi', upiId: upi.trim() };
  };

  const save = async () => {
    const input = validate();
    if (!input) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await artistApi.addPayoutMethod(input));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={t('profile.payoutSheetTitle')}
      onClose={onClose}
      footer={
        <>
          {error ? <Notice tone="bad" text={error} /> : null}
          <Button title={t('profile.savePayout')} variant="trust" size="lg" block loading={busy} onPress={save} />
        </>
      }
    >
      <Segmented<Kind>
        tall
        value={kind}
        onChange={(k) => {
          setKind(k);
          setErrors({});
        }}
        options={[
          { key: 'bank', label: t('profile.typeBank') },
          { key: 'upi', label: t('profile.typeUpi') },
        ]}
      />
      {kind === 'bank' ? (
        <View>
          <Input label={t('profile.holder')} value={holder} onChangeText={setHolder} autoCapitalize="words" error={errors.holder} />
          <Input label={t('profile.bankName')} value={bankName} onChangeText={setBankName} autoCapitalize="words" error={errors.bankName} />
          <Input
            label={t('profile.accountNumber')}
            value={account}
            onChangeText={(v) => setAccount(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={18}
            secureTextEntry
            autoComplete="off"
            error={errors.account}
          />
          <Input
            label={t('profile.accountConfirm')}
            value={account2}
            onChangeText={(v) => setAccount2(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={18}
            autoComplete="off"
            error={errors.account2}
          />
          <Input
            label={t('profile.ifsc')}
            value={ifsc}
            onChangeText={(v) => setIfsc(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            autoCapitalize="characters"
            maxLength={11}
            placeholder="SBIN0001234"
            error={errors.ifsc}
          />
        </View>
      ) : (
        <Input
          label={t('profile.upiId')}
          value={upi}
          onChangeText={setUpi}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder={t('profile.upiPlaceholder')}
          error={errors.upi}
        />
      )}
      <TrustStrip icon="lock" text={t('profile.payoutPrivacy')} />
    </Sheet>
  );
};
