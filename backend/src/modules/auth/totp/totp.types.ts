export interface TotpSetupResult {
  secret: string;
  qrCodeDataUrl: string;
  setupToken: string;
}

export interface TotpConfirmResult {
  backupCodes: string[];
}

export interface TotpStatusResult {
  enabled: boolean;
  enabledAt: Date | null;
}

export interface MfaChallengePayload {
  userId: string;
  attempts: number;
}

export interface SetupChallengePayload {
  userId: string;
  secret: string;
}
