# Apple App Store Reviews Scraper & Pain-Point Analyzer (MCP)

[![Glama MCP](https://glama.ai/mcp/servers/little7-qaq/app-store-reviews-pain-analyzer/badges/score.svg)](https://glama.ai/mcp/servers/little7-qaq/app-store-reviews-pain-analyzer)
[![Live Showcase](https://img.shields.io/badge/Live_Samples-GitHub_Pages-6366f1)](https://little7-qaq.github.io/app-store-reviews-pain-analyzer/)

> **Live Sample Reports & Showcase**: https://little7-qaq.github.io/app-store-reviews-pain-analyzer/ · **Glama MCP Listing**: https://glama.ai/mcp/servers/little7-qaq/app-store-reviews-pain-analyzer · **Run Free on Apify Store / MCP**: https://apify.com/geofix-labs/app-store-reviews-pain-analyzer · **中文差评导Excel脚本+3套真样表实战包 (¥9.9 自动秒发)**: https://mbd.pub/o/bread/YZaXk51vZg==

Extract **Apple iOS App Store reviews, ratings, app metadata, product pain points, and version regression spikes** across **150+ country storefronts**—at lightning speed with **zero proxies, zero CAPTCHAs, and zero LLM token overhead**.

Built for **Product Managers, ASO & Growth Teams, Competitor Researchers, n8n/Make Workflows, and AI Agents via Apify MCP**.

---

## Why Use This Actor Instead of Generic App Store Scrapers?

| Feature | Generic Review Scrapers | This Actor (`app-store-reviews-pain-analyzer`) |
| :--- | :---: | :---: |
| **Input Flexibility** | Numeric IDs only | Plain **App Name** (`"Notion"`), **App Store URL**, or **Numeric ID** |
| **Multi-Country Storefronts** | Often 1 storefront | Batch across `us`, `gb`, `de`, `jp`, `ca`, `au`, `fr`, `cn`, etc. |
| **Star Rating Filtering** | Pay for 5★ fluff | Filter directly to **`1★–2★` complaints** (`minRating` / `maxRating`) |
| **Automatic Pain-Point Tagging** | None (manual LLM step) | Built-in **7-bucket deterministic classifier** (`crash_bug`, `pricing_billing`, `ads_paywall`, `login_sync_account`, `ux_performance`, `customer_support`, `feature_request`) |
| **Version Regression Watch** | None | Groups negative review spikes by exact **`appVersion`** |
| **Speed & Reliability** | Slow headless browser | Direct Apple public JSON endpoints (~2s per 100 reviews, **99.9% uptime**) |
| **AI Agent / MCP Ready** | Raw unstructured dump | Clean schema + executive **`SUMMARY`** JSON in Key-Value Store |

---

## Example Input

```json
{
  "apps": [
    "Notion",
    "https://apps.apple.com/us/app/duolingo-language-lessons/id570060128"
  ],
  "countries": ["us", "gb"],
  "maxReviewsPerAppCountry": 100,
  "sortBy": "mostrecent",
  "minRating": 1,
  "maxRating": 3,
  "includePainAnalysis": true
}
```

## Example Dataset Output (Per Review)

```json
{
  "appId": "1232780281",
  "appName": "Notion: Notes, Tasks, AI",
  "developer": "Notion Labs, Incorporated",
  "country": "us",
  "reviewId": "1234567890",
  "rating": 1,
  "sentiment": "negative",
  "painCategories": ["pricing_billing", "customer_support"],
  "version": "1.7.356",
  "title": "Worst customer service...",
  "text": "I purchased a $119.99 annual subscription...",
  "author": "Nevans0525",
  "updatedAt": "2026-12-01T10:15:00-07:00",
  "voteCount": 0,
  "reviewUrl": "https://itunes.apple.com/us/review?id=1232780281&type=Purple%20Software"
}
```

## Executive Summary Output (`SUMMARY` in Key-Value Store)

Every run with `includePainAnalysis: true` also generates a structured `SUMMARY` JSON record containing:
- Official App Store metadata (`averageUserRating`, `userRatingCount`, `currentVersion`, `category`, `price`)
- Star distribution (`1★` through `5★`) and negative share percentage
- Ranked `topPainPoints` with counts, % share, and verbatim user quotes
- `versionRegressionWatch` showing which exact iOS release triggered a surge in 1–2★ reviews

---

## Use Directly with AI Agents (Local `stdio` MCP or Apify Cloud MCP)

Run locally via zero-dependency `stdio` MCP (`claude_desktop_config.json` / Cursor / Smithery / Glama):

```json
{
  "mcpServers": {
    "appstore-pain-analyzer": {
      "command": "node",
      "args": ["/path/to/app-store-reviews-pain-analyzer/src/mcp-server.mjs"]
    }
  }
}
```

### Inspect on Glama

Explore our server listing on **[Glama (`glama.ai/mcp/servers/little7-qaq/app-store-reviews-pain-analyzer`)](https://glama.ai/mcp/servers/little7-qaq/app-store-reviews-pain-analyzer)** before installing to:
- Browse the server's exposed MCP tools (`analyze_appstore_reviews`) and check its quality & security score.
- Test the server online in your browser using **[MCP Inspector](https://glama.ai/mcp/inspector)**.

Or connect via **Apify's hosted MCP server** (`https://apify.com/geofix-labs/app-store-reviews-pain-analyzer`) in **Claude Desktop, Cursor, ChatGPT, LangChain, CrewAI, or n8n** to run instant prompts like:
- *"Pull the latest 100 1-2 star US & UK App Store reviews for Duolingo and summarize the top 3 subscription complaints."*
- *"Check if the latest version of Notion introduced a crash or sync regression on iOS."*


---

## More Tools by GeoFix Labs (Apify Store & MCP)

- **Apple App Store Reviews & Pain-Point Analyzer (MCP)**: https://apify.com/geofix-labs/app-store-reviews-pain-analyzer
- **Shopify Store Intelligence, Catalog & Pricing Scraper (MCP)**: https://apify.com/geofix-labs/shopify-store-intelligence-scraper
- **E-Commerce GEO (/llms.txt, Schema) & EU EAA Auto-Fix (MCP)**: https://apify.com/geofix-labs/ecommerce-geo-eaa-autofix-mcp
- **Claude Code & WorkBuddy 2026 中文实战避坑指南 (CLAUDE.md / MCP / Skill 开源模板)**: https://little7-qaq.github.io/claude-code-workbuddy-2026-guide/ ([GitHub](https://github.com/little7-qaq/claude-code-workbuddy-2026-guide))
