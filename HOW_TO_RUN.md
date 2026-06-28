# FitSense - How to Run

This guide will walk you through starting the backend AI Engine, the NestJS Backend, and the Expo Frontend mobile application.

---

## 🚨 How to Restart Everything After a Reboot / Going Offline

If your computer turns off, you close your terminals, or you disconnect from Wi-Fi, you will need to restart all three servers. Since your Local IP Address might have changed, follow these exact steps:

### Step 1: Check your Local IP Address
Open a terminal and run:
```bash
ipconfig
```
Find the `IPv4 Address` under your Wi-Fi or Ethernet adapter (e.g., `192.168.1.35`).

### Step 2: Update the App with your new IP
If your IP address changed from yesterday, you MUST update it in these two files:
1. `apps/frontend/src/services/api.ts` (Update `BACKEND_URL`)
2. `apps/frontend/src/services/websocket.ts` (Update `WEBSOCKET_URL`)

### Step 3: Start the 3 Servers (Open 3 separate terminals)

**Terminal 1: AI Engine (Git Bash/PowerShell)**
Bypass the `activate` script issues by explicitly running the virtual environment Python:
```bash
cd apps/ai-engine
./.venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**Terminal 2: NestJS Backend**
```bash
cd apps/backend
npm run start:dev
```

**Terminal 3: Expo Frontend**
```bash
cd apps/frontend
npx expo start --tunnel -c
```
*Press `r` in this terminal to reload the app if it gets stuck!*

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
- **Standard Start (Wi-Fi / USB):** `npm run start`
- **Clear Cache (If things are acting weird):** `npx expo start -c`
- **Tunnel Start (If using localtunnel for backend):** `npx expo start --tunnel`

**Fixing "Host Unreachable" (Network IP Mismatch):**
Sometimes your PC's IP address changes, but Expo broadcasts the old one. If you are on **Git Bash**, force Expo to use your true IP address:
```bash
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.18 npx expo start -c
```
*(Replace 192.168.1.18 with your actual IPv4 address).*

### Important Reminders
* Every time your computer restarts or changes networks, your Wi-Fi IP address (like `192.168.1.35`) might change. Always verify it using `ipconfig` if the app suddenly shows an Axios Network Error.
* If you add new exercises, make sure to test them live using the `live_test.py` script in the `ai-engine` before integrating them into the mobile app.
