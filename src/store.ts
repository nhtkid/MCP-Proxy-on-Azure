import { promises as fs } from 'node:fs';
import path from 'node:path';

import { buildPresetBundles, createSeedStore } from './seed.js';
import type { CatalogTool, StoreData, ToolProfile } from './types.js';

const DATA_FILE = path.resolve(process.cwd(), 'data', 'store.json');

export async function ensureStore(): Promise<StoreData> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    const normalized: StoreData = {
      ...parsed,
      bundles: buildPresetBundles(parsed.catalog)
    };

    const bundleChanged = JSON.stringify(parsed.bundles) !== JSON.stringify(normalized.bundles);
    if (bundleChanged) {
      await writeStore(normalized);
    }

    return normalized;
  } catch {
    const seeded = createSeedStore();
    await writeStore(seeded);
    return seeded;
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export async function listState(): Promise<StoreData> {
  return ensureStore();
}

export function getCatalogToolMap(catalog: CatalogTool[]): Map<string, CatalogTool> {
  return new Map(catalog.map((tool) => [tool.name, tool]));
}

export function getActiveProfile(store: StoreData): ToolProfile | null {
  if (!store.activeProfileId) {
    return null;
  }

  return store.profiles.find((profile) => profile.id === store.activeProfileId) ?? null;
}

export async function saveProfile(input: Omit<ToolProfile, 'createdAt' | 'updatedAt' | 'published'> & { published?: boolean }): Promise<ToolProfile> {
  const store = await ensureStore();
  const now = new Date().toISOString();
  const existingIndex = store.profiles.findIndex((profile) => profile.id === input.id);

  const profile: ToolProfile = {
    id: input.id,
    name: input.name,
    description: input.description,
    toolNames: [...input.toolNames],
    sourceBundleId: input.sourceBundleId,
    published: input.published ?? (existingIndex >= 0 ? store.profiles[existingIndex].published : false),
    createdAt: existingIndex >= 0 ? store.profiles[existingIndex].createdAt : now,
    updatedAt: now
  };

  if (existingIndex >= 0) {
    store.profiles[existingIndex] = profile;
  } else {
    store.profiles.unshift(profile);
  }

  await writeStore(store);
  return profile;
}

export async function publishProfile(profileId: string): Promise<StoreData> {
  const store = await ensureStore();
  store.profiles = store.profiles.map((profile) => ({
    ...profile,
    published: profile.id === profileId
  }));
  store.activeProfileId = profileId;
  await writeStore(store);
  return store;
}

export async function replaceCatalog(catalog: CatalogTool[], source: StoreData['catalogSource']): Promise<StoreData> {
  const store = await ensureStore();
  const currentProfiles = store.profiles.map((profile) => ({
    ...profile,
    toolNames: profile.toolNames.filter((toolName) => catalog.some((tool) => tool.name === toolName))
  }));

  store.catalog = catalog;
  store.bundles = buildPresetBundles(catalog);
  store.catalogSource = source;
  store.lastCatalogSyncAt = new Date().toISOString();
  store.profiles = currentProfiles;

  if (store.activeProfileId) {
    const active = store.profiles.find((profile) => profile.id === store.activeProfileId);
    if (!active || active.toolNames.length === 0) {
      store.activeProfileId = store.profiles[0]?.id ?? null;
      if (store.activeProfileId) {
        store.profiles = store.profiles.map((profile) => ({
          ...profile,
          published: profile.id === store.activeProfileId
        }));
      }
    }
  }

  await writeStore(store);
  return store;
}
