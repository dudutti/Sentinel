// Connects to /ws, exposes live state. Auto-reconnects with backoff.
import { useEffect, useRef, useState, useCallback } from 'react';

export function useWebSocket() {
  const [snapshot, setSnapshot] = useState([]);
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);
  const wsRef = useRef(null);
  const reconnectRef = useRef(0);
  const [liveUpdates, setLiveUpdates] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        reconnectRef.current = 0;
      };
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'snapshot') {
            setSnapshot(msg.data || []);
          } else if (msg.type === 'check') {
            setLastEvent(msg);
            setLiveUpdates((n) => n + 1);
            // Update the snapshot optimistically so the UI reacts instantly.
            setSnapshot((prev) => prev.map((row) => {
              if (row.site.id !== msg.site_id) return row;
              return {
                ...row,
                last_check: msg.check,
                ongoing_incident: msg.incident ?? row.ongoing_incident,
              };
            }));
          }
        } catch {}
      };
      ws.onclose = () => {
        setConnected(false);
        if (cancelled) return;
        const delay = Math.min(15000, 500 * Math.pow(2, reconnectRef.current++));
        setTimeout(connect, delay);
      };
      ws.onerror = () => ws.close();
    };

    connect();
    return () => { cancelled = true; wsRef.current?.close(); };
  }, []);

  const refresh = useCallback(async () => {
    // Helper: trigger a refetch via WS snapshot. The server pushes snapshot on connect.
    wsRef.current?.close();
  }, []);

  return { snapshot, connected, lastEvent, liveUpdates, refresh };
}
