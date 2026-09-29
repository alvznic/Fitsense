# 🛠️ FitSense Frontend — Troubleshooting Guide

Common issues and fixes for the Expo/React Native development setup.

---

## ❌ "Unable to load script" / App crashes on launch

**Symptoms:**
- App shows `java.lang.RuntimeException: Unable to load script`
- Error mentions `index.android.bundle` not packaged correctly
- App crashes immediately or after tapping connect in the dev launcher

### 🔍 Step 1: Check for zombie Metro process on port 8081

**This is the #1 cause.** A leftover Node process is hogging port 8081, so Metro can't start properly.

**How to detect:**
```bash
# If Metro says this, you have a zombie:
# "Port 8081 is being used by another process"

# Or check manually:
netstat -ano | findstr :8081
```

**Fix:**
```bash
npx kill-port 8081
```

**Prevention:** Always stop Metro with **Ctrl+C**, don't just close the terminal window.

---

### 🔍 Step 2: Check Windows Firewall (Wi-Fi mode only)

If your phone can't reach Metro over Wi-Fi, the firewall may be blocking port 8081.

**Fix (run in Admin Command Prompt):**
```bash
netsh advfirewall firewall add rule name="Expo Metro Bundler" dir=in action=allow protocol=tcp localport=8081
```

**Verify the rule exists:**
```bash
netsh advfirewall firewall show rule name="Expo Metro Bundler"
```

---

### 🔍 Step 3: Check your dev client APK

If the app doesn't show the **Expo Dev Client launcher screen** (with "Enter URL manually" option), your APK is not a dev build.

**Fix — rebuild the dev client:**
```bash
eas build --profile development --platform android
```

Install the new APK on your phone, then connect to Metro.

---

## 📱 Connection Methods (pick one)

### USB (most reliable, bypasses all network issues)
```bash
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client -c
# On phone, enter URL: http://localhost:8081
```

### Wi-Fi (phone & computer must be on same network)
Find your IP with:
```bash
ipconfig | findstr "IPv4"
```

Start Metro with your IP explicitly bound:
```bash
# Git Bash:
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.8 npx expo start --dev-client -c

# PowerShell:
$env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.1.8"; npx expo start --dev-client -c
```
On phone Dev Client, enter URL: `http://192.168.1.8:8081`

### Tunnel (works anywhere, no firewall issues)
```bash
npx expo start --tunnel -c
# Scan QR code or use the tunnel URL shown in terminal
```

Requires `@expo/ngrok` (already installed in this project).

---

## 🧹 Quick Reset Checklist

If something isn't working, run through this in order:

```bash
# 1. Kill zombie processes
npx kill-port 8081

# 2. Clear Metro cache
npx expo start -c

# 3. Check for rogue .env file (should only have .env.development and .env.production)
dir .env*

# 4. If using USB, verify device is connected
adb devices          # Should show "device", not "offline"
adb reverse tcp:8081 tcp:8081

# 5. Nuclear option — clean everything
rm -rf node_modules/.cache
rm -rf .expo
npx expo start --dev-client -c
```

---

## ⚠️ Common Gotchas

| Issue | Cause | Fix |
|-------|-------|-----|
| `Port 8081 is being used` | Zombie Node process | `npx kill-port 8081` |
| Phone can't connect via Wi-Fi | Firewall blocking 8081 | Add firewall rule (see Step 2) |
| App crashes, no dev launcher | APK is not a dev build | Rebuild with `eas build --profile development` |
| `adb devices` shows "offline" | USB debugging not authorized | Tap "Allow" on phone popup |
| Metro shows wrong IP | Multiple network adapters | Set `REACT_NATIVE_PACKAGER_HOSTNAME=<correct_ip>` |
| Rogue `.env` overriding URLs | Leftover from branch checkout | Delete `.env`, keep `.env.development` |
