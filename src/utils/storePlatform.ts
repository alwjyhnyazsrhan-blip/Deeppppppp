import { Capacitor } from '@capacitor/core';
import { STORE_IAP_PRODUCT_IDS } from '../data/legalContent';

export type StoreRuntimePlatform = 'ios-native' | 'android-native' | 'web';

export interface NativePurchaseResult {
  success: boolean;
  cancelled?: boolean;
  transactionId?: string;
  receipt?: string;
  error?: string;
}

export interface NativeStoreBillingBridge {
  platform?: 'ios' | 'android';
  purchase: (productId: string, packageId: string) => Promise<NativePurchaseResult>;
  restorePurchases?: () => Promise<{ success: boolean; restoredCount?: number; message?: string }>;
}

declare global {
  interface Window {
    NativeStoreBilling?: NativeStoreBillingBridge;
  }
}

export function getStorePlatform(): StoreRuntimePlatform {
  if (typeof window === 'undefined') return 'web';

  try {
    if (Capacitor.isNativePlatform()) {
      const capPlatform = Capacitor.getPlatform();
      if (capPlatform === 'ios') return 'ios-native';
      if (capPlatform === 'android') return 'android-native';
    }
  } catch {
    // Fallback to protocol/referrer detection if native bridge is unavailable
  }

  if (window.location.protocol === 'capacitor:' || window.location.protocol === 'ionic:') {
    const ua = window.navigator.userAgent.toLowerCase();
    return /iphone|ipad|ipod/.test(ua) ? 'ios-native' : 'android-native';
  }

  if (document.referrer && document.referrer.startsWith('android-app://')) {
    return 'android-native';
  }

  if (window.NativeStoreBilling?.platform === 'ios') return 'ios-native';
  if (window.NativeStoreBilling?.platform === 'android') return 'android-native';

  return 'web';
}

export function isNativeStoreApp(): boolean {
  return getStorePlatform() !== 'web';
}

export function getStoreProductId(packageId: string): string {
  return STORE_IAP_PRODUCT_IDS[packageId] || `com.molookalaamaq.${packageId}`;
}

export function getStoreDisplayName(): string {
  const platform = getStorePlatform();
  if (platform === 'ios-native') return 'Apple App Store';
  if (platform === 'android-native') return 'Google Play';
  return 'المتجر الإلكتروني';
}

export function lockPreferredGameOrientation(): void {
  if (typeof window === 'undefined') return;
  try {
    const orientation = window.screen?.orientation as (ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    }) | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      void orientation.lock('portrait').catch(() => {
        // Browsers outside fullscreen/native wrappers reject orientation lock silently
      });
    }
  } catch {
    // Ignore unsupported environments
  }
}
