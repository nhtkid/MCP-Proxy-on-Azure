import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError } from '@modelcontextprotocol/sdk/types.js';

import { callFmpTool } from './fmp-client.js';
import type { StoreData, ToolProfile, UpstreamSettings } from './types.js';

const EMPTY_INPUT_SCHEMA = { type: 'object' as const, properties: {} };

export function buildMcpServer(store: StoreData, profile: ToolProfile | null, upstream: UpstreamSettings): Server {
  const server = new Server(
    {
      name: 'fmp-copilot-studio-adapter',
      version: '0.1.0'
    },
    {
      capabilities: {
        logging: {},
        tools: {}
      }
    }
  );

  const visibleToolNames = new Set(profile?.toolNames ?? []);
  const visibleTools = store.catalog.filter((tool) => visibleToolNames.has(tool.name));

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: visibleTools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: (tool.inputSchema ?? EMPTY_INPUT_SCHEMA) as { type: 'object'; properties: Record<string, unknown> },
      annotations: tool.annotations
    }))
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const found = visibleTools.find((t) => t.name === toolName);

    if (!found) {
      throw new McpError(ErrorCode.InvalidParams, `Tool ${toolName} not found`);
    }

    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const result = await callFmpTool(upstream, toolName, args);
    return result as { content: Array<{ type: string; text: string }> };
  });

  return server;
}
