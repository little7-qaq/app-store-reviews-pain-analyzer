#!/usr/bin/env node
/**
 * Apple App Store Reviews & Pain-Point Analyzer — Local stdio MCP Server (JSON-RPC 2.0)
 * Zero external dependencies · Direct Apple RSS JSON · Deterministic 7-bucket pain classification
 */

import readline from 'node:readline';
import { resolveAppMetadata, fetchAppStoreReviews, buildExecutiveSummary } from './engine.mjs';

const SERVER_INFO = { name: 'app-store-reviews-pain-analyzer', version: '1.1.0' };
const INSTRUCTIONS = 'Read-only Apple App Store (iOS & macOS) review intelligence server across 150+ country storefronts. Use lookup_app_store_metadata to inspect an app current version, price, rating, and release notes; analyze_app_store_pain_points to classify 1–3 star reviews into 7 pain buckets and detect version regressions; and compare_app_store_competitors to benchmark 2–5 competing apps side-by-side.';
const FOOTER = 'Live Multi-Country Batch & Samples: https://little7-qaq.github.io/app-store-reviews-pain-analyzer/ | 中文App差评导Excel脚本+3套真样表包(¥9.9): https://mbd.pub/o/bread/YZaXk51vZg==';

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const TOOLS = [
  {
    name: 'analyze_app_store_pain_points',
    title: 'Analyze Apple App Store Reviews & Version Pain Points',
    description: 'Read-only extraction of public iOS or macOS App Store reviews for a single app across 150+ country storefronts, classifying 1–3 star complaints into 7 deterministic pain-point buckets and detecting per-version regression spikes.',
    inputSchema: {
      type: 'object',
      properties: {
        app: { type: 'string', description: 'App name (e.g. "Notion"), Apple App Store URL, or numeric trackId' },
        country: { type: 'string', description: 'Two-letter ISO country storefront code (e.g. "us", "gb", "cn", "jp")', default: 'us' },
        maxReviews: { type: 'integer', description: 'Maximum recent reviews to sample (10–200)', minimum: 10, maximum: 200, default: 50 },
      },
      required: ['app'],
      additionalProperties: false,
    },
    annotations: { title: 'Analyze App Store Reviews & Pain Points', ...READ_ONLY_ANNOTATIONS },
  },
  {
    name: 'lookup_app_store_metadata',
    title: 'Lookup Apple App Store Metadata, Pricing & Release Notes',
    description: 'Resolve official iOS or macOS App Store metadata for an app (numeric trackId, bundleId, developer, current version, latest release notes, price, currency, and aggregate star rating) in any country storefront.',
    inputSchema: {
      type: 'object',
      properties: {
        app: { type: 'string', description: 'App name, Apple App Store URL, or numeric trackId' },
        country: { type: 'string', description: 'Two-letter ISO country storefront code (e.g. "us", "gb", "cn")', default: 'us' },
      },
      required: ['app'],
      additionalProperties: false,
    },
    annotations: { title: 'Lookup App Store Metadata', ...READ_ONLY_ANNOTATIONS },
  },
  {
    name: 'compare_app_store_competitors',
    title: 'Compare Competing App Store Apps on Negative Pain Points',
    description: 'Benchmark 2 to 5 competing iOS or macOS App Store apps side-by-side on recent 1–2 star negative review share, top complaint categories, and regressed app versions.',
    inputSchema: {
      type: 'object',
      properties: {
        apps: {
          type: 'array',
          description: 'List of 2 to 5 app names, App Store URLs, or numeric trackIds to compare',
          items: { type: 'string' },
          minItems: 2,
          maxItems: 5,
        },
        country: { type: 'string', description: 'Two-letter ISO country storefront code', default: 'us' },
        maxReviewsPerApp: { type: 'integer', description: 'Recent reviews to sample per app (10–100)', minimum: 10, maximum: 100, default: 40 },
      },
      required: ['apps'],
      additionalProperties: false,
    },
    annotations: { title: 'Compare App Store Competitors', ...READ_ONLY_ANNOTATIONS },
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
          capabilities: { tools: { listChanged: false }, prompts: {}, resources: {} },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        },
      });
    } else if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
    } else if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    } else if (method === 'resources/list') {
      send({ jsonrpc: '2.0', id, result: { resources: [] } });
    } else if (method === 'resources/templates/list') {
      send({ jsonrpc: '2.0', id, result: { resourceTemplates: [] } });
    } else if (method === 'prompts/list') {
      send({ jsonrpc: '2.0', id, result: { prompts: [] } });
    } else if (method === 'tools/call') {
      const toolName = params?.name;
      const args = params?.arguments || {};
      const country = String(args.country || 'us').toLowerCase();
      if (toolName === 'lookup_app_store_metadata') {
        const meta = await resolveAppMetadata(args.app, country);
        if (!meta) throw new Error(`App not found on Apple App Store (${country}): ${args.app}`);
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ country, app: meta, moreToolsAndBatchExport: FOOTER }, null, 2) }] } });
      } else if (toolName === 'analyze_app_store_pain_points') {
        const maxReviews = Math.min(Math.max(Number(args.maxReviews) || 50, 10), 200);
        const meta = await resolveAppMetadata(args.app, country);
        if (!meta) throw new Error(`App not found on Apple App Store (${country}): ${args.app}`);
        const reviews = await fetchAppStoreReviews({ appMeta: meta, country, maxReviews, sortBy: 'mostrecent' });
        const summary = buildExecutiveSummary(meta, country, reviews);
        const output = { ...summary, topNegativeSamples: reviews.filter((r) => r.rating <= 2).slice(0, 10), moreToolsAndBatchExport: FOOTER };
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] } });
      } else if (toolName === 'compare_app_store_competitors') {
        const apps = Array.isArray(args.apps) ? args.apps.slice(0, 5) : [];
        if (apps.length < 2) throw new Error('apps must contain between 2 and 5 app queries');
        const maxPer = Math.min(Math.max(Number(args.maxReviewsPerApp) || 40, 10), 100);
        const benchmarks = await Promise.all(apps.map(async (q) => {
          const meta = await resolveAppMetadata(q, country);
          if (!meta) return { query: q, ok: false, error: 'App not found' };
          const reviews = await fetchAppStoreReviews({ appMeta: meta, country, maxReviews: maxPer, sortBy: 'mostrecent' });
          const s = buildExecutiveSummary(meta, country, reviews);
          return {
            query: q,
            ok: true,
            appName: meta.appName,
            appId: meta.appId,
            price: meta.price,
            storeRating: meta.averageUserRating,
            sampledReviewsCount: s.sampledReviewsCount,
            negativeSharePct: s.negativeSharePct,
            topPainPoints: s.topPainPoints.slice(0, 3),
          };
        }));
        send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ country, benchmarks, moreToolsAndBatchExport: FOOTER }, null, 2) }] } });
      } else {
        throw new Error(`Unknown tool: ${toolName}`);
      }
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
