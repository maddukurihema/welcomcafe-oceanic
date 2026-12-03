import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';

export interface RealtimeEvent {
  type:
    | 'order:created'
    | 'order:updated'
    | 'delivery:updated'
    | 'menu:updated'
    | 'notification:created';
  payload: Record<string, unknown>;
  timestamp: string;
}

let wss: WebSocketServer | null = null;

export function initRealtimeServer(server: HttpServer) {
  if (wss) return wss;

  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'connected',
        timestamp: new Date().toISOString(),
      })
    );
  });

  return wss;
}

export function broadcastRealtimeEvent(
  type: RealtimeEvent['type'],
  payload: Record<string, unknown>
) {
  if (!wss) return;
  const message = JSON.stringify({
    type,
    payload,
    timestamp: new Date().toISOString(),
  });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}
