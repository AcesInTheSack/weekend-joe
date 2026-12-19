import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.acesinthesack.weekendjoe",
  appName: "Weekend Joe",
  webDir: "ios-dist",
  ios: {
    contentInset: "automatic",
  },
};

export default config;
