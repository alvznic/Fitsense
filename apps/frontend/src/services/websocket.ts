// apps/frontend/src/services/websocket.ts

export type FeedbackData = {
    reps: number;
    state: string;
    feedback: string;
    confidence: number;
    raw_label: string;
    skeleton: { x: number; y: number; z: number; v: number }[];
    feedbacks?: string[];
    raw_labels?: string[];
    error?: string;
};

export class FitSenseWebSocket {
    private ws: WebSocket | null = null;
    private onMessageCallback: ((data: FeedbackData) => void) | null = null;
    private shouldReconnect = true;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    // Can be overridden by creating a .env file with EXPO_PUBLIC_WS_URL
    private url = process.env.EXPO_PUBLIC_WS_URL || "wss://fit-sense-mobile-app.onrender.com/ws/exercise";

    connect(url?: string) {
        if (url) this.url = url;
        this.shouldReconnect = true;
        this._connect();
    }

    private _connect() {
        // Don't reconnect if we already have an open connection
        if (this.ws && this.ws.readyState === WebSocket.OPEN) return;

        console.log("[WS] Connecting to", this.url);
        try {
            this.ws = new WebSocket(this.url);
        } catch (e) {
            console.log("[WS] Failed to create WebSocket, retrying in 3s...");
            this._scheduleReconnect();
            return;
        }

        this.ws.onopen = () => {
            console.log("[WS] Connected!");
        };

        this.ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.error) {
                    console.error("[WS] AI Engine Error:", data.error);
                }
                
                // We MUST call the callback even if there is an error!
                // Otherwise, the `isAwaitingResponse` lock in tracker.tsx will permanently freeze the camera!
                if (this.onMessageCallback) {
                    this.onMessageCallback(data as FeedbackData);
                }
            } catch (e) {
                console.error("[WS] Failed to parse message", e);
            }
        };

        this.ws.onerror = () => {
            // React Native WebSocket onerror doesn't have a useful message
            console.log("[WS] Connection error, will retry...");
        };

        this.ws.onclose = () => {
            console.log("[WS] Connection closed");
            this.ws = null;
            this._scheduleReconnect();
        };
    }

    private _scheduleReconnect() {
        if (!this.shouldReconnect) return;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
            console.log("[WS] Attempting reconnect...");
            this._connect();
        }, 3000);
    }

    onMessage(callback: (data: FeedbackData) => void) {
        this.onMessageCallback = callback;
    }

    sendFrame(exercise: string, base64: string) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
                exercise,
                image_base64: base64
            }));
        }
    }

    disconnect() {
        this.shouldReconnect = false;
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }
}

export const wsService = new FitSenseWebSocket();
