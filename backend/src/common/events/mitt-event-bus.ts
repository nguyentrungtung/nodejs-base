import mitt, { Emitter } from 'mitt';
import { DomainEvents } from './domain-events';
import { DomainEventBus } from './domain-event-bus';

// IMPORTANT: emit() MUST be called AFTER await on DB operations complete.
// Never emit inside a Prisma $transaction block.
class MittEventBus implements DomainEventBus {
  private emitter: Emitter<DomainEvents>;

  constructor() {
    this.emitter = mitt<DomainEvents>();
  }

  emit<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): void {
    this.emitter.emit(event, payload);
  }

  on<K extends keyof DomainEvents>(
    event: K,
    handler: (payload: DomainEvents[K]) => void
  ): void {
    this.emitter.on(event, handler);
  }

  off<K extends keyof DomainEvents>(
    event: K,
    handler: (payload: DomainEvents[K]) => void
  ): void {
    this.emitter.off(event, handler);
  }
}

export const eventBus: DomainEventBus = new MittEventBus();
