# FitSense: APK Rebuilding Guide (Dev & Production)

This guide covers everything you need to build, test, and distribute both **Development (Debug)** and **Production (Release Standalone)** Android APKs for FitSense.

---

## 📋 Quick Comparison: Dev APK vs Production APK

| Feature | Development APK (`app-debug.apk`) | Production APK (`app-release.apk`) |
| :--- | :--- | :--- |
| **Purpose** | Fast feature iteration, real-time debugging | Official deployment, distribution, thesis demo |
| **Expo Dev Client** | Included (`expo-dev-client` enabled) | Excluded (bundles standalone native runtime) |
| **Metro Bundler** | **Requires** terminal running (`npm start`) | **Self-contained** (runs standalone without terminal) |
| **Hot Reloading** | Instant on code save | Disabled (compiled to optimized Hermes bytecode) |
| **Signing Keystore**| `debug.keystore` (default Android key) | `release.keystore` (official FitSense key) |
| **Target API** | Local IP (`192.168.x.x`) or Tunnel | Production Server (`https://api.178.128.124.121.sslip.io`) |
| **Output File** | `apps/frontend/android/app/build/outputs/apk/debug/app-debug.apk` | `apps/frontend/android/app/build/outputs/apk/release/app-release.apk` |

---

## 🛠️ Prerequisites

Before building locally, verify your environment has:

1. **Java Development Kit (JDK 17)**:
   ```powershell
   java -version
   ```
   *(Must be JDK 17, recommended: OpenJDK 17 or Eclipse Temurin 17).*

2. **Android SDK & Local Properties**:
   Verify `apps/frontend/android/local.properties` points to your Android SDK:
   ```properties
   sdk.dir=C\:\\Users\\own\\AppData\\Local\\Android\\Sdk
   ```

3. **Node Dependencies Installed**:
   ```powershell
   cd d:\FITSENSE\apps\frontend
   npm install
   ```

---

## 🌐 Step 1: Configure Target Environment URLs

Before building, verify which backend the APK will communicate with:

