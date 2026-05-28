declare module 'expo-status-bar' {
  import { ComponentType } from 'react';
  import { StatusBarProps } from 'react-native';
  export const StatusBar: ComponentType<StatusBarProps & { style?: 'auto' | 'inverted' | 'light' | 'dark' }>;
}
