import mitt, { Emitter } from 'mitt';
import { DomainEvents } from './domain-events';
import { DomainEventBus } from './domain-event-bus';

// IMPORTANT: emit() MUST be called AFTER await on DB operations complete.
// Never emit inside a Prisma $transaction block.
class MittEventBus implements DomainEventBus {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private emitter: Emitter<any>;

  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.emitter = mitt() as unknown as Emitter<any>;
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
