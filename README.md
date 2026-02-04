# Strapi v5 Tenant Isolation + BullMQ Demo

A small, runnable demo showing **multi-tenant API behaviour** in Strapi v5 and **background job processing** with BullMQ.

**What’s in the repo:** a Strapi v5 app (`strapi-app/`) with an Article API that is fully tenant-scoped, and a standalone BullMQ worker (`queue-demo.js`) that processes email-style jobs with retries and failure handling.

**Tenant part:** Tenant identity comes **only from JWT** (e.g. via the `X-Tenant-Token` header). A middleware reads the token and sets the tenant id in request context; the Article service uses it to filter all reads and to set tenant on create, so each tenant only sees and creates its own data. Roles and permissions are configured in Strapi Admin; the demo also includes a helper pattern for validating relations (e.g. related Venue) on create/update.

**Queue part:** Jobs are added to a Redis-backed queue and processed by a worker. Each job has a **deterministic ID** (e.g. from tenant + recipient + timestamp) for idempotency. Failed jobs are retried up to 3 times with **exponential backoff**; every failure is logged, and when retries are exhausted the job data is logged again for dead-letter-style visibility.

**How to run:** Install dependencies, start Redis, run Strapi, generate tokens, and call the Article API with the token in the header; run the queue script in a separate terminal to see jobs and retries. Details are in the sections below.

## Requirements Checklist

| Requirement | Status |
|-------------|--------|
| **Strapi v5** | |
| Article content type (title, content, tenant_id) | ✅ `schema.json` |
| Middleware `tenant.js` (JWT → ctx.state.tenantId) | ✅ `src/middlewares/tenant.js` |
| Service `findArticles(ctx)` / `createArticle(ctx, data)` + tenant validation | ✅ `src/api/article/services/article.js` |
| Tenant middleware in config | ✅ `config/middlewares.js` + per-route in `routes/article.js` |
| Roles & permissions (admin UI) | ✅ Configure in Admin → Settings → Users & Permissions |
| **BullMQ** | |
| Worker in queue-demo.js | ✅ Root `queue-demo.js` |
| Job type "sendEmail" | ✅ |
| Idempotent job ID | ✅ `jobId: email-${tenantId}-${to}-${timestamp}` |
| Retry: 3 attempts, exponential backoff | ✅ `attempts: 3`, `backoff: { type: 'exponential', delay: 2000 }` |
| Failure logging / dead-letter handling | ✅ Worker `failed` listener + exhausted retries log |

## 🎯 Project Overview

### Strapi v5 Features
- **Content Type**: Article with `title`, `content`, and `tenant_id` fields
- **Tenant Middleware**: Extracts `tenant_id` from JWT and enforces isolation
- **Article Service**: Custom service methods that scope all operations to the authenticated tenant
- **Role-Based Access**: Demonstrates permission enforcement

### BullMQ Features
- **Email Queue**: Processes `sendEmail` jobs with tenant context
- **Retry Strategy**: 3 attempts with exponential backoff
- **Idempotent Jobs**: Unique job IDs prevent duplicate processing
- **Failure Logging**: Comprehensive error handling and dead-letter queue simulation

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Redis (for BullMQ)
- npm or yarn

### Installation

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Start Redis** (if not already running):
   ```bash
   # Using Docker
   docker run -d -p 6379:6379 redis:alpine

   # Or install locally
   brew install redis && redis-server
   ```

### Running the Demo

#### 1. Start Strapi Admin Panel
```bash
npm run develop:strapi
```
- Visit `http://localhost:1337/admin`
- Create an admin user
- Configure roles and permissions for Articles

#### 2. Create Test Users with Tenant Context

In the Strapi admin panel:
1. Go to **Content-Manager > Users**
2. Create users with JWT tokens containing `tenant_id`

For testing, you'll need to manually create JWT tokens with tenant information. In a real app, this would be handled by your authentication service.

#### 3. Allow Article API for tenant token (fix 401)

- **Option A:** Restart Strapi once. Bootstrap grants the **Public** role permission to use the Article API (auth is then only our tenant middleware).
- **Option B (manual):** Admin → **Settings** → **Users & Permissions** → **Roles** → **Public** → under **Article** enable **find**, **findOne**, **create**, **update**, **delete** → Save.

Without this, Strapi returns 401 "Missing or invalid credentials" because it expects a Strapi user JWT; we use a custom tenant JWT instead.

#### 4. Test Tenant Isolation

Use a REST client (Postman, Insomnia) to test the API:

**Create articles for different tenants (use `X-Tenant-Token` header; `tenant_id` is set from the token):**
```bash
# Tenant A article
POST http://localhost:1337/api/articles
X-Tenant-Token: <paste-tenant-a-token-from-npm-run-generate-tokens>
Content-Type: application/json

{
  "data": {
    "title": "Tenant A Article",
    "content": "This belongs to tenant A"
  }
}

# Tenant B article
POST http://localhost:1337/api/articles
X-Tenant-Token: <paste-tenant-b-token-from-npm-run-generate-tokens>
Content-Type: application/json

{
  "data": {
    "title": "Tenant B Article",
    "content": "This belongs to tenant B"
  }
}
```

**List articles (same header):**
```bash
GET http://localhost:1337/api/articles
X-Tenant-Token: <paste-tenant-a-or-tenant-b-token>
```

**Verify isolation:**
- When authenticated as tenant-a, only tenant-a articles should be visible
- When authenticated as tenant-b, only tenant-b articles should be visible

#### 4. Run BullMQ Queue Demo

In a separate terminal:
```bash
npm run queue:demo
```

This will:
- Add sample email jobs to the queue
- Process them with simulated failures (30% failure rate)
- Demonstrate retry logic with exponential backoff
- Show failure logging and dead-letter handling

## 📁 Project Structure

```
strapi-tenant-bullmq-demo/
├── strapi-app/                    # Strapi v5 application
│   ├── src/
│   │   ├── api/article/           # Article API with tenant isolation
│   │   │   ├── content-types/
│   │   │   │   └── article/
│   │   │   │       └── schema.json
│   │   │   ├── controllers/
│   │   │   │   └── article.js
│   │   │   ├── routes/
│   │   │   │   └── article.js
│   │   │   └── services/
│   │   │       └── article.js
│   │   └── middlewares/
│   │       └── tenant.js          # Tenant extraction middleware
│   └── config/
│       └── middlewares.js         # Middleware configuration
├── queue-demo.js                  # BullMQ worker and queue demo
├── package.json                   # Dependencies and scripts
└── README.md                      # This file
```

## 🔧 Key Components Explained

### 1. Tenant Middleware (`src/middlewares/tenant.js`)
```javascript
// Extracts tenant_id from JWT and stores in ctx.state.tenantId
// Rejects requests without valid tenant information
```

### 2. Article Service (`src/api/article/services/article.js`)
```javascript
// findArticles(ctx) - Returns only articles for ctx.state.tenantId
// createArticle(ctx, data) - Validates tenant_id matches authenticated tenant
```

### 3. Queue Worker (`queue-demo.js`)
```javascript
// Processes sendEmail jobs with:
// - Idempotent job IDs
// - 3 retry attempts with exponential backoff
// - Comprehensive failure logging
```

