# FitSense - How to Run

This guide will walk you through starting the backend AI Engine and the frontend mobile application.

## 1. Start the AI Engine (Backend)

The AI Engine processes the camera frames via WebSocket and runs the ML models.

1. Open a terminal.
2. Navigate to the AI Engine directory:
   ```bash
   cd d:\FITSENSE\apps\ai-engine
   ```
3. Activate the virtual environment (if not already activated):
   ```bash
   .\.venv\Scripts\activate
   ```
4. Run the FastAPI server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   *(The server must run on 0.0.0.0 to be accessible over the network)*

## 2. Connect Your Phone to the Backend

Depending on your network setup, you need to tell the mobile app where to find the AI Engine. 

Open `d:\FITSENSE\apps\frontend\src\services\websocket.ts` and update the `url` variable based on how you are connecting:

- **Via Local Wi-Fi (Recommended):** Use your computer's local IP address (e.g., `ws://192.168.1.x:8000/ws/exercise`). Ensure your Windows Firewall allows inbound connections on port 8000.
- **Via USB Cable:** Use `ws://127.0.0.1:8000/ws/exercise` and ensure Expo forwards the port to your phone.
- **Via Wireless Tunnel (If Wi-Fi fails):**
  1. In a new terminal, run: `npx --yes localtunnel --port 8000`
  2. Copy the generated `https://` URL.
  3. Replace `https` with `wss` and paste it into `websocket.ts` (e.g., `wss://<random-words>.loca.lt/ws/exercise`).

## 3. Start the Expo App (Frontend)

1. Open a terminal.
2. Navigate to the frontend directory:
   ```bash
   cd d:\FITSENSE\apps\frontend
   ```
3. Start Expo:
   - **Standard Start (Wi-Fi / USB):** `npm run start`
   - **Clear Cache (If things are acting weird):** `npx expo start -c`
   - **Tunnel Start (If using localtunnel for backend):** `npx expo start --tunnel`
4. **Fixing "Host Unreachable" (Network IP Mismatch):**
   Sometimes your PC's IP address changes, but Expo broadcasts the old one. If you are on **Git Bash**, force Expo to use your true IP address (find it using `ipconfig`):
   ```bash
   REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.18 npx expo start -c
   ```
   *(Replace 192.168.1.18 with your actual IPv4 address).*
5. Scan the QR code using the **Expo Go** app on your phone.

---

### Important Reminders
* Every time your computer restarts or changes networks, your Wi-Fi IP address (like `192.168.1.25`) might change. Always verify it using `ipconfig` if the app suddenly says "Host Unreachable".
* If you add new exercises, make sure to test them live using the `live_test.py` script in the `ai-engine` before integrating them into the mobile app.
