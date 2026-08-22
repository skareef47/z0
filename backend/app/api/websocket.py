import asyncio
import json
import logging
from typing import List, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.video_processor import VideoProcessor

logger = logging.getLogger(__name__)

router = APIRouter(tags=["WebSocket"])


class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self.processor: VideoProcessor = VideoProcessor(camera_id=1)
        self.processor_task: asyncio.Task = None
        
        # Connect VideoAnalysisService to broadcast
        from app.services.video_analysis_service import VideoAnalysisService
        VideoAnalysisService().set_broadcast_callback(self.broadcast_json)

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)
        logger.info(f"WebSocket client connected. Total clients: {len(self.active_connections)}")

        # Start streaming processor if not already running
        if self.processor_task is None or self.processor_task.done():
            self.processor_task = asyncio.create_task(
                self.processor.start(
                    source_type="simulation",
                    broadcast_callback=self.broadcast_json
                )
            )

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)
        logger.info(f"WebSocket client disconnected. Remaining clients: {len(self.active_connections)}")
        # If no clients left, can pause/stop processor or let it run
        if len(self.active_connections) == 0 and self.processor_task and not self.processor_task.done():
            pass

    async def broadcast_json(self, data: dict):
        if not self.active_connections:
            return

        dead_connections = set()
        for connection in list(self.active_connections):
            try:
                await connection.send_json(data)
            except Exception as e:
                logger.warning(f"Failed to send to client: {e}")
                dead_connections.add(connection)

        for dead in dead_connections:
            self.active_connections.discard(dead)


manager = ConnectionManager()


@router.websocket("/ws/monitor")
async def websocket_monitoring_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Listen for client control commands (e.g. change camera, switch mode)
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                cmd = msg.get("command")
                if cmd == "set_camera":
                    cam_id = msg.get("camera_id", 1)
                    manager.processor.camera_id = cam_id
                    logger.info(f"Switched monitoring to camera {cam_id}")
                elif cmd == "set_source":
                    src = msg.get("source", "simulation")
                    manager.processor.source_type = src
                elif cmd == "set_mode":
                    mode = msg.get("mode", "demo")
                    manager.processor.set_mode(mode)
                    logger.info(f"WebSocket switched AI mode to: {mode}")
                elif cmd == "ping":
                    await websocket.send_json({"type": "pong", "timestamp": msg.get("timestamp")})
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket exception: {e}")
        manager.disconnect(websocket)
