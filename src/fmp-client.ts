import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

import type { CatalogTool, UpstreamSettings } from './types.js';

function categorizeTool(tool: Tool): string {
  const label = `${tool.name} ${tool.description ?? ''}`.toLowerCase();

  if (label.includes('technical') || label.includes('sma') || label.includes('ema') || label.includes('rsi') || label.includes('macd')) {
    return 'Technical Analysis';
  }

  if (label.includes('news') || label.includes('filing') || label.includes('press')) {
    return 'News & Filings';
  }

  if (label.includes('income') || label.includes('balance') || label.includes('cash flow') || label.includes('ratio') || label.includes('metric')) {
    return 'Fundamentals';
  }

  if (label.includes('calendar') || label.includes('earnings') || label.includes('dividend')) {
    return 'Calendar';
  }

  if (label.includes('economic') || label.includes('treasury')) {
    return 'Economics';
  }

  if (label.includes('search')) {
    return 'Discovery';
  }

  return 'Market Data';
}

function buildTags(tool: Tool): string[] {
  return Array.from(
    new Set(
      `${tool.name} ${tool.description ?? ''}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((value) => value.length > 2)
    )
  ).slice(0, 10);
}

export async function fetchFmpCatalog(settings: UpstreamSettings): Promise<CatalogTool[]> {
  if (!settings.apiKey) {
    throw new Error('FMP_API_KEY is not configured.');
  }

  const serverUrl = new URL(`https://financialmodelingprep.com/mcp?apikey=${settings.apiKey}`);
  const client = new Client({ name: 'fmp-mcp-curator-sync', version: '0.1.0' });
  const transport = new StreamableHTTPClientTransport(serverUrl);

  try {
    await client.connect(transport);
    const result = await client.listTools();
    const syncedAt = new Date().toISOString();

    return result.tools.map((tool) => ({
      ...tool,
      category: categorizeTool(tool),
      tags: buildTags(tool),
      source: 'fmp',
      lastSyncedAt: syncedAt
    }));
  } finally {
    await transport.close().catch(() => undefined);
  }
}

export async function callFmpTool(settings: UpstreamSettings, toolName: string, args: Record<string, unknown>): Promise<unknown> {
  if (!settings.apiKey) {
    return {
      content: [
        {
          type: 'text',
          text: `Tool ${toolName} is selected, but FMP passthrough is not configured yet. Set FMP_API_KEY to forward tool calls upstream.`
        }
      ]
    };
  }

  const serverUrl = new URL(`https://financialmodelingprep.com/mcp?apikey=${settings.apiKey}`);
  const client = new Client({ name: 'fmp-mcp-curator-proxy', version: '0.1.0' });
  const transport = new StreamableHTTPClientTransport(serverUrl);

  try {
    await client.connect(transport);
    return await client.callTool({ name: toolName, arguments: args });
  } finally {
    await transport.close().catch(() => undefined);
  }
}
