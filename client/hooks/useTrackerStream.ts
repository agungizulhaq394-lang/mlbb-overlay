import { useEffect, useRef, useState } from 'react';
import type { FullTrackerState, TrackerEvent } from '../types';

/**
 * Persistent SSE hook designed for OBS Browser Source & Dashboard.
 * Never reloads the page; automatically reconnects if the backend restarts,
 * and exposes transient dynamic event triggers that expire cleanly back to ambient loop.
 */
export function useTrackerStream() {
  const [state, setState] = useState<FullTrackerState | null>(null);
  const [activeEvent, setActiveEvent] = useState<TrackerEvent | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const eventTimerRef = useRef<number | null>(null);
  const lastEventIdRef = useRef<string | null>(null);

  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const triggerTransientEvent = (evt: TrackerEvent) => {
      if (!evt || evt.id === lastEventIdRef.current) return;
      lastEventIdRef.current = evt.id;
      setActiveEvent(evt);
      if (eventTimerRef.current) window.clearTimeout(eventTimerRef.current);
      const durationMs = evt.type === 'RANK_UP' ? 6500 : 5000;
      eventTimerRef.current = window.setTimeout(() => {
        setActiveEvent(null);
      }, durationMs);
    };

    const connectSse = () => {
      if (closed) return;
      source = new EventSource('/api/stream');

      source.addEventListener('open', () => {
        setStreamConnected(true);
      });

      source.addEventListener('state', (e) => {
        try {
          const parsed = JSON.parse((e as MessageEvent).data) as FullTrackerState;
          setState(parsed);
          setStreamConnected(true);
        } catch {
          // ignore malformed event
        }
      });

      source.addEventListener('tracker_event', (e) => {
        try {
          const parsed = JSON.parse((e as MessageEvent).data) as TrackerEvent;
          triggerTransientEvent(parsed);
        } catch {
          // ignore
        }
      });

      source.onerror = () => {
        setStreamConnected(false);
        source?.close();
        if (!closed) {
          reconnectTimer = window.setTimeout(connectSse, 3000);
        }
      };
    };

    // Immediate initial REST fetch so first frame paints instantaneously
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: FullTrackerState | null) => {
        if (data && !closed) setState(data);
      })
      .catch(() => undefined);

    connectSse();

    return () => {
      closed = true;
      source?.close();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (eventTimerRef.current) window.clearTimeout(eventTimerRef.current);
    };
  }, []);

  return { state, setState, activeEvent, streamConnected };
}
