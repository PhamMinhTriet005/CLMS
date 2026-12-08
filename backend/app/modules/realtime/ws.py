from __future__ import annotations

from collections import defaultdict
from typing import Any

from fastapi import WebSocket


class ParentConnectionManager:
    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, parent_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections[parent_id].add(websocket)

    def disconnect(self, parent_id: str, websocket: WebSocket) -> None:
        connections = self._connections.get(parent_id)
        if not connections:
            return
        connections.discard(websocket)
        if not connections:
            self._connections.pop(parent_id, None)

    async def broadcast(self, parent_ids: list[str], event: dict[str, Any]) -> None:
        stale: list[tuple[str, WebSocket]] = []
        for parent_id in set(parent_ids):
            for websocket in list(self._connections.get(parent_id, set())):
                try:
                    await websocket.send_json(event)
                except Exception:
                    stale.append((parent_id, websocket))
        for parent_id, websocket in stale:
            self.disconnect(parent_id, websocket)


connection_manager = ParentConnectionManager()
