# Feature Specification: Webhooks & Integration Platform

**Feature Branch**: `010-webhooks-integration`

**Created**: 2026-07-02

**Status**: Draft

**Input**: User description: "phân tích và phát triển tính năng Webhooks / Integration. Outbound webhooks (notify external systems), Inbound webhooks (receive events), Integration marketplace (Slack, Zapier...), nó có thể để phát cho các hệ thống ngoài, ví dụ như các sàn thương mại điện tử có webhook để khi kết nối có thể đồng bộ đơn hàng khi được xử lý, giao xong, và nhiều mục đích khác nữa, có thể nhận, có thể tích hợp."

---

## Clarifications

### Session 2026-07-02

- Q: What delivery guarantee should outbound webhooks provide? → A: At-least-once — system guarantees delivery but may send duplicates on retry; consumers must be idempotent.
- Q: How should inbound webhook endpoints be protected against excessive request volume? → A: Per-channel rate limit — each inbound channel has a configurable max requests/minute; excess requests receive a 429 response, isolating one misbehaving partner from affecting others.
- Q: What format should outbound webhook payloads use, and how are schema changes managed? → A: JSON with versioned envelope — each payload includes `event`, `version`, `timestamp`, and `data` fields; version increments on breaking schema changes so consumers can adapt without brittle parsing.
- Q: What is the maximum total time the system retries a failed outbound delivery before permanently abandoning it? → A: 24 hours — gives external systems a full business day to recover from outages before the delivery is marked permanently failed.
- Q: How should personally identifiable information (PII) in outbound webhook payloads be handled? → A: Field-level filtering per webhook — admin can configure a list of fields to exclude from the payload before delivery; excluded fields are stripped entirely, not masked.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Send Outbound Webhook When a Business Event Occurs (Priority: P1)

A business operator (admin or developer) configures the system to automatically send an HTTP notification to an external URL every time a specific event happens — for example, when an order is confirmed, shipped, or delivered. The external system (e-commerce platform, logistics partner, CRM) receives and processes the notification without any manual action.

**Why this priority**: This is the core value proposition. Without the ability to push events outward, no integration is possible. All other stories depend on this foundation.

**Independent Test**: Can be fully tested by creating a webhook endpoint pointing to a test receiver (e.g., a public request-bin service), triggering an order-confirmed event, and confirming the external URL received the correct payload.

**Acceptance Scenarios**:

1. **Given** an outbound webhook is configured for the "order.confirmed" event with a target URL, **When** an order transitions to "confirmed" status, **Then** the system sends an HTTP POST request to the target URL within 5 seconds containing the order details in a structured format.
2. **Given** the target URL is temporarily unavailable, **When** the delivery attempt fails, **Then** the system retries delivery with increasing intervals (at least 3 attempts) and records the failure.
3. **Given** a webhook was successfully delivered, **When** an admin views the webhook logs, **Then** they can see the delivery timestamp, payload summary, and HTTP response code from the external server.
4. **Given** a webhook endpoint returns a non-2xx response, **Then** the system treats the delivery as failed and schedules a retry.

---

### User Story 2 — Receive and Process Inbound Webhook Events (Priority: P2)

An external system (e.g., payment gateway, supplier platform, logistics provider) sends event notifications to the application via a dedicated inbound URL. The system validates the incoming request, routes it to the appropriate handler, and takes action — for example, updating an order's payment status or syncing inventory levels.

**Why this priority**: Inbound webhooks complete the two-way integration loop. They allow the application to react to events happening in partner systems without polling.

**Independent Test**: Can be fully tested by sending a simulated POST request (e.g., a payment.completed event) to the inbound endpoint and verifying the order's payment status is updated in the system.

**Acceptance Scenarios**:

1. **Given** an inbound webhook endpoint is registered for a specific integration (e.g., payment gateway), **When** the external system POSTs an event payload to the endpoint, **Then** the system validates the request signature and processes the event within 3 seconds.
2. **Given** an inbound request with an invalid or missing signature, **When** the system receives it, **Then** it rejects the request with an appropriate error response and logs the rejected attempt.
3. **Given** an inbound event that maps to a known action (e.g., "payment.completed" → mark order as paid), **When** processed, **Then** the corresponding business entity is updated and an audit record is created.
4. **Given** an inbound event type that is not recognized or has no handler registered, **When** received, **Then** the system acknowledges receipt without error and logs the unhandled event for review.

