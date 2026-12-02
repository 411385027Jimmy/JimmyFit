import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jimmyfit.ironflow',
  appName: 'IronFlow AI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
