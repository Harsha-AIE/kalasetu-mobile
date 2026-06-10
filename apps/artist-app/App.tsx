import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../shared/src/theme/colors';
import { NavigationProvider, useAppNavigation } from './src/navigation';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { DashboardScreen } from './src/features/dashboard/DashboardScreen';
import { UploadArtworkScreen } from './src/features/portfolio/UploadArtworkScreen';
import { ArtworkGalleryScreen } from './src/features/portfolio/ArtworkGalleryScreen';
import { MyOrdersScreen } from './src/features/orders/MyOrdersScreen';
import { EarningsPayoutsScreen } from './src/features/finance/EarningsPayoutsScreen';
import { HelpSupportScreen } from './src/features/support/HelpSupportScreen';
import { RateReviewScreen } from './src/features/reviews/RateReviewScreen';

const AppContent: React.FC = () => {
  const { currentScreen } = useAppNavigation();

  // Screen router mapping
  const renderScreen = () => {
    switch (currentScreen) {
      case 'Login':
        return <AuthScreen />;
      case 'Dashboard':
        return <DashboardScreen />;
      case 'UploadArtwork':
        return <UploadArtworkScreen />;
      case 'ArtworkGallery':
        return <ArtworkGalleryScreen />;
      case 'MyOrders':
        return <MyOrdersScreen />;
      case 'EarningsPayouts':
        return <EarningsPayoutsScreen />;
      case 'HelpSupport':
        return <HelpSupportScreen />;
      case 'RateReview':
        return <RateReviewScreen />;
      default:
        return <AuthScreen />;
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {renderScreen()}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationProvider>
        <View style={styles.root}>
          <StatusBar style="dark" backgroundColor={Colors.white} />
          <AppContent />
        </View>
      </NavigationProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