---

### User Story 3 — Manage Webhooks via an Admin Dashboard (Priority: P3)

An administrator can view, create, edit, and delete outbound webhook configurations through a UI dashboard. They can also inspect delivery history, see retry attempts, and manually trigger a re-delivery for a failed event.

**Why this priority**: Without management visibility, webhook misconfigurations are difficult to diagnose. This story adds operational control on top of the delivery engine.

**Independent Test**: Can be fully tested by opening the webhook admin page, creating a new endpoint, triggering an event, and then viewing the delivery log entry — all through the UI without touching any external system.

**Acceptance Scenarios**:

1. **Given** an admin is on the webhook management page, **When** they create a new outbound webhook with a name, target URL, and selected event types, **Then** the webhook is saved and active immediately.
2. **Given** a list of configured webhooks, **When** the admin views a specific webhook, **Then** they see the last 50 delivery attempts with their status (success / failed / retrying), timestamp, and response code.
3. **Given** a failed delivery in the log, **When** the admin clicks "Resend", **Then** the system immediately retries delivery to the same endpoint with the original payload.
4. **Given** an admin disables a webhook, **When** an event occurs that would normally trigger it, **Then** no delivery is attempted and no delivery log entry is created for that webhook.

---

### User Story 4 — Connect Pre-Built Integrations from the Marketplace (Priority: P4)

A non-technical operator can browse a marketplace of pre-built integrations (Slack, Zapier, email notifications, e-commerce platforms) and activate one with minimal configuration. For example, activating the Slack integration sends a Slack message to a chosen channel every time a new order is placed.

**Why this priority**: Pre-built integrations dramatically reduce setup time for the most common use cases and make the platform accessible to non-developers.

**Independent Test**: Can be fully tested by activating the Slack integration with a test webhook URL and verifying a Slack message is received when a test event is triggered.

**Acceptance Scenarios**:

1. **Given** an admin browses the integration marketplace, **When** they select the Slack integration, **Then** they are prompted only for necessary configuration (Slack webhook URL, channel name, and which events to notify) before the integration is active.
2. **Given** an active Slack integration configured for "order.shipped" events, **When** an order is marked as shipped, **Then** a formatted message appears in the designated Slack channel within 30 seconds.
3. **Given** an active Zapier integration, **When** a configured event fires, **Then** the Zapier webhook receives the event payload and triggers the linked Zap.
4. **Given** a marketplace integration that requires re-authentication (e.g., expired token), **When** the connection fails, **Then** the admin receives an in-app alert with a link to reconnect the integration.

---

### User Story 5 — Register Custom Inbound Channels per Integration (Priority: P5)

A developer can generate a unique, secret inbound URL per integration or partner. Each URL is independent — revoking one does not affect others. The developer can view the endpoint URL and regenerate the secret at any time.

**Why this priority**: Security-first inbound webhook management ensures that each partner has an isolated channel. Revoking access from one partner doesn't disrupt others.

**Independent Test**: Can be tested by creating two inbound channels, revoking one secret, confirming that old requests to the revoked channel are rejected while the other channel continues to work.

**Acceptance Scenarios**:

1. **Given** an admin creates a new inbound webhook channel for "Shopee Orders", **When** created, **Then** a unique endpoint URL and a signing secret are generated and displayed.
2. **Given** an existing inbound channel, **When** the admin regenerates the secret, **Then** the old secret immediately becomes invalid and requests signed with it are rejected.
3. **Given** two active inbound channels, **When** one is deleted, **Then** requests to the deleted channel's URL are rejected, while the other channel continues to operate normally.

---

### Edge Cases

