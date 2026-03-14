import path from 'node:path';

import dotenv from 'dotenv';
import express from 'express';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

import { fetchFmpCatalog } from './fmp-client.js';
import { buildMcpServer } from './mcp-adapter.js';
import { getActiveProfile, listState, publishProfile, replaceCatalog, saveProfile } from './store.js';

dotenv.config();
dotenv.config({ path: '.env.local', override: true });

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const upstream = {
  apiKey: process.env.FMP_API_KEY
};

const profileSchema = z.object({
  id: z.string().min(3),
  name: z.string().min(2),
  description: z.string().min(2),
  toolNames: z.array(z.string()).max(70),
  sourceBundleId: z.string().nullable().optional()
});

const app = createMcpExpressApp({ host: '0.0.0.0' });

async function syncCatalogOnStartup(): Promise<void> {
  if (!upstream.apiKey) {
    console.log('FMP_API_KEY is not configured. Using the local seed catalog.');
    return;
  }

  try {
    const catalog = await fetchFmpCatalog(upstream);
    const state = await replaceCatalog(catalog, 'fmp');
    console.log(`Loaded ${state.catalog.length} FMP tools into the admin catalog.`);
  } catch (error) {
    console.error('Failed to sync the live FMP catalog on startup:', error);
  }
}

app.use(express.static(PUBLIC_DIR));

app.get('/health', async (_req, res) => {
  const state = await listState();
  res.json({
    ok: true,
    hasFmpKey: Boolean(upstream.apiKey),
    activeProfileId: state.activeProfileId,
    catalogCount: state.catalog.length,
    catalogSource: state.catalogSource,
    lastCatalogSyncAt: state.lastCatalogSyncAt
  });
});

app.get('/api/admin-state', async (_req, res) => {
  const state = await listState();
  res.json({
    ...state,
    environment: {
      hasFmpKey: Boolean(upstream.apiKey)
    }
  });
});

app.post('/api/catalog/sync', async (_req, res) => {
  try {
    const catalog = await fetchFmpCatalog(upstream);
    const state = await replaceCatalog(catalog, 'fmp');
    res.json({ ok: true, state });
  } catch (error) {
    res.status(400).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Unable to sync the FMP catalog.'
    });
  }
});

app.post('/api/profiles', async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ ok: false, message: parsed.error.flatten() });
    return;
  }

  const state = await listState();
  const availableToolNames = new Set(state.catalog.map((tool) => tool.name));
  const invalidTools = parsed.data.toolNames.filter((toolName) => !availableToolNames.has(toolName));

  if (invalidTools.length > 0) {
    res.status(400).json({ ok: false, message: `Unknown tools: ${invalidTools.join(', ')}` });
    return;
  }

  const profile = await saveProfile({
    ...parsed.data,
    sourceBundleId: parsed.data.sourceBundleId ?? null
  });

  res.json({ ok: true, profile });
});

app.post('/api/profiles/:id/publish', async (req, res) => {
  const state = await listState();
  const found = state.profiles.some((profile) => profile.id === req.params.id);

  if (!found) {
    res.status(404).json({ ok: false, message: 'Profile not found.' });
    return;
  }

  const updated = await publishProfile(req.params.id);
  res.json({ ok: true, state: updated });
});

app.post('/mcp', async (req, res) => {
  const state = await listState();
  const profile = getActiveProfile(state);
  const server = buildMcpServer(state, profile, upstream);

  try {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);

    res.on('close', () => {
      void transport.close();
      void server.close();
    });
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: error instanceof Error ? error.message : 'Internal server error'
        },
        id: null
      });
    }
  }
});

app.get('/mcp', (_req, res) => {
  res.status(405).set('Allow', 'POST').send('Method Not Allowed');
});

app.delete('/mcp', (_req, res) => {
  res.status(405).set('Allow', 'POST').send('Method Not Allowed');
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

await syncCatalogOnStartup();

app.listen(PORT, () => {
  console.log(`FMP MCP adapter listening on port ${PORT}`);
});