Check [apps/frontend/.env](file:///d:/FITSENSE/apps/frontend/.env) (or `.env.production` / `.env.development`):

```ini
# Production Server (Default for Release Standalone APK)
EXPO_PUBLIC_API_URL=https://api.178.128.124.121.sslip.io
EXPO_PUBLIC_WS_URL=wss://ai.178.128.124.121.sslip.io/ws/exercise
EXPO_PUBLIC_AI_ENGINE_URL=https://ai.178.128.124.121.sslip.io
```

> [!IMPORTANT]
> If building a **Production APK**, make sure `EXPO_PUBLIC_API_URL` points to your public domain/server (`https://api.178.128.124.121.sslip.io`), **not** a local `192.168.x.x` address. A local IP will fail when the user disconnects from your home Wi-Fi.

---

## 🚀 Method 1: Local Gradle Build (Fastest & Recommended)

Local builds run entirely on your machine, avoid EAS queue wait times, and do not consume Expo build credits.

### Option A: Build the Development (Debug) APK

Use this when you want an APK that connects to your computer's Metro server for live reloading:

1. Open a terminal in PowerShell:
   ```powershell
   cd d:\FITSENSE\apps\frontend\android
   .\gradlew assembleDebug
   ```

2. Once the build completes (`BUILD SUCCESSFUL`), the APK is located at:
   ```
   d:\FITSENSE\apps\frontend\android\app\build\outputs\apk\debug\app-debug.apk
   ```

3. **Install on Phone via USB**:
   Ensure USB Debugging is enabled on your phone, then run:
   ```powershell
   adb install -r app\build\outputs\apk\debug\app-debug.apk
   ```

4. **Run with Metro**:
   Start your development server:
   ```powershell
   cd d:\FITSENSE\apps\frontend
   npm start
   ```
   Open the **FitSense** app on your phone and tap your local server under **Development Servers**.

---

### Option B: Build the Production (Release Standalone) APK

Use this when you want a standalone, self-sufficient APK that works anywhere without your computer running:

1. Open a terminal in PowerShell:
   ```powershell
   cd d:\FITSENSE\apps\frontend\android
   .\gradlew assembleRelease
   ```

2. Once the build completes (`BUILD SUCCESSFUL`), the APK is located at:
   ```
   d:\FITSENSE\apps\frontend\android\app\build\outputs\apk\release\app-release.apk
   ```

3. **Install on Phone via USB**:
   ```powershell
   adb install -r app\build\outputs\apk\release\app-release.apk
   ```

4. **Run App**:
   The app launches directly into FitSense and connects to your live server. No Metro terminal or Wi-Fi pairing needed.

---

### 🧹 How to Clean Cache if Build Fails

If you see cached task errors or dependency mismatches:

```powershell
cd d:\FITSENSE\apps\frontend\android
.\gradlew clean
.\gradlew --stop
```

Then re-run `assembleDebug` or `assembleRelease`.

---

## ☁️ Method 2: Cloud Build via EAS (Expo Application Services)

If you are away from your development PC or prefer cloud building without local Android SDK setup:

### Option A: Build Development Client APK via EAS

```powershell
cd d:\FITSENSE\apps\frontend
npx eas build --profile development --platform android
```
* Generates an internal `apk` with the Expo Dev Client included.
* Download link and QR code are displayed in the terminal upon completion.

---

### Option B: Build Production / Preview Standalone APK via EAS

In [eas.json](file:///d:/FITSENSE/apps/frontend/eas.json), the `preview` profile is configured for standalone APK output:

```powershell
cd d:\FITSENSE\apps\frontend
npx eas build --profile preview --platform android
```

* Bundles all assets and Hermes JavaScript bytecode directly into a standalone release APK.
* Anyone can download and install this APK directly from the Expo build link.

---

## 🔑 Signing Keystores & Google OAuth Fingerprints

The FitSense native Android project includes both debug and release keystores in [apps/frontend/android/app/](file:///d:/FITSENSE/apps/frontend/android/app/):

### 1. Release Keystore (`release.keystore`)
* **Path**: `apps/frontend/android/app/release.keystore`
* **Alias**: `fitsensekey`
* **Password**: `fitsense123`
* **SHA-1 Fingerprint**:
  ```
  64:FB:15:45:70:62:05:C3:04:BF:D0:BD:71:17:A1:4C:3F:AF:CF:93
  ```
* **SHA-256 Fingerprint**:
  ```
  08:6F:E2:F3:7F:87:F8:EB:97:01:93:B8:9A:20:43:4F:A6:72:55:50:A8:B0:AF:74:65:FB:43:00:48:F3:C7:7F
  ```

### 2. Debug Keystore (`debug.keystore`)
* **Path**: `apps/frontend/android/app/debug.keystore`
* **Alias**: `androiddebugkey`
* **Password**: `android`
* **SHA-1 Fingerprint**:
  ```
  5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
  ```

> [!TIP]
> If Google Sign-In gives `DEVELOPER_ERROR` or code `12500` on the phone, make sure **both** the Debug SHA-1 and Release SHA-1 fingerprints are registered under your Android OAuth Client ID in [Google Cloud Console](https://console.cloud.google.com/apis/credentials) with package name `com.dreifinity0x.fitsense`.

---

## ⚠️ Troubleshooting & Solutions

### 1. `SDK location not found`
* **Cause**: `local.properties` file is missing or has an incorrect path.
* **Fix**: Ensure [apps/frontend/android/local.properties](file:///d:/FITSENSE/apps/frontend/android/local.properties) exists with:
  ```properties
  sdk.dir=C\:\\Users\\own\\AppData\\Local\\Android\\Sdk
  ```

### 2. Gradle Out of Memory (`Java heap space`)
* **Cause**: Large native modules (OpenCV, PyTorch/MediaPipe bridges, Hermes) require sufficient RAM.
* **Fix**: Memory allocation is already configured in [gradle.properties](file:///d:/FITSENSE/apps/frontend/android/gradle.properties):
  ```properties
  org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m
  ```
  If building on lower memory, close memory-heavy apps or set `-Xmx2048m`.

### 3. Production APK Crashes or Shows Blank White Screen
* **Cause**: New assets or screens were added without exporting or index registration.
* **Fix**: Check `node tsc --noEmit` before building:
  ```powershell
  node ./apps/backend/node_modules/typescript/bin/tsc -p apps/frontend/tsconfig.json --noEmit
  ```

### 4. Release APK Cannot Connect to Server (`Network Error`)
* **Cause**: `EXPO_PUBLIC_API_URL` was left pointing to `http://192.168.x.x` instead of the public SSL server.
* **Fix**: Set `EXPO_PUBLIC_API_URL=https://api.178.128.124.121.sslip.io` in `.env.production` or `.env` and rebuild.

---

## 📌 Summary Cheat Sheet

```powershell
# --- DEV APK ---
cd d:\FITSENSE\apps\frontend\android
.\gradlew assembleDebug
# Output -> app\build\outputs\apk\debug\app-debug.apk

# --- PRODUCTION APK ---
cd d:\FITSENSE\apps\frontend\android
.\gradlew assembleRelease
# Output -> app\build\outputs\apk\release\app-release.apk

# --- QUICK INSTALL VIA ADB ---
adb install -r app\build\outputs\apk\release\app-release.apk
```
