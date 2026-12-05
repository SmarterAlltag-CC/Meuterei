import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.meuterei.app',
  appName: 'Meuterei',
  webDir: 'dist',
  backgroundColor: '#0b1a2b',
  android: { allowMixedContent: false },
};

export default config;
