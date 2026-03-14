# FMP MCP Curator for Copilot Studio

This project provides a Microsoft-friendly adapter in front of the Financial Modeling Prep MCP server.

It does three things:

1. Exposes a curated MCP endpoint for Copilot Studio instead of the upstream default first 70 tools.
2. Hosts a dark-theme admin UI for selecting up to 70 tools.
3. Supports curated bundle packs, custom profiles, and publishing a stable active profile.

## Stack

- Node.js + TypeScript
- MCP TypeScript SDK
- Express-compatible App Service hosting model
- Static admin UI served from the same app

## Local run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment

Set `FMP_API_KEY` to sync the live FMP MCP catalog and proxy tool calls upstream.

PowerShell example:

```powershell
$env:FMP_API_KEY = "your-key"
npm run dev
```

Without `FMP_API_KEY`, the app runs against the local seeded catalog so the curator UI can still be developed.

When `FMP_API_KEY` is set, the app automatically refreshes the admin catalog from the live FMP MCP server at startup, so the web UI lists the full 200+ tool catalog without needing a manual sync.

## Endpoints

- `GET /` Admin UI
- `GET /health` Service status
- `GET /api/admin-state` Catalog, bundles, profiles, and active profile
- `POST /api/catalog/sync` Pull live tool definitions from FMP MCP
- `POST /api/profiles` Save or update a profile
- `POST /api/profiles/:id/publish` Publish a profile as the active MCP surface
- `POST /mcp` Curated MCP endpoint for Copilot Studio

## Current status

This first implementation includes:

- Curated bundle packs
- Fully custom profiles
- 70-tool cap enforcement
- MCP tool publication from the selected profile
- Upstream passthrough for tool calls when `FMP_API_KEY` is configured

The next implementation pass should add:

- Better live FMP category normalization
- Admin authentication
- Azure deployment assets
- Profile-specific endpoint publishing strategy