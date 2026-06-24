import { Response } from 'express';

class SseManager {
  private connections = new Map<string, Set<Response>>();

  connect(userId: string, res: Response): void {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(res);
  }

  disconnect(userId: string, res: Response): void {
    const conns = this.connections.get(userId);
    if (!conns) return;
    conns.delete(res);
    if (conns.size === 0) this.connections.delete(userId);
  }

  push(userId: string, data: unknown): void {
    const conns = this.connections.get(userId);
    if (!conns || conns.size === 0) return;
    const payload = `data: ${JSON.stringify(data)}\n\n`;
    for (const res of conns) {
      try {
        res.write(payload);
      } catch {
        conns.delete(res);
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
