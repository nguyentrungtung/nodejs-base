export type SettingSummary = {
  id: string;
  key: string;
  value: unknown;
  type: string;
  group: string;
  isPublic: boolean;
  description: string | null;
  updatedAt: Date;
};
