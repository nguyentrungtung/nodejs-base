/**
 * integration.repository.ts
 * Data access for IntegrationConnector with AES-256-GCM encryption of the config field.
 */
import crypto from 'node:crypto';
import { prisma } from '@common/db/prisma';
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import { config } from '../../config/env.config';

// ─── AES-256-GCM encryption helpers ──────────────────────────────────────────

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function getKey(): Buffer {
  const hexKey = config.webhook.encryptionKey;
  if (!hexKey || hexKey.length !== 64) {
    // Fall back to a dev-mode key so the service starts without config;
    // in production, WEBHOOK_ENCRYPTION_KEY must be set.
    if (config.isProd) {
      throw new Error('WEBHOOK_ENCRYPTION_KEY must be a 64-char hex string in production');
    }
    return crypto.scryptSync('dev-fallback-key', 'salt', 32);
  }
  return Buffer.from(hexKey, 'hex');
}

function encryptConfig(plainObj: Record<string, unknown>): string {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plain = JSON.stringify(plainObj);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptConfig(encrypted: string): Record<string, unknown> {
  const parts = encrypted.split(':');
  if (parts.length !== 3) throw new Error('Invalid encrypted config format');
  const [ivHex, tagHex, dataHex] = parts as [string, string, string];
  const key = getKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8')) as Record<string, unknown>;
}

// ─── Repository ───────────────────────────────────────────────────────────────

export const integrationRepository = {
  async findById(id: string) {
    const connector = await prisma.integrationConnector.findFirst({
      where: { id, deletedAt: null },
    });
    if (!connector) {
      throw new NotFoundException('Integration connector not found', {
        code: ErrorCode.INTEGRATION_NOT_FOUND,
      });
    }
    return {
      ...connector,
      config: decryptConfig(connector.config as string),
    };
  },

  async findByType(connectorType: string) {
    const connectors = await prisma.integrationConnector.findMany({
      where: { connectorType, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return connectors.map((c) => ({
      ...c,
      config: decryptConfig(c.config as string),
    }));
  },

  async findAll() {
    const connectors = await prisma.integrationConnector.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return connectors.map((c) => ({
      ...c,
      config: decryptConfig(c.config as string),
    }));
  },

  async findActiveByEventType(eventType: string) {
    const connectors = await prisma.integrationConnector.findMany({
      where: { isActive: true, status: 'connected', deletedAt: null },
    });
    return connectors
      .filter((c) => {
        const events = c.subscribedEvents as string[];
        return events.includes(eventType) || events.includes('*');
      })
      .map((c) => ({
        ...c,
        config: decryptConfig(c.config as string),
      }));
  },

  async create(data: {
    connectorType: string;
    name: string;
    config: Record<string, unknown>;
    subscribedEvents: string[];
    status: string;
    createdBy: string;
    updatedBy: string;
  }) {
    return prisma.integrationConnector.create({
      data: {
        connectorType: data.connectorType,
        name: data.name,
        config: encryptConfig(data.config),
        subscribedEvents: data.subscribedEvents,
        status: data.status,
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
      },
    });
  },

  async update(
    id: string,
    data: {
      name?: string;
      config?: Record<string, unknown>;
      subscribedEvents?: string[];
      status?: string;
      lastError?: string | null;
      lastConnectedAt?: Date | null;
      isActive?: boolean;
      updatedBy: string;
    },
  ) {
    const { config: configData, ...rest } = data;
    return prisma.integrationConnector.update({
      where: { id },
      data: {
        ...rest,
        ...(configData !== undefined ? { config: encryptConfig(configData) } : {}),
      },
    });
  },

  async softDelete(id: string) {
    return prisma.integrationConnector.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  },
};
