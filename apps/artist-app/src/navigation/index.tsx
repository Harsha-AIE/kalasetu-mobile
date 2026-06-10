import React, { createContext, useContext, useState } from 'react';

export type ArtistScreen = 
  | 'Login' 
  | 'Dashboard' 
  | 'UploadArtwork' 
  | 'MyOrders' 
  | 'EarningsPayouts' 
  | 'HelpSupport'
  | 'RateReview'
  | 'ArtworkGallery';

interface NavigationContextType {
  currentScreen: ArtistScreen;
  params: any;
  navigate: (screen: ArtistScreen, params?: any) => void;
  goBack: () => void;
  reset: (screen: ArtistScreen) => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<ArtistScreen>('Login');
  const [params, setParams] = useState<any>(null);
  const [history, setHistory] = useState<Array<{ screen: ArtistScreen; params: any }>>([]);

  const navigate = (screen: ArtistScreen, nextParams: any = null) => {
    setHistory(prev => [...prev, { screen: currentScreen, params }]);
    setCurrentScreen(screen);
    setParams(nextParams);
  };

  const goBack = () => {
    if (history.length === 0) return;
    const newHistory = [...history];
    const prev = newHistory.pop()!;
    setHistory(newHistory);
    setCurrentScreen(prev.screen);
    setParams(prev.params);
  };

  const reset = (screen: ArtistScreen) => {
    setHistory([]);
    setCurrentScreen(screen);
    setParams(null);
  };

  return (
    <NavigationContext.Provider value={{ currentScreen, params, navigate, goBack, reset }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useAppNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useAppNavigation must be used within a NavigationProvider');
  }
  return context;
};
