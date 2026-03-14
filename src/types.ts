import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export type CatalogSource = 'seed' | 'fmp';

export interface CatalogTool extends Tool {
  category: string;
  tags: string[];
  source: CatalogSource;
  lastSyncedAt?: string;
}

export interface ToolBundle {
  id: string;
  name: string;
  description: string;
  accent: string;
  toolNames: string[];
}

export interface ToolProfile {
  id: string;
  name: string;
  description: string;
  toolNames: string[];
  sourceBundleId: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreData {
  catalog: CatalogTool[];
  bundles: ToolBundle[];
  profiles: ToolProfile[];
  activeProfileId: string | null;
  catalogSource: CatalogSource;
  lastCatalogSyncAt: string | null;
}

export interface UpstreamSettings {
  apiKey?: string;
}
