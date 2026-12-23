from typing import Any, Dict, List, Optional, Set

from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections for targeted user and broadcast events."""

    def __init__(self) -> None:
        self.user_connections: Dict[int, Set[WebSocket]] = {}
        self.all_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket, user_id: Optional[int] = None) -> None:
        await websocket.accept()
        self.all_connections.add(websocket)
        if user_id is not None:
            self.user_connections.setdefault(user_id, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, user_id: Optional[int] = None) -> None:
        self.all_connections.discard(websocket)
        if user_id is not None and user_id in self.user_connections:
            self.user_connections[user_id].discard(websocket)
            if not self.user_connections[user_id]:
                self.user_connections.pop(user_id, None)

    async def send_to_user(self, user_id: int, payload: Dict[str, Any]) -> None:
        connections: List[WebSocket] = list(self.user_connections.get(user_id, set()))
        for ws in connections:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(ws, user_id)

    async def broadcast(self, payload: Dict[str, Any]) -> None:
        connections: List[WebSocket] = list(self.all_connections)
        for ws in connections:
            try:
                await ws.send_json(payload)
            except Exception:
                self.all_connections.discard(ws)


ws_manager = ConnectionManager()
