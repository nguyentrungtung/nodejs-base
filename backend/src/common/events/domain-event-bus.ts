import { DomainEvents } from './domain-events';

export interface DomainEventBus {
  emit<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): void;
  on<K extends keyof DomainEvents>(
    event: K,
    handler: (payload: DomainEvents[K]) => void
  ): void;
  off<K extends keyof DomainEvents>(
    event: K,
    handler: (payload: DomainEvents[K]) => void
  ): void;
}
