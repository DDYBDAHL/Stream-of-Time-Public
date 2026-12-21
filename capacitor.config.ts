import type { CapacitorConfig } from "@capacitor/cli";
import type {} from "@capacitor/status-bar";

const config: CapacitorConfig = {
  appId: "com.streamoftime.app",
  appName: "Stream of Time",
  webDir: "dist-android",
  android: {
    backgroundColor: "#f4ead7",
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: "#f4ead7",
      style: "LIGHT",
    },
  },
};

export default config;
