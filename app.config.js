module.exports = ({ config }) => {
  return {
    ...config,
    name: "CalSnap AI",
    slug: "calsnap-ai",
    version: "1.4.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "calsnap",
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/images/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#4F46E5"
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: "com.senthilkannan.calsnapai",
      usesAppleSignIn: true,
      infoPlist: {
        NSCameraUsageDescription: "CalSnap AI needs camera access to identify food items and estimate calories instantly.",
        ITSAppUsesNonExemptEncryption: false
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
        backgroundColor: "#ffffff"
      },
      package: "com.senthilkannan.calsnapai",
      permissions: [
        "android.permission.CAMERA"
      ]
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./assets/images/favicon.png"
    },
    plugins: [
      "expo-router",
      [
        "expo-camera",
        {
          cameraPermission: "CalSnap AI needs camera access to identify food items and estimate calories instantly.",
          microphonePermission: false,
          recordAudioAndroid: false
        }
      ],
      [
        "expo-image-picker",
        {
          microphonePermission: false
        }
      ],
      "expo-notifications",
      "expo-apple-authentication",
      [
        "expo-secure-store",
        {
          faceIDPermission: "CalSnap AI keeps your daily meal log in secure device storage."
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      eas: {
        projectId: "60d1b197-be5d-420a-8963-ef7ca0157e9e"
      }
    }
  };
};
