#!/usr/bin/env node

/**
 * Client summary script — run this to print a one-pager you can share with the client.
 * Usage: node show-client-summary.js
 */

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname);

function exists(...parts) {
  return fs.existsSync(path.join(ROOT, ...parts));
}

console.log(`
================================================================================
  STRAPI TENANT ISOLATION + BULLMQ — CLIENT SUMMARY
================================================================================

This repo demonstrates:

  (1) Tenant/venue context from JWT only (middleware)
  (2) Service-layer scoping on reads/writes + relation validation pattern
  (3) Roles/permissions in Strapi admin
  (4) BullMQ worker with deterministic job IDs, retries + backoff, failure visibility

--------------------------------------------------------------------------------
WHERE IT'S IMPLEMENTED
--------------------------------------------------------------------------------

  Strapi (strapi-app/)
    • Tenant from JWT only     → src/middlewares/tenant.js
    • Service scoping          → src/api/article/services/article.js
    • Relation validation      → same file (validateRelationBelongsToTenant)
    • Middleware config         → config/middlewares.js
    • Roles/permissions        → Admin UI + bootstrap in src/index.js

  Queue (root)
    • Worker + job IDs         → queue-demo.js
    • Retries + backoff        → queue-demo.js (attempts: 3, exponential)
    • Failure / dead-letter     → queue-demo.js (failed listener + exhausted log)

--------------------------------------------------------------------------------
HOW TO RUN (quick)
--------------------------------------------------------------------------------

  1. npm run install:all
  2. Redis:  docker run -d -p 6379:6379 redis:alpine
  3. Strapi: npm run develop:strapi
  4. Tokens: npm run generate-tokens   (use X-Tenant-Token header)
  5. Queue:  npm run queue:demo

  API:  GET/POST http://localhost:1337/api/articles
        Header: X-Tenant-Token: <token>

--------------------------------------------------------------------------------
FILES TO SHOW CLIENT
--------------------------------------------------------------------------------

  • CLIENT_DEMO_SCRIPT.md  — Step-by-step script for Loom/live demo
  • CLIENT_REQUIREMENTS.md  — Mapping of your requirements to this repo
  • README.md              — Full setup and usage

--------------------------------------------------------------------------------
VERIFICATION (this run)
--------------------------------------------------------------------------------
`);

const checks = [
  ['tenant.js (JWT → tenantId)', exists('strapi-app', 'src', 'middlewares', 'tenant.js')],
  ['article service (scoping)', exists('strapi-app', 'src', 'api', 'article', 'services', 'article.js')],
  ['middlewares.js (config)', exists('strapi-app', 'config', 'middlewares.js')],
  ['queue-demo.js', exists('queue-demo.js')],
  ['generate-tokens.js', exists('generate-tokens.js')],
  ['CLIENT_DEMO_SCRIPT.md', exists('CLIENT_DEMO_SCRIPT.md')],
  ['CLIENT_REQUIREMENTS.md', exists('CLIENT_REQUIREMENTS.md')],
];

checks.forEach(([label, ok]) => {
  console.log(`  ${ok ? '✅' : '❌'} ${label}`);
});

console.log(`
================================================================================
`);
