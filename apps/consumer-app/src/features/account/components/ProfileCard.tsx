import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Me } from '../../../../../../shared/src/api';
import { Avatar, Badge, Card, KText } from '../../../../../../shared/src/ui';
import { formatPhone } from '../../../../../../shared/src/utils/format';
import { t } from '../../../i18n';

export interface ProfileCardProps {
  me: Me | null;
  artistsSupported: number;
  isPatron: boolean;
}

/** C13 profile card: photo, name, area and the Kala Patron badge. */
export const ProfileCard: React.FC<ProfileCardProps> = ({ me, artistsSupported, isPatron }) => {
  const def = me?.addresses?.find((a) => a.isDefault) ?? me?.addresses?.[0];
  const place = def ? [def.area, def.city].filter(Boolean).join(', ') + ` ${def.pincode}` : me?.city ?? '';
  const digits = (me?.phone ?? '').replace(/\D/g, '').slice(-10);
  return (
    <Card flat padding={14}>
      <View style={styles.row}>
        <Avatar source={me?.avatarUrl} name={me?.name || t('account.guest')} size={64} />
        <View style={styles.grow}>
          <KText variant="h2" style={styles.name} numberOfLines={1}>{me?.name || t('account.guest')}</KText>
          <KText variant="caption" numberOfLines={1}>{place || `+91 ${formatPhone(digits)}`}</KText>
          {isPatron ? (
            <Badge
              tone="verified"
              icon="heart"
              label={t(artistsSupported === 1 ? 'account.patronOne' : 'account.patronMany', { count: artistsSupported })}
              style={styles.badge}
            />
          ) : null}
        </View>
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  name: { fontSize: 21, lineHeight: 26 },
  badge: { marginTop: 6 },
});
