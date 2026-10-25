import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { Button, EmptyState, Icon, IconButton } from '../../../../../../shared/src/ui';
import { Colors } from '../../../../../../shared/src/theme/colors';
import { Radius } from '../../../../../../shared/src/theme/spacing';
import { font } from '../../../../../../shared/src/theme/typography';
import { useAppNavigation } from '../../../navigation';
import { useBagStore } from '../../../store';
import { t } from '../../../i18n';

/** Bag icon with the cart count; opens C7. */
export const CartButton: React.FC = () => {
  const { navigate } = useAppNavigation();
  const count = useBagStore((s) => s.items.length);
  return (
    <IconButton
      icon="bag"
      size={48}
      count={count}
      label={count ? t('common.cartWithCount', { count }) : t('common.cart')}
      onPress={() => navigate('Cart')}
    />
  );
};

/** Centered spinner for a first load. */
export const LoadingView: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => (
  <View style={[styles.loading, style]} accessibilityLabel={t('common.loading')} accessibilityRole="progressbar">
    <ActivityIndicator color={Colors.terracotta} size="large" />
  </View>
);

/** Load failure with a retry button. */
export const ErrorView: React.FC<{ message: string; onRetry?: () => void; style?: StyleProp<ViewStyle> }> = ({
  message,
  onRetry,
  style,
}) => (
  <EmptyState icon="alert" title={message} body={t('common.errorNetwork')} style={[{ paddingTop: 48 }, style]}>
    {onRetry ? <Button title={t('common.retry')} icon="refresh" variant="secondary" block onPress={onRetry} /> : null}
  </EmptyState>
);

/* ---------------- SearchBar (.input.fake) ---------------- */

interface SearchBarProps {
  value?: string;
  placeholder: string;
  /** Read-only look that opens Discover when pressed (Home). */
  onPress?: () => void;
  onChangeText?: (v: string) => void;
  onSubmit?: () => void;
  onClear?: () => void;
  autoFocus?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  placeholder,
  onPress,
  onChangeText,
  onSubmit,
  onClear,
  autoFocus,
  accessibilityLabel,
  style,
}) => {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="search"
        accessibilityLabel={accessibilityLabel ?? placeholder}
        style={({ pressed }) => [styles.search, pressed && { borderColor: Colors.focus }, style]}
      >
        <Icon name="search" size={20} color={Colors.muted} />
        <Text style={styles.placeholder} numberOfLines={1}>{placeholder}</Text>
      </Pressable>
    );
  }
  return (
    <View style={[styles.search, style]}>
      <Icon name="search" size={20} color={Colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={Colors.radioBorder}
        returnKeyType="search"
        autoFocus={autoFocus}
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel={t('discover.clearSearch')}
          hitSlop={8}
          style={styles.clear}
        >
          <Icon name="x" size={20} color={Colors.maroon} />
        </Pressable>
      ) : null}
    </View>
  );
};

/* ---------------- PriceDropTag (.drop) ---------------- */

export const PriceDropTag: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => (
  <View style={[styles.drop, style]}>
    <Icon name="trend" size={14} color={Colors.amberInk} />
    <Text style={styles.dropText}>{t('discover.priceDrop')}</Text>
  </View>
);

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 64 },
  search: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingLeft: 14,
    paddingRight: 4,
  },
  placeholder: { ...font('sans', 500), fontSize: 16, color: Colors.muted, flex: 1 },
  searchInput: { ...font('sans', 500), flex: 1, fontSize: 16, color: Colors.ink, paddingVertical: 10 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  drop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: Colors.amberTint,
    borderRadius: Radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  dropText: { ...font('sans', 700), fontSize: 12.5, lineHeight: 15, color: Colors.amberInk },
});