- What happens when the same event fires multiple times within a short window? (By design, at-least-once delivery means duplicates may occur; each outbound payload includes a unique event ID so consumers can deduplicate if needed.)
- How does the system handle very large payloads from inbound webhooks (payload size limits)?
- What happens if the target URL of an outbound webhook permanently fails after all retries are exhausted?
- How are circular integrations prevented (System A triggers System B which triggers System A)?
- What happens when a webhook configuration is deleted but delivery retries are still queued?
- How does the system handle timezone differences in event timestamps across integrations?
- What if two integrations respond to the same inbound event type — do both handlers run?

---

## Requirements *(mandatory)*

### Functional Requirements

**Outbound Webhooks**

- **FR-001**: System MUST allow administrators to create outbound webhook endpoints by specifying a name, target URL, and one or more event types to subscribe to.
- **FR-002**: System MUST deliver an HTTP POST notification to the target URL within 5 seconds of the subscribed event occurring.
- **FR-003**: System MUST include a digital signature in each outbound request so that the receiving system can verify authenticity.
- **FR-003b**: All outbound webhook payloads MUST be delivered as JSON with a standard envelope containing: `event` (the event type name), `version` (integer, increments on breaking schema changes), `id` (unique event ID for consumer-side deduplication), `timestamp` (ISO 8601), and `data` (event-specific payload). When a payload schema changes in a breaking way, `version` MUST be incremented; consumers subscribed to an older version continue receiving the old schema until they migrate.
- **FR-004**: System MUST operate with **at-least-once** delivery semantics: it retries failed outbound deliveries using exponential backoff for a maximum total window of **24 hours** from the first delivery attempt. If delivery has not succeeded after 24 hours, the attempt is marked permanently failed and no further retries are made. Duplicate deliveries are possible during retries; external consumers are expected to handle idempotency.
- **FR-005**: System MUST maintain a delivery log for each outbound webhook showing the event type, payload summary, delivery timestamp, HTTP response code, and final status (success / failed / pending).
- **FR-006**: System MUST allow administrators to manually trigger a re-delivery of any past event from the delivery log.
- **FR-007**: System MUST allow administrators to enable or disable individual outbound webhooks without deleting them.
- **FR-008**: System MUST notify the administrator (via in-app alert) when a webhook has permanently failed after all retries are exhausted.

**Inbound Webhooks**

- **FR-009**: System MUST allow creation of isolated inbound webhook channels, each with a unique endpoint URL and a signing secret.
- **FR-010**: System MUST validate the digital signature of every inbound request; unsigned or invalidly signed requests MUST be rejected with an appropriate error response.
- **FR-011**: System MUST route inbound events to registered handlers based on event type, and execute the corresponding business action (e.g., update order status, sync inventory).
- **FR-012**: System MUST log all inbound requests regardless of outcome, including rejected ones, with the source IP, event type, signature validation result, and processing result.
- **FR-013**: System MUST allow administrators to regenerate the signing secret for an inbound channel without deleting it; the previous secret MUST immediately become invalid.
- **FR-014**: System MUST respond to inbound requests within 3 seconds and acknowledge receipt independently of how long the business action processing takes.
- **FR-015**: Inbound payloads MUST be limited in size; requests exceeding the limit MUST be rejected with a clear error.
- **FR-015b**: Each inbound channel MUST enforce a configurable per-minute request rate limit; requests exceeding the limit MUST be rejected with a 429 response. The default limit applies at channel creation and can be adjusted per channel by an administrator. One channel exceeding its limit MUST NOT affect other channels.

**Integration Marketplace**

- **FR-016**: System MUST provide a marketplace listing of pre-built integrations (minimum: Slack, Zapier, and at least one e-commerce platform connector).
- **FR-017**: Each marketplace integration MUST guide the user through configuration via a step-by-step wizard requiring only the information specific to that integration.
- **FR-018**: System MUST display the connection status of each active marketplace integration (connected, disconnected, error).
- **FR-019**: System MUST send an in-app alert when a marketplace integration loses its connection (e.g., expired token, revoked access).
- **FR-020**: System MUST allow administrators to disconnect and reconnect marketplace integrations at any time without losing the integration configuration.

**Security & Compliance**

