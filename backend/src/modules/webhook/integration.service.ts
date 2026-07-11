/**
 * integration.service.ts
 * Marketplace integration business logic — adapter factory, connect/disconnect, test.
 */
import { integrationRepository } from './integration.repository';
import { slackAdapter } from './adapters/slack.adapter';
import { zapierAdapter } from './adapters/zapier.adapter';
import { woocommerceAdapter } from './adapters/woocommerce.adapter';
import { NotFoundException } from '@common/exception/not-found.exception';
import { UnprocessableException } from '@common/exception/unprocessable.exception';
import { ConflictException } from '@common/exception/conflict.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import type { IntegrationAdapter, IntegrationAdapterConfig } from './adapters/integration-adapter';
import type { ConnectIntegrationDto, UpdateIntegrationDto } from './integration.schema';

function getAdapter(connectorType: string): IntegrationAdapter {
  switch (connectorType) {
    case 'slack': return slackAdapter;
    case 'zapier': return zapierAdapter;
    case 'woocommerce': return woocommerceAdapter;
    default: throw new NotFoundException(`Unknown connector type: ${connectorType}`, { code: ErrorCode.INTEGRATION_NOT_FOUND });
  }
}

function buildAdapterConfig(connector: {
  id: string;
  connectorType: string;
  config: Record<string, unknown>;
  subscribedEvents: unknown;
}): IntegrationAdapterConfig {
  return {
    connectorId: connector.id,
    connectorType: connector.connectorType,
    config: connector.config,
    subscribedEvents: Array.isArray(connector.subscribedEvents) ? connector.subscribedEvents as string[] : [],
  };
}

function sanitizeConnector(connector: { config: Record<string, unknown>; [key: string]: unknown }) {
  // Never expose connector config in API response
  const { config: _config, ...rest } = connector;
  return rest;
}

export const integrationService = {
  async connect(dto: ConnectIntegrationDto, userId: string) {
    // Prevent duplicate active connectors of the same type
    const existing = await integrationRepository.findByType(dto.connectorType);
    const alreadyConnected = existing.find((c) => c.status === 'connected');
    if (alreadyConnected) {
      throw new ConflictException(
        `A connected ${dto.connectorType} integration already exists`,
        { code: ErrorCode.INTEGRATION_ALREADY_CONNECTED },
      );
    }

    const adapter = getAdapter(dto.connectorType);

    // Validate config before saving
    await adapter.connect({
      connectorId: '',
      connectorType: dto.connectorType,
      config: dto.config,
      subscribedEvents: dto.subscribedEvents,
    });

    // Test the connection — fail fast with 422 if it cannot connect
    let latencyMs = 0;
    try {
      const result = await adapter.testConnection({
        connectorId: '',
        connectorType: dto.connectorType,
        config: dto.config,
        subscribedEvents: dto.subscribedEvents,
      });
      latencyMs = result.latencyMs;
    } catch (err) {
      throw new UnprocessableException(
        `Cannot connect to ${dto.connectorType}: ${err instanceof Error ? err.message : String(err)}`,
        { code: ErrorCode.INTEGRATION_CONNECTION_FAILED },
      );
    }

    const connector = await integrationRepository.create({
      connectorType: dto.connectorType,
      name: dto.name,
      config: dto.config,
      subscribedEvents: dto.subscribedEvents,
      status: 'connected',
      createdBy: userId,
      updatedBy: userId,
    });

    await integrationRepository.update(connector.id, {
      lastConnectedAt: new Date(),
      updatedBy: userId,
    });

    return { ...sanitizeConnector({ ...connector, config: dto.config }), latencyMs };
  },

  async disconnect(id: string, userId: string) {
    const connector = await integrationRepository.findById(id);
    const adapter = getAdapter(connector.connectorType);
    await adapter.disconnect(buildAdapterConfig(connector));
    await integrationRepository.update(id, { status: 'disconnected', updatedBy: userId });
  },

  async testConnection(id: string) {
    const connector = await integrationRepository.findById(id);
    const adapter = getAdapter(connector.connectorType);
    try {
      const result = await adapter.testConnection(buildAdapterConfig(connector));
      return { status: 'ok', latencyMs: result.latencyMs };
    } catch (err) {
      await integrationRepository.update(id, {
        status: 'error',
        lastError: err instanceof Error ? err.message : String(err),
        updatedBy: connector.createdBy,
      });
      throw new UnprocessableException(
        `Connection test failed: ${err instanceof Error ? err.message : String(err)}`,
        { code: ErrorCode.INTEGRATION_CONNECTION_FAILED },
      );
    }
  },

  async listConnectors() {
    const connectors = await integrationRepository.findAll();
    return connectors.map(sanitizeConnector);
  },

  async getConnectorById(id: string) {
    const connector = await integrationRepository.findById(id);
    return sanitizeConnector(connector);
  },

  async updateConnector(id: string, dto: UpdateIntegrationDto, userId: string) {
    await integrationRepository.findById(id); // throws if not found
    const updated = await integrationRepository.update(id, { ...dto, updatedBy: userId });
    return sanitizeConnector({ ...updated, config: {} });
  },

  async deleteConnector(id: string) {
    await integrationRepository.findById(id);
    await integrationRepository.softDelete(id);
  },

  async sendEventToConnector(
    connectorId: string,
    connectorType: string,
    config: Record<string, unknown>,
    subscribedEvents: string[],
    eventType: string,
    payload: unknown,
  ): Promise<void> {
    const adapter = getAdapter(connectorType);
    await adapter.send(eventType, payload, {
      connectorId,
      connectorType,
      config,
      subscribedEvents,
    });
  },
};
