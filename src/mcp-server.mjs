#!/usr/bin/env node
/**
 * Apple App Store Reviews & Pain-Point Analyzer — Local stdio MCP Server (JSON-RPC 2.0)
 * Zero external dependencies · Direct Apple RSS JSON · Deterministic 7-bucket pain classification
 */

import readline from 'node:readline';
import { resolveAppMetadata, fetchAppStoreReviews, buildExecutiveSummary } from './engine.mjs';

const SERVER_INFO = { name: 'app-store-reviews-pain-analyzer', version: '1.1.0' };
const FOOTER = 'Live Multi-Country Batch & Samples: https://little7-qaq.github.io/app-store-reviews-pain-analyzer/ | Custom Competitor Excel & Toolkits: https://mbd.pub/o/author-bW6Smm5qaA==';

const TOOLS = [
  {
    name: 'analyze_app_store_pain_points',
    description: 'Fetch iOS App Store reviews for any app (by plain App Name, App Store URL, or numeric ID) across 150+ countries, classify 1-3 star complaints into 7 pain-point buckets, and detect per-version regression spikes.',
    inputSchema: {
      type: 'object',
      properties: {
        app: { type: 'string', description: 'App name (e.g. "Notion"), App Store URL, or numeric ID' },
        country: { type: 'string', description: 'Two-letter storefront code (e.g. "us", "gb", "cn", "jp")', default: 'us' },
        maxReviews: { type: 'number', description: 'Number of reviews to sample (10–200)', default: 50 },
      },
      required: ['app'],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (id === undefined) return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
    } else if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
    } else if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    } else if (method === 'tools/call') {
      if (params?.name !== 'analyze_app_store_pain_points') {
        throw new Error(`Unknown tool: ${params?.name}`);
      }
      const appQuery = params?.arguments?.app;
      const country = String(params?.arguments?.country || 'us').toLowerCase();
      const maxReviews = Math.min(Math.max(Number(params?.arguments?.maxReviews) || 50, 10), 200);

      const meta = await resolveAppMetadata(appQuery, country);
      if (!meta) throw new Error(`App not found on Apple App Store (${country}): ${appQuery}`);
      const reviews = await fetchAppStoreReviews({ appMeta: meta, country, maxReviews, sortBy: 'mostrecent' });
      const summary = buildExecutiveSummary(meta, country, reviews);
      const output = {
        ...summary,
        topNegativeSamples: reviews.filter((r) => r.rating <= 2).slice(0, 10),
        moreToolsAndBatchExport: FOOTER,
      };
      send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] },
      });
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    send({
      jsonrpc: '2.0',
      id,
      result: { isError: true, content: [{ type: 'text', text: `Error: ${err?.message || String(err)}` }] },
    });
  }
});
