import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { font } from '../../../../../../shared/src/theme/typography';
import { formatINR } from '../../../../../../shared/src/utils/format';
import { artistApi, type Medium, type MediumOption } from '../../../../../../shared/src/api';
import { CheckRow, Field, Input, KText } from '../../../../../../shared/src/ui';
import { useArtistSettingsStore, useUploadDraftStore } from '../../../store';
import { t } from '../../../i18n';
import { ChoiceChips } from './ChoiceChips';
import { SuggestCategory } from './SuggestCategory';
import { PriceBreakdownCard } from './PriceBreakdownCard';
import { usePricePreview } from './usePricePreview';
import { DEFAULT_SHIPPING, type DetailErrors, type DetailField } from './draft';

/** Used only if GET /public/categories has not answered yet; same values as the API's medium list. */
const FALLBACK_MEDIUMS: MediumOption[] = [
  { value: 'acrylic', label: 'Acrylic' },
  { value: 'oils', label: 'Oils' },
  { value: 'watercolour', label: 'Watercolour' },
  { value: 'charcoal', label: 'Charcoal' },
  { value: 'natural_pigments', label: 'Natural pigments' },
  { value: 'other', label: 'Other' },
];

const numText = (n?: number | null) => (n ? String(n) : '');
const parseInches = (s: string) => {
  const clean = s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
  return { text: clean, value: clean ? Number(clean) || undefined : undefined };
};

export interface DetailsStepProps {
  errors: DetailErrors;
  clearError: (field: DetailField) => void;
}

