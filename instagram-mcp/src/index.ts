#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { GraphClient } from "./graph-client.js";
import { InstagramService } from "./instagram.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const service = new InstagramService(new GraphClient(config), { userId: config.userId });
  await createServer(service).connect(new StdioServerTransport());
}

main().catch((err: unknown) => {
  // stderr uniquement : stdout est réservé au protocole MCP.
  process.stderr.write(`[instagram-mcp] ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
