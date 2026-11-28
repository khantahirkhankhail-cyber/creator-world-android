import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.creatorworld.app',
  appName: 'Creator World',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true,
    allowNavigation: [
      'https://*.facebook.com',
      'https://m.facebook.com',
      'https://graph.facebook.com',
      'https://*.run.app',
    ],
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