/** A5: name, description, art form AND style category, material, medium, size, price, shipping, live earnings. */
export const DetailsStep: React.FC<DetailsStepProps> = ({ errors, clearError }) => {
  const fields = useUploadDraftStore((s) => s.fields);
  const setFields = useUploadDraftStore((s) => s.setFields);
  const settings = useArtistSettingsStore((s) => s.settings);
  const categories = useArtistSettingsStore((s) => s.categories);

  const [widthText, setWidthText] = useState(numText(fields.widthIn));
  const [heightText, setHeightText] = useState(numText(fields.heightIn));
  const [priceText, setPriceText] = useState(numText(fields.price));
  const [pending, setPending] = useState<string[]>([]);

  const shippingMode = fields.shippingMode ?? DEFAULT_SHIPPING;
  const { breakdown, updating } = usePricePreview(fields.price, shippingMode, fields.widthIn, fields.heightIn, settings);

  useEffect(() => {
    let live = true;
    artistApi
      .categorySuggestions()
      .then((list) => {
        if (live) setPending(list.filter((s) => s.status === 'pending').map((s) => s.name));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const set = (field: DetailField, patch: Parameters<typeof setFields>[0]) => {
    setFields(patch);
    if (errors[field]) clearError(field);
  };

  const smallMax = settings?.smallMaxInches;
  const longSide = Math.max(fields.widthIn ?? 0, fields.heightIn ?? 0);
  const sizeNote = smallMax && longSide > 0
    ? longSide > smallMax
      ? t('upload.sizeLarge', { inches: smallMax })
      : t('upload.sizeSmall', { inches: smallMax })
    : undefined;

  return (
    <View>
      <KText variant="display" style={styles.heading} accessibilityRole="header">{t('upload.stepDetails')}</KText>

      <Input
        label={t('upload.titleLabel')}
        value={fields.title ?? ''}
        onChangeText={(v) => set('title', { title: v })}
        placeholder={t('upload.titlePlaceholder')}
        error={errors.title}
        autoCapitalize="words"
        containerStyle={styles.first}
        style={styles.bigInput}
      />

      <Input
        label={t('upload.descriptionLabel')}
        hint={t('upload.optional')}
        value={fields.description ?? ''}
        onChangeText={(v) => setFields({ description: v })}
        placeholder={t('upload.descriptionPlaceholder')}
        multiline
      />

      <Field label={t('upload.artForm')} error={errors.artForm}>
        {categories ? (
          <ChoiceChips
            options={categories.artForms.filter((c) => c.visible).map((c) => ({ key: c.id, label: c.name }))}
            value={fields.artFormId}
            onChange={(id) => set('artForm', { artFormId: id })}
          />
        ) : (
          <ActivityIndicator color={Colors.terracotta} style={styles.loader} />
        )}
      </Field>

      <Field label={t('upload.styleCategory')} error={errors.style} style={{ marginBottom: 0 }}>
        {categories ? (
          <ChoiceChips
            options={categories.styles.filter((c) => c.visible).map((c) => ({ key: c.id, label: c.name }))}
            value={fields.styleCategoryId}
            onChange={(id) => set('style', { styleCategoryId: id })}
          />
        ) : (
          <ActivityIndicator color={Colors.terracotta} style={styles.loader} />
        )}
      </Field>
      <SuggestCategory pending={pending} onSent={(name) => setPending((p) => [...p, name])} />

      <Input
        label={t('upload.material')}
        hint={t('upload.optional')}
        value={fields.materials ?? ''}
        onChangeText={(v) => setFields({ materials: v })}
        placeholder={t('upload.materialPlaceholder')}
      />

      <Field label={t('upload.medium')} error={errors.medium}>
        <ChoiceChips<Medium>
          options={(categories?.mediums?.length ? categories.mediums : FALLBACK_MEDIUMS).map((m) => ({ key: m.value, label: m.label }))}
          value={fields.medium}
          onChange={(m) => set('medium', { medium: m })}
        />
      </Field>

      <Field label={t('upload.size')} error={errors.size} hint={sizeNote}>
        <View style={styles.sizeRow}>
          <Input
            value={widthText}
            onChangeText={(v) => {
              const p = parseInches(v);
              setWidthText(p.text);
              set('size', { widthIn: p.value });
            }}
            placeholder={t('upload.width')}
            accessibilityLabel={`${t('upload.width')}, inches`}
            keyboardType="decimal-pad"
            error={!!errors.size}
            containerStyle={styles.sizeInput}
            style={styles.bigInput}
          />
          <Text style={styles.times}>×</Text>
          <Input
            value={heightText}
            onChangeText={(v) => {
              const p = parseInches(v);
              setHeightText(p.text);
              set('size', { heightIn: p.value });
            }}
            placeholder={t('upload.height')}
            accessibilityLabel={`${t('upload.height')}, inches`}
            keyboardType="decimal-pad"
            error={!!errors.size}
            containerStyle={styles.sizeInput}
            style={styles.bigInput}
          />
          <Text style={styles.unit}>in</Text>
        </View>
      </Field>

      <Input
        label={t('upload.price')}
        hint={t('upload.priceHint')}
        prefix="₹"
        value={priceText}
        onChangeText={(v) => {
          const clean = v.replace(/\D/g, '').slice(0, 8);
          setPriceText(clean);
          set('price', { price: clean ? Number(clean) : undefined });
        }}
        keyboardType="number-pad"
        placeholder="0"
        error={errors.price}
        style={styles.priceInput}
        accessibilityLabel={t('upload.price')}
      />

      <Field label={t('upload.shipping')}>
        <View style={{ gap: 8 }}>
          <CheckRow
            radio
            checked={shippingMode === 'included'}
            onToggle={() => setFields({ shippingMode: 'included' })}
            label={t('upload.shippingIncluded')}
            sublabel={t('upload.shippingIncludedHint')}
          />
          <CheckRow
            radio
            checked={shippingMode === 'at_checkout'}
            onToggle={() => setFields({ shippingMode: 'at_checkout' })}
            label={t('upload.shippingAtCheckout')}
            sublabel={
              settings
                ? t('upload.shippingAtCheckoutHint', {
                    small: formatINR(settings.shippingSmall),
                    large: formatINR(settings.shippingLarge),
                    inches: settings.smallMaxInches,
                  })
                : undefined
            }
          />
        </View>
      </Field>

      <PriceBreakdownCard breakdown={breakdown} updating={updating} />
    </View>
  );
};

const styles = StyleSheet.create({
  heading: { fontSize: 25, lineHeight: 30, marginTop: 6 },
  first: { marginTop: 14 },
  bigInput: { fontSize: 17, minHeight: 50 },
  loader: { alignSelf: 'flex-start', marginVertical: 8 },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sizeInput: { flex: 1 },
  times: { ...font('sans', 600), fontSize: 20, color: Colors.muted },
  unit: { ...font('sans', 600), fontSize: 15, color: Colors.muted },
  priceInput: { ...font('serif', 700), fontSize: 28, minHeight: 60, color: Colors.maroon },
});
