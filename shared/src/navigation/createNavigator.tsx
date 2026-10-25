import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, ToastAndroid } from 'react-native';

/**
 * Tiny state router shared by both apps: a current screen, its params and a
 * history stack. Each app wraps it in src/navigation/index.tsx with its own
 * screen union, so screens keep calling `useAppNavigation()`.
 */

export interface StackEntry<S extends string> {
  screen: S;
  params: any;
}

export interface NavigationApi<S extends string> {
  currentScreen: S;
  params: any;
  history: StackEntry<S>[];
  canGoBack: boolean;
  /** Push a screen. The guard may redirect (e.g. unverified artist -> Verification). */
  navigate: (screen: S, params?: any) => void;
  /** Swap the current screen without growing history (wizard steps, redirects). */
  replace: (screen: S, params?: any) => void;
  /** Pop one screen. Returns false when there is nothing to pop. */
  goBack: () => boolean;
  /** Clear history and show `screen`. */
  reset: (screen: S, params?: any) => void;
  /** Tab press: root tab clears history; other tabs sit on top of the root. */
  switchTab: (screen: S, params?: any) => void;
  /** Update params of the current screen in place. */
  setParams: (params: any) => void;
}

export interface NavigatorOptions<S extends string> {
  /** Home/root screen: back from any other tab lands here, back on it exits. */
  root: S;
  /** Screens where hardware back exits the app (Login). */
  exitScreens?: S[];
}

export interface NavigatorProviderProps<S extends string> {
  initialScreen: S;
  initialParams?: any;
  /** Return a different destination to redirect, or null to allow. */
  guard?: (screen: S, params: any) => StackEntry<S> | null;
  children: React.ReactNode;
}

export function createNavigator<S extends string>(options: NavigatorOptions<S>) {
  const Ctx = createContext<NavigationApi<S> | undefined>(undefined);
  const interceptors: Array<() => boolean> = [];

  const NavigationProvider: React.FC<NavigatorProviderProps<S>> = ({ initialScreen, initialParams = null, guard, children }) => {
    const [stack, setStack] = useState<StackEntry<S>[]>([{ screen: initialScreen, params: initialParams }]);
    const stackRef = useRef(stack);
    stackRef.current = stack;
    const guardRef = useRef(guard);
    guardRef.current = guard;
    const lastBackRef = useRef(0);

    const resolve = (screen: S, params: any): StackEntry<S> => guardRef.current?.(screen, params) ?? { screen, params };

    const navigate = useCallback((screen: S, params: any = null) => {
      const dest = resolve(screen, params);
      setStack((s) => {
        const top = s[s.length - 1];
        if (top.screen === dest.screen && JSON.stringify(top.params) === JSON.stringify(dest.params)) return s;
        return [...s, dest];
      });
    }, []);

    const replace = useCallback((screen: S, params: any = null) => {
      const dest = resolve(screen, params);
      setStack((s) => [...s.slice(0, -1), dest]);
    }, []);

    const goBack = useCallback(() => {
      if (stackRef.current.length <= 1) return false;
      setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
      return true;
    }, []);

    const reset = useCallback((screen: S, params: any = null) => {
      setStack([resolve(screen, params)]);
    }, []);

    const switchTab = useCallback((screen: S, params: any = null) => {
      const dest = resolve(screen, params);
      const root = resolve(options.root, null);
      if (dest.screen === root.screen) setStack([dest]);
      else setStack([root, dest]);
    }, []);

    const setParams = useCallback((params: any) => {
      setStack((s) => [...s.slice(0, -1), { ...s[s.length - 1], params }]);
    }, []);

    // Android hardware back.
    useEffect(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        for (let i = interceptors.length - 1; i >= 0; i--) {
          if (interceptors[i]()) return true;
        }
        const s = stackRef.current;
        if (s.length > 1) {
          setStack(s.slice(0, -1));
          return true;
        }
        const current = s[0].screen;
        const root = resolve(options.root, null);
        if (current !== root.screen && !(options.exitScreens ?? []).includes(current)) {
          setStack([root]);
          return true;
        }
        // Double-press to exit from the root screen.
        const now = Date.now();
        if (current === root.screen && now - lastBackRef.current > 2000) {
          lastBackRef.current = now;
          ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, []);

    const top = stack[stack.length - 1];
    const value = useMemo<NavigationApi<S>>(
      () => ({
        currentScreen: top.screen,
        params: top.params,
        history: stack.slice(0, -1),
        canGoBack: stack.length > 1,
        navigate,
        replace,
        goBack,
        reset,
        switchTab,
        setParams,
      }),
      [stack, top, navigate, replace, goBack, reset, switchTab, setParams],
    );

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
  };

  const useAppNavigation = () => {
    const ctx = useContext(Ctx);
    if (!ctx) {
      throw new Error('useAppNavigation must be used within a NavigationProvider');
    }
    return ctx;
  };

  /**
   * Intercept Android back while a screen is mounted (close a sheet, step back
   * in a wizard). Return true when handled.
   */
  const useBackIntercept = (handler: () => boolean, enabled = true) => {
    const ref = useRef(handler);
    ref.current = handler;
    useEffect(() => {
      if (!enabled) return;
      const fn = () => ref.current();
      interceptors.push(fn);
      return () => {
        const i = interceptors.indexOf(fn);
        if (i >= 0) interceptors.splice(i, 1);
      };
    }, [enabled]);
  };

  return { NavigationProvider, useAppNavigation, useBackIntercept };
}
