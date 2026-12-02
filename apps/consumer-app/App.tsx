import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Colors } from '../../shared/src/theme/colors';
import { useKalaFonts } from '../../shared/src/theme/fonts';
import { configureApi } from '../../shared/src/utils/api';
import { TabBar } from '../../shared/src/ui';
import '../../shared/src/mocks'; // registers the mock backend (used only when EXPO_PUBLIC_USE_MOCKS=1)
import { NavigationProvider, TAB_FOR_SCREEN, TAB_ITEMS, useAppNavigation } from './src/navigation';
import { useCatalogStore, useUserStore } from './src/store';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { HomeScreen } from './src/features/explore/HomeScreen';
import { DiscoverScreen } from './src/features/explore/DiscoverScreen';
import { DetailsScreen } from './src/features/details/DetailsScreen';
import { ArtistProfileScreen } from './src/features/artist/ArtistProfileScreen';
import { SavedScreen } from './src/features/saved/SavedScreen';
import { CartScreen } from './src/features/cart/CartScreen';
import { CheckoutScreen } from './src/features/checkout/CheckoutScreen';
import { OrderPlacedScreen } from './src/features/checkout/OrderPlacedScreen';
import { OrdersListScreen } from './src/features/orders/OrdersListScreen';
import { TrackOrderScreen } from './src/features/orders/TrackOrderScreen';
import { ReportDamageScreen } from './src/features/orders/ReportDamageScreen';
import { RateReviewScreen } from './src/features/orders/RateReviewScreen';
import { AccountScreen } from './src/features/account/AccountScreen';
import { EditProfileScreen } from './src/features/account/EditProfileScreen';
import { KalaShelfScreen } from './src/features/shelf/KalaShelfScreen';

configureApi({
  role: 'consumer',
  onTokens: ({ accessToken, refreshToken }) => useUserStore.getState().setTokens(accessToken, refreshToken),
  onAuthExpired: () => useUserStore.getState().logout(),
});

const AppContent: React.FC = () => {
  const { currentScreen, switchTab, reset } = useAppNavigation();
  const isLoggedIn = useUserStore((s) => s.isLoggedIn);

  // Session ended (logout or refresh failure): back to Login.
  useEffect(() => {
    if (!isLoggedIn && currentScreen !== 'Login') reset('Login');
  }, [isLoggedIn, currentScreen, reset]);

  // Screen router mapping
  const renderScreen = () => {
    switch (currentScreen) {
      case 'Login':
        return <AuthScreen />;
      case 'Home':
        return <HomeScreen />;
      case 'Discover':
        return <DiscoverScreen />;
      case 'Details':
        return <DetailsScreen />;
      case 'ArtistProfile':
        return <ArtistProfileScreen />;
      case 'Saved':
        return <SavedScreen />;
      case 'Cart':
        return <CartScreen />;
      case 'Checkout':
        return <CheckoutScreen />;
      case 'OrderPlaced':
        return <OrderPlacedScreen />;
      case 'OrdersList':
        return <OrdersListScreen />;
      case 'TrackOrder':
        return <TrackOrderScreen />;
      case 'ReportDamage':
        return <ReportDamageScreen />;
      case 'RateReview':
        return <RateReviewScreen />;
      case 'Account':
        return <AccountScreen />;
      case 'EditProfile':
        return <EditProfileScreen />;
      case 'KalaShelf':
        return <KalaShelfScreen />;
      default:
        return <AuthScreen />;
    }
  };

  const activeTab = TAB_FOR_SCREEN[currentScreen];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
      <View style={styles.screen}>{renderScreen()}</View>
      {activeTab ? <TabBar items={TAB_ITEMS} activeKey={activeTab} onSelect={switchTab} /> : null}
    </SafeAreaView>
  );
};

export default function App() {
  const fontsReady = useKalaFonts();
  const hydrated = useUserStore((s) => s.hasHydrated);
  const isLoggedIn = useUserStore((s) => s.isLoggedIn);

  useEffect(() => {
    if (hydrated) {
      useCatalogStore.getState().load();
      if (isLoggedIn) useUserStore.getState().refreshMe();
    }
    // Only on launch, once the saved session is restored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!fontsReady || !hydrated) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={Colors.terracotta} />
      </View>
    );
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <NavigationProvider initialScreen={isLoggedIn ? 'Home' : 'Login'}>
        <View style={styles.root}>
          <StatusBar style="dark" backgroundColor={Colors.cream} />
          <AppContent />
        </View>
      </NavigationProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.cream,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  screen: {
    flex: 1,
  },
});