- **FR-021**: Signing secrets for both outbound and inbound webhooks MUST be stored securely and never returned in full via the API after initial creation.
- **FR-021b**: Administrators MUST be able to configure a field exclusion list per outbound webhook. Fields on the exclusion list MUST be stripped from the payload before delivery; the stripped fields MUST NOT appear in the delivery log payload snapshot. This allows operators to prevent PII (e.g., `customer.email`, `customer.phone`) from being sent to external endpoints that do not require it.
- **FR-022**: System MUST support IP allowlisting per inbound channel so that requests from unexpected IP ranges can be automatically rejected.
- **FR-023**: All webhook delivery history and inbound event logs MUST be retained for at least 30 days.

### Key Entities

- **Outbound Webhook**: A registered endpoint with a name, target URL, list of subscribed event types, active/inactive status, signing secret, and an optional field exclusion list (payload fields to strip before delivery). Has many delivery attempts.
- **Delivery Attempt**: A record of a single outbound delivery: webhook reference, event reference, unique event ID (included in the payload header to allow consumer-side deduplication), payload snapshot, HTTP response code, delivery timestamp, and status (success / failed / retrying / permanently_failed).
- **Inbound Channel**: An isolated inbound receiver with a unique URL slug, signing secret, owner label (e.g., "Shopee"), and an event-handler mapping.
- **Inbound Event Log**: A record of each received inbound request: channel, source IP, event type, validation result, processing status, and timestamps.
- **Marketplace Integration**: A pre-configured integration template tied to a specific external platform (Slack, Zapier, etc.) with connection state and user-supplied credentials/tokens.
- **Business Event**: An internal system event (e.g., `order.confirmed`, `user.created`, `payment.received`) that can be subscribed to by outbound webhooks. Each event type carries a schema version; breaking changes increment the version while the previous version remains available to existing subscribers during a migration window.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Outbound webhook notifications are delivered to external systems within 5 seconds of the triggering event in 99% of cases under normal load.
- **SC-002**: Permanently failed webhooks (after the 24-hour retry window is exhausted) are surfaced to administrators via in-app alert within 1 minute of final failure.
- **SC-003**: Inbound webhook events are acknowledged within 3 seconds in 99.5% of cases.
- **SC-004**: Activating a pre-built marketplace integration (Slack, Zapier) requires fewer than 5 configuration fields and can be completed by a non-technical user in under 3 minutes.
- **SC-005**: Delivery history and inbound event logs are available for review within 10 seconds for any date range within the 30-day retention window.
- **SC-006**: Administrators can identify and re-send any failed outbound delivery within 2 clicks from the webhook dashboard.
- **SC-007**: Revoking or regenerating an inbound channel's signing secret takes effect immediately; 100% of subsequent requests signed with the old secret are rejected.
- **SC-008**: The system supports at least 500 concurrent outbound deliveries without delivery delay exceeding the 5-second target.

---

## Assumptions

- **In scope for v1**: Outbound webhook engine, inbound channel management, delivery logging, re-delivery, Slack integration, Zapier integration, and at least one e-commerce platform connector (e.g., Shopee or WooCommerce).
- **Out of scope for v1**: Real-time streaming (WebSocket-based push), GraphQL subscriptions, native mobile push notifications via this system, and bi-directional sync with full conflict resolution.
- Authentication: Administrators accessing the webhook management UI are already authenticated via the existing platform auth system; no new auth flow is required.
- The existing background job/queue system (feature 009) is used for reliable outbound delivery and retry scheduling; this feature does not need to implement its own queue.
- Inbound payload size is assumed to be limited to 1 MB per request; larger payloads are a rare edge case and will be rejected with a clear error.
- Each pre-built marketplace integration stores only what is required to operate (e.g., a Slack webhook URL or Zapier target URL); OAuth token management is included only if the specific integration requires it.
- Event types available for subscription are sourced from a centrally managed event catalog; adding new event types to the catalog is a developer task not requiring UI changes.
- The e-commerce platform connector in v1 supports at minimum: `order.confirmed`, `order.shipped`, `order.delivered`, and `order.cancelled` event types.
- IP allowlisting per inbound channel is optional; by default all IPs are allowed.
- Request signatures use an industry-standard keyed-hash algorithm applied to the payload and a shared secret; this is noted here because it affects security review scope.
