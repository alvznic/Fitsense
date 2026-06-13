# FitSense - How to Run the App Locally

If you've closed all your terminals and want to start the app again, follow these steps. You will need to open **two separate terminal windows**.

## Terminal 1: Start the AI Engine (Backend)

The AI Engine handles the heavy lifting, analyzing the camera frames and determining your exercise reps and form using MediaPipe.

1. Open a new terminal.
2. Navigate to the AI Engine folder:
   ```powershell
   cd D:\FITSENSE\apps\ai-engine
   ```
3. Activate the Python virtual environment:
   ```powershell
   .\.venv\Scripts\activate
   ```
4. Start the FastAPI WebSocket server:
   ```powershell
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   *(Keep this terminal open and running)*

---

## Terminal 2: Start the Mobile App (Frontend)

The Frontend handles the UI, the camera feed, and communicates with the AI engine.

1. Open a second terminal window.
2. Navigate to the frontend folder:
   ```powershell
   cd D:\FITSENSE\apps\frontend
   ```
3. Start the Expo development bundler over a public tunnel:
   ```powershell
   npx expo start --tunnel
   ```
   *(Keep this terminal open and running)*

---

## Step 3: Launch the App on Your Phone

1. Ensure your phone is connected to the **same Wi-Fi network** as your computer.
2. Open your custom compiled **FitSense app** (the `frontend-app.apk` you installed earlier) on your phone.
3. If it doesn't automatically connect to your computer, you can scan the QR code that appeared in Terminal 2 using your phone's camera, or tap the local/tunnel URL listed in the app's development menu.

### Troubleshooting Network Issues
If the app opens but cannot connect to the AI Engine (i.e. the voice feedback doesn't work), your router may have assigned your computer a new local IP address. 

To fix this:
1. Open Command Prompt on your computer and type `ipconfig`.
2. Look for your `IPv4 Address` (e.g., `192.168.1.XX`).
3. Open `D:\FITSENSE\apps\frontend\src\services\websocket.ts` in your code editor.
4. Update `line 19` with your new IP address:
   ```typescript
   private url = "ws://192.168.1.XX:8000/ws/exercise"; 
   ```
5. Save the file. The app will automatically reload and connect!
