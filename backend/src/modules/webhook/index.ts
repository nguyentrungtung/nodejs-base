// Webhook module public surface — v1 exposes nothing to other modules.
// Side-effect import of webhook.events registers domain event listeners.
export { registerWebhookEventListeners } from './webhook.events';
