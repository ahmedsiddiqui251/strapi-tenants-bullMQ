# Client Requirements vs This Repo (Tenant Part)

This document maps the client’s Strapi/tenant requirements to this codebase.

---

## 1. “Tenant/venue context pulled from JWT only (policy/middleware)”

| Requirement | Fulfilled | Where |
|-------------|-----------|--------|
| Tenant/venue from **JWT only** | ✅ | `strapi-app/src/middlewares/tenant.js` – reads token from `X-Tenant-Token` or `Authorization: Bearer`, decodes JWT, uses **only** `tenant_id` from payload (no Strapi user auth). |
| Implemented as policy/middleware | ✅ | Same file: global middleware; applied only to `/api/articles` (other paths skip). Registered in `config/middlewares.js` as `global::tenant`. |
| Context stored for services | ✅ | `ctx.state.tenantId = decoded.tenant_id` (line 45 in tenant.js). |

**Note:** “Venue” = tenant in this demo (single `tenant_id`). Same pattern works for venue IDs in JWT.

---

## 2. “Service-layer scoping on reads/writes”

| Requirement | Fulfilled | Where |
|-------------|-----------|--------|
| **Reads** scoped by tenant | ✅ | `strapi-app/src/api/article/services/article.js`: `findArticles(ctx)` returns only articles where `tenant_id === ctx.state.tenantId`. `findOne(ctx, id)` returns article only if it belongs to that tenant. |
| **Writes** scoped by tenant | ✅ | Same file: `createArticle(ctx, data)` sets `tenant_id` from `ctx.state.tenantId` only (body ignored). `update` / `delete` use `findOne(ctx, id)` first, so only same-tenant articles can be updated/deleted. |
| Service layer (not just routes) | ✅ | All logic in **services** (`article.js`); controllers only call services and send response. |

---

## 3. “Including relation validation on create/update”

| Requirement | Fulfilled | Where |
|-------------|-----------|--------|
| Relation validation **pattern** on create/update | ✅ | `strapi-app/src/api/article/services/article.js`: helper `validateRelationBelongsToTenant(strapi, tenantId, contentTypeUid, relationId)` ensures a related entity belongs to the same tenant. Used (or ready to use) on create/update when a relation is present. |
| Example usage on create/update | ✅ | In `createArticle` / `update`: comment and optional call show **where** to validate relations (e.g. when Article has a relation to Venue/Category). With a content type that has `tenant_id`, you call the helper before saving. |

**Note:** Article in this demo has no relation to another content type; the **code pattern** for relation validation is implemented and documented. Adding e.g. “Article belongs to Venue” would use this same helper on create/update.

---

## 4. “Roles/permissions setup in Strapi admin”

| Requirement | Fulfilled | Where |
|-------------|-----------|--------|
| Roles/permissions configurable in admin | ✅ | Admin → **Settings** → **Users & Permissions** → **Roles** (e.g. Public) → **Article** → find, findOne, create, update, delete. |
| Bootstrap (optional) | ✅ | `strapi-app/src/index.js` bootstrap grants Public role permissions for Article so the demo works without manual permission setup. |

---

## 5. “Queues proof (code sample)”

| Requirement | Fulfilled | Where |
|-------------|-----------|--------|
| Queues proof / code sample | ✅ | Root: `queue-demo.js` (BullMQ worker, deterministic job IDs, idempotency, retries + backoff, failure logging / dead-letter handling). Not part of “tenant” but required by client. |

---

## Summary: tenant part

- **Tenant/venue from JWT only (middleware)** → ✅ `tenant.js` + `middlewares.js`
- **Service-layer scoping (reads/writes)** → ✅ `article.js` service (find*, create, update, delete)
- **Relation validation on create/update** → ✅ Same service: helper + usage pattern in create/update
- **Roles/permissions in Strapi admin** → ✅ Admin UI + optional bootstrap

**Authorship proof** (metadata.io / spikemedia.ca): client asked for commit hashes, PR links, or redacted ticket screenshots — that is outside this repo; add separately when you send the repo/zip.
