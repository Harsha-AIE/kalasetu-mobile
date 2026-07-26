import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../shared/src/theme/colors';
import { NavigationProvider, useAppNavigation } from './src/navigation';
import { AuthScreen } from './src/features/auth/AuthScreen';
import { HomeScreen } from './src/features/explore/HomeScreen';
import { DetailsScreen } from './src/features/details/DetailsScreen';
import { CartScreen } from './src/features/cart/CartScreen';
import { CheckoutScreen } from './src/features/checkout/CheckoutScreen';
import { TrackOrderScreen } from './src/features/orders/TrackOrderScreen';
import { OrdersListScreen } from './src/features/orders/OrdersListScreen';
import { DiscoverScreen } from './src/features/explore/DiscoverScreen';

const AppContent: React.FC = () => {
  const { currentScreen } = useAppNavigation();

  // Screen router mapping
  const renderScreen = () => {
    switch (currentScreen) {
      case 'Login':
        return <AuthScreen />;
      case 'Home':
        return <HomeScreen />;
      case 'Details':
        return <DetailsScreen />;
      case 'Cart':
        return <CartScreen />;
      case 'Checkout':
        return <CheckoutScreen />;
      case 'OrdersList':
        return <OrdersListScreen />;
      case 'TrackOrder':
        return <TrackOrderScreen />;
      case 'Discover':
        return <DiscoverScreen />;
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

// Refresh TS
