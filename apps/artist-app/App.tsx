import React, { useEffect, useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Colors } from '../../shared/src/theme/colors';
import { useKalaFonts } from '../../shared/src/theme/fonts';
import { configureApi } from '../../shared/src/utils/api';
import { TabBar } from '../../shared/src/ui';
import '../../shared/src/mocks'; // registers the mock backend (used only when EXPO_PUBLIC_USE_MOCKS=1)
import {
  NavigationProvider,
  TAB_FOR_SCREEN,
  TAB_ITEMS,
  useAppNavigation,
  verificationGuard,
} from './src/navigation';
import { useArtistAuthStore, useArtistSettingsStore } from './src/store';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { VerificationScreen } from './src/features/verification/VerificationScreen';
import { DashboardScreen } from './src/features/dashboard/DashboardScreen';
import { UploadArtworkScreen } from './src/features/portfolio/UploadArtworkScreen';
import { ArtworkGalleryScreen } from './src/features/portfolio/ArtworkGalleryScreen';
import { MyOrdersScreen } from './src/features/orders/MyOrdersScreen';
import { OrderDetailScreen } from './src/features/orders/OrderDetailScreen';
import { EarningsPayoutsScreen } from './src/features/finance/EarningsPayoutsScreen';
import { PayoutHistoryScreen } from './src/features/finance/PayoutHistoryScreen';
import { HelpSupportScreen } from './src/features/support/HelpSupportScreen';
import { RateReviewScreen } from './src/features/reviews/RateReviewScreen';
import { ProfileScreen } from './src/features/profile/ProfileScreen';
import { EditProfileScreen } from './src/features/profile/EditProfileScreen';
import { PortfolioScreen } from './src/features/portfolio/PortfolioScreen';
import { StoryBuilderScreen } from './src/features/story/StoryBuilderScreen';

configureApi({
  role: 'artist',
  onTokens: ({ accessToken, refreshToken }) => useArtistAuthStore.getState().setTokens(accessToken, refreshToken),
  onAuthExpired: () => useArtistAuthStore.getState().logout(),
});

const AppContent: React.FC = () => {
  const { currentScreen, switchTab, reset } = useAppNavigation();
  const isLoggedIn = useArtistAuthStore((s) => s.isLoggedIn);

  // Session ended (logout or refresh failure): back to Login.
  useEffect(() => {
    if (!isLoggedIn && currentScreen !== 'Login') reset('Login');
  }, [isLoggedIn, currentScreen, reset]);

  // Screen router mapping
  const renderScreen = () => {
    switch (currentScreen) {
      case 'Login':
        return <AuthScreen />;
      case 'Verification':
        return <VerificationScreen />;
      case 'Dashboard':
        return <DashboardScreen />;
      case 'UploadArtwork':
        return <UploadArtworkScreen />;
      case 'ArtworkGallery':
        return <ArtworkGalleryScreen />;
      case 'MyOrders':
        return <MyOrdersScreen />;
      case 'OrderDetail':
        return <OrderDetailScreen />;
      case 'EarningsPayouts':
        return <EarningsPayoutsScreen />;
      case 'PayoutHistory':
        return <PayoutHistoryScreen />;
      case 'HelpSupport':
        return <HelpSupportScreen />;
      case 'RateReview':
        return <RateReviewScreen />;
      case 'Profile':
        return <ProfileScreen />;
      case 'EditProfile':
        return <EditProfileScreen />;
      case 'Portfolio':
        return <PortfolioScreen />;
      case 'StoryBuilder':
        return <StoryBuilderScreen />;
      default:
        return <AuthScreen />;
    }
  };

  const activeTab = TAB_FOR_SCREEN[currentScreen];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
      <View style={styles.screen}>{renderScreen()}</View>
      {activeTab ? <TabBar items={TAB_ITEMS} activeKey={activeTab} onSelect={switchTab} variant="artist" /> : null}
    </SafeAreaView>
  );
};

export default function App() {
  const fontsReady = useKalaFonts();
  const hydrated = useArtistAuthStore((s) => s.hasHydrated);
  const isLoggedIn = useArtistAuthStore((s) => s.isLoggedIn);
  const guard = useMemo(() => verificationGuard(() => useArtistAuthStore.getState().isVerified()), []);

  useEffect(() => {
    if (hydrated && isLoggedIn) {
      useArtistAuthStore.getState().refreshMe();
      useArtistSettingsStore.getState().load();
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

  // Unverified artists land on Verification; they cannot reach Upload until verified.
  const initialScreen = !isLoggedIn
    ? 'Login'
    : useArtistAuthStore.getState().isVerified()
      ? 'Dashboard'
      : 'Verification';

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <NavigationProvider initialScreen={initialScreen} guard={guard}>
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
