import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import firebaseAppletConfig from '../firebase-applet-config.json';

export const firebaseConfig = {
  ...firebaseAppletConfig,
  recaptchaSiteKey: firebaseAppletConfig.recaptchaSiteKey || '',
};

// Initialize Firebase App only once (Auth identity only — database is 100% Supabase)
export const app = initializeApp(firebaseConfig);

// Initialize Firebase Analytics when supported in the browser
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics not supported in current environment
    });
}

// Initialize Firebase Auth strictly once
export const auth = getAuth(app);
