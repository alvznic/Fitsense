# FitSense - How to Run

This guide will walk you through starting the backend AI Engine, the NestJS Backend, and the Expo Frontend mobile application.

> [!TIP]
> Looking to compile or rebuild the mobile APK (Dev or Production)? See the [APK Rebuilding Guide](file:///d:/FITSENSE/HOW_TO_BUILD_APK.md).

---

## 🚨 How to Restart Everything After a Reboot / Going Offline

If your computer turns off, you close your terminals, or you disconnect from Wi-Fi, you will need to restart all three servers. You have two options for doing this depending on your Wi-Fi router.

### Option A: Standard Local Wi-Fi (Requires router support)
*Use this if your router allows local devices to communicate with each other.*

**Step 1: Check your Local IP Address**
Run `ipconfig` in a terminal and find the `IPv4 Address` (e.g., `192.168.1.35`).

**Step 2: Update the App with your new IP**
Update these two files with your IP:
1. `apps/frontend/src/services/api.ts` (Update `BACKEND_URL`)
2. `apps/frontend/src/services/websocket.ts` (Update `WEBSOCKET_URL`)

**Step 3: Start the 3 Servers (Open 3 separate terminals)**
- **Terminal 1 (AI Engine):** `cd apps/ai-engine` -> `./.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`
- **Terminal 2 (NestJS Backend):** `cd apps/backend` -> `npm run start:dev`
- **Terminal 3 (Expo Frontend):** `cd apps/frontend` -> `npx expo start -c`

---

### Option B: Cloudflare Tunnels (Bypasses strict Wi-Fi firewalls)
*Use this if Option A gives you a "Network Error", which means your router has "Client Isolation" turned on and is blocking your phone.*

**Terminal 1: Tunnel for your NestJS Backend**
```bash
npx cloudflared tunnel --url http://127.0.0.1:3000
```
*Copy the `https://....trycloudflare.com` URL and paste it as the `BACKEND_URL` in `apps/frontend/src/services/api.ts`.*

**Terminal 2: Tunnel for your Python AI Engine**
```bash
npx cloudflared tunnel --url http://127.0.0.1:8000
```
*Copy the second `https://....trycloudflare.com` URL, change `https://` to `wss://`, and paste it as the `url` in `apps/frontend/src/services/websocket.ts`.*

**Terminal 3: Start the NestJS Backend**
```bash
cd apps/backend
npm run start:dev
```

**Terminal 4: Start the Python AI Engine**
```bash
cd apps/ai-engine
./.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**Terminal 5: Start the Expo Mobile App**
```bash
cd apps/frontend
npx expo start --tunnel -c
```
*Press `r` in this terminal to reload the app if it gets stuck!*

---

### Option C: Dynamic Automatic Start (Recommended - Works in Git Bash & PowerShell)
*Automatically detects your current Wi-Fi IP, reverses USB ports if an Android phone is connected, and starts Metro with no manual IP typing needed!*

```bash
cd apps/frontend
npm start
```
*(Or `npm run dev`)*

**What it does automatically:**
1. **Auto-kills any stale process holding port 8081** to avoid "port already in use" errors or frozen Metro daemons.
2. Scans your network adapters and picks your active Wi-Fi IPv4 address dynamically.
3. Checks if an Android phone is connected via USB and runs `adb reverse tcp:8081 tcp:8081` automatically.
4. Launches `expo start --dev-client -c` with the detected IP.

**Connect on Phone:**
1. Open the **FitSense** app (with the blue arrow icon) on your phone.
2. Under **DEVELOPMENT SERVERS**, tap the green dot server (`http://<your-ip>:8081`).

---

### Option D: Wireless Tunnel Start (Bypasses Router Host Unreachable / AP Isolation)
*Use this if your Wi-Fi router isolates devices (giving "Host Unreachable") and you want to run purely over Wi-Fi with no USB cable plugged in.*

```bash
cd apps/frontend
npm run start:tunnel
```

**Why this works:**
1. **Bypasses Router Isolation**: Routes Metro bundler traffic through an encrypted tunnel over the internet, completely bypassing router-level AP/Client Isolation and 2.4 GHz vs 5 GHz band separation.
2. **Crash-Free Subdomain Sanitization**: Automatically cleans `.expo/settings.json` to eliminate any underscores (`_`), which prevents Android's native HTTP library (`okhttp`) from crashing with `"Android internal error"`.
3. **Auto-Patched Navigation**: Automatically patches Expo Router's navigation contexts (`NavigationStateContext` and `UnhandledLinkingContext`) so switching screens and days never crashes.
4. **Active USB Bridge**: If a phone is plugged in via USB, it also creates an `adb reverse` bridge simultaneously as a fallback.

**How to open on phone:**
1. Scan the QR code shown in the terminal, OR
2. In the **FitSense Dev Client** on your phone, tap or enter the tunnel URL (`exp://...exp.direct`).

---

## Technical Details

### 1. AI Engine
The AI Engine processes the camera frames via WebSocket and runs the ML models.
*(The server must run on `0.0.0.0` to be accessible over the network)*

### 2. Connect Your Phone to the Backend
Depending on your network setup, you need to tell the mobile app where to find the AI Engine. 

Open `d:\FITSENSE\apps\frontend\src\services\websocket.ts` and update the `url` variable based on how you are connecting:

- **Via Local Wi-Fi (Recommended):** Use your computer's local IP address (e.g., `ws://192.168.1.x:8000/ws/exercise`). Ensure your Windows Firewall allows inbound connections on port 8000.
- **Via USB Cable:** Use `ws://127.0.0.1:8000/ws/exercise` and ensure Expo forwards the port to your phone.
- **Via Wireless Tunnel (If Wi-Fi fails):**
  1. In a new terminal, run: `npx --yes localtunnel --port 8000`
  2. Copy the generated `https://` URL.
  3. Replace `https` with `wss` and paste it into `websocket.ts` (e.g., `wss://<random-words>.loca.lt/ws/exercise`).

### 3. Start the Expo App (Frontend)
- **Dev Client Start (Wi-Fi / USB):** `npx expo start --dev-client -c`
- **Tunnel Start:** `npx expo start --dev-client --tunnel -c`

**Fixing "Host Unreachable" (Network IP Mismatch / Multi-adapter):**
If Expo broadcasts an incorrect adapter IP, force Metro to bind your Wi-Fi IP:
```bash
# Git Bash:
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.8 npx expo start --dev-client -c

# PowerShell:
$env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.1.8"; npx expo start --dev-client -c
```
*(Replace `192.168.1.8` with your actual IPv4 address).*

### Important Reminders
* Every time your computer restarts or changes networks, your Wi-Fi IP address (like `192.168.1.35`) might change. Always verify it using `ipconfig` if the app suddenly shows an Axios Network Error.
* If you add new exercises, make sure to test them live using the `live_test.py` script in the `ai-engine` before integrating them into the mobile app.
