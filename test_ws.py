import asyncio
import websockets
import json

async def test_ws():
    uri = "wss://hygiene-chronicle-sword-rights.trycloudflare.com/ws/exercise"
    print(f"Connecting to {uri}...")
    try:
        async with websockets.connect(uri) as websocket:
            print("Connected! Sending dummy frame...")
            await websocket.send(json.dumps({
                "exercise": "lateral_raise",
                "image_base64": "dummy"
            }))
            
            print("Waiting for response...")
            response = await websocket.recv()
            print(f"Received: {response}")
    except Exception as e:
        print(f"Error: {e}")

asyncio.run(test_ws())
