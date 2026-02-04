'use strict';

/**
 * Global `tenant` middleware - extracts tenantId from JWT and stores in ctx.state.tenantId
 *
 * Tenant check sirf un API routes par lagta hai jahan tenant isolation zaroori hai.
 * Baaki sab (admin, login, users, upload, etc.) skip – isse login persist rahega.
 */

// Sirf in paths par tenant_id required; baaki sab skip (admin/login/users/upload sab chalega)
const TENANT_REQUIRED_PATHS = [
  '/api/articles',
];

function shouldRequireTenant(path) {
  return TENANT_REQUIRED_PATHS.some((p) => path.startsWith(p));
}

module.exports = (config, { strapi }) => {
  return async (ctx, next) => {
    const path = ctx.request.path || '';

    // Skip tenant validation for admin, auth, upload, health
    if (!shouldRequireTenant(path)) {
      return await next();
    }

    try {
      // Prefer X-Tenant-Token so Strapi doesn't treat request as Bearer auth (avoid 401 from users-permissions)
      const customHeader = ctx.request.headers['x-tenant-token'];
      const authHeader = ctx.request.headers.authorization;
      let token = customHeader || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null);

      if (!token) {
        ctx.throw(401, 'No tenant token provided. Use header: X-Tenant-Token: <token> or Authorization: Bearer <token>');
        return;
      }
      const jwt = require('jsonwebtoken');
      const decoded = jwt.decode(token);

      if (!decoded || !decoded.tenant_id) {
        ctx.throw(401, 'Invalid token or missing tenant_id');
        return;
      }

      ctx.state.tenantId = decoded.tenant_id;
      strapi.log.info(`Request from tenant: ${ctx.state.tenantId}`);

      await next();
    } catch (error) {
      strapi.log.error('Tenant middleware error:', error.message);
      ctx.throw(401, 'Tenant authentication failed');
    }
  };
};