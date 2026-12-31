import type { Response } from 'express';
import type { FullTrackerState, TrackerEvent } from '../types/mlbb.js';

interface SseClient {
  id: string;
  res: Response;
}

/**
 * Zero-dependency Server-Sent Events (SSE) broadcaster.
 * Keeps OBS Browser Source and Dashboard tabs synchronized in real time
 * with automatic heartbeat frames and zero page reloads.
 */
export class TrackerEventBus {
  private clients = new Map<string, SseClient>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private clientSeq = 0;

  constructor() {
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients.values()) {
        try {
          client.res.write(`: heartbeat ${Date.now()}\n\n`);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }, 20_000);
    this.heartbeatTimer.unref?.();
  }

  get clientCount(): number {
    return this.clients.size;
  }

  subscribe(res: Response, initialState: FullTrackerState): string {
    const id = `sse_${++this.clientSeq}`;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    this.clients.set(id, { id, res });

    this.sendToClient(res, 'state', initialState);

    res.on('close', () => {
      this.clients.delete(id);
    });

    return id;
  }

  broadcastState(state: FullTrackerState): void {
    for (const client of this.clients.values()) {
      try {
        this.sendToClient(client.res, 'state', state);
      } catch {
        this.clients.delete(client.id);
      }
    }
  }

  broadcastEvent(event: TrackerEvent): void {
    for (const client of this.clients.values()) {
      try {
        this.sendToClient(client.res, 'tracker_event', event);
      } catch {
        this.clients.delete(client.id);
      }
    }
  }

  private sendToClient(res: Response, eventName: string, data: unknown): void {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }

  dispose(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of this.clients.values()) {
      try {
        client.res.end();
      } catch {
        // ignore
      }
    }
    this.clients.clear();
  }
}
