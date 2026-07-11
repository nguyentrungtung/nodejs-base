import { Response } from 'express';

const STALE_TIMEOUT_MS = 90_000;
const PRUNE_INTERVAL_MS = 30_000;

class SseManager {
  private connections = new Map<string, Set<Response>>();
  private lastWriteAt = new Map<Response, number>();

  constructor() {
    setInterval(() => {
      const now = Date.now();
      for (const [userId, conns] of this.connections) {
        for (const res of conns) {
          if (now - (this.lastWriteAt.get(res) ?? 0) > STALE_TIMEOUT_MS) {
            try {
              res.end();
            } catch {}
            this.disconnect(userId, res);
          }
        }
      }
    }, PRUNE_INTERVAL_MS);
  }

  connect(userId: string, res: Response): void {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(res);
    this.lastWriteAt.set(res, Date.now());
  }

  disconnect(userId: string, res: Response): void {
    const conns = this.connections.get(userId);
    if (!conns) return;
    conns.delete(res);
    this.lastWriteAt.delete(res);
    if (conns.size === 0) this.connections.delete(userId);
  }

  push(userId: string, data: unknown): void {
    const conns = this.connections.get(userId);
    if (!conns || conns.size === 0) return;
    const payload = `data: ${JSON.stringify(data)}\n\n`;
    for (const res of conns) {
      try {
        res.write(payload);
        this.lastWriteAt.set(res, Date.now());
      } catch {
        conns.delete(res);
        this.lastWriteAt.delete(res);
      }
    }
  }

  activeCount(): number {
    let total = 0;
    for (const set of this.connections.values()) total += set.size;
    return total;
  }
}

export const sseManager = new SseManager();
