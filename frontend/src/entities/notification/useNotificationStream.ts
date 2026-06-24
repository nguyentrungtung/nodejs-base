import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getAccessToken } from '@shared/api/client';
import { useAuth } from '@shared/hooks/useAuth';
import { NOTIFICATIONS_KEY } from './notification.api';

const BASE_URL = import.meta.env['VITE_API_URL'] ?? 'http://localhost:3000';
const RECONNECT_DELAY_MS = 3_000;

export function useNotificationStream(onNew?: () => void) {
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const activeRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    activeRef.current = true;

    async function connect() {
      while (activeRef.current) {
        const token = getAccessToken();
        if (!token) {
          await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
          continue;
        }

        const ctrl = new AbortController();
        abortRef.current = ctrl;

        try {
          const res = await fetch(`${BASE_URL}/api/v1/notifications/stream`, {
            headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
            signal: ctrl.signal,
          });

          if (!res.ok || !res.body) {
            await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
            continue;
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';

          while (activeRef.current) {
            const { done, value } = await reader.read();
            if (done) break;

            buf += decoder.decode(value, { stream: true });
            const lines = buf.split('\n');
            buf = lines.pop() ?? '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  JSON.parse(line.slice(6));
                  qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
                  onNew?.();
                } catch {
                  // ignore malformed data lines
                }
              }
            }
          }
        } catch {
          if (!activeRef.current) break;
          await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
        }
      }
    }

    connect();

    return () => {
      activeRef.current = false;
      abortRef.current?.abort();
    };
  }, [isAuthenticated]);
}
