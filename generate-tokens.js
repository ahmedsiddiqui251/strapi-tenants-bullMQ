#!/usr/bin/env node

/**
 * JWT Token Generator for Demo
 *
 * This script generates JWT tokens with tenant_id for testing
 * tenant isolation in the Strapi API.
 */

const jwt = require('jsonwebtoken');

// JWT secret (should match your Strapi config)
const JWT_SECRET = 'demo-jwt-secret-key-change-in-production';

/**
 * Generate a JWT token for a specific tenant
 * @param {string} tenantId - The tenant identifier
 * @param {Object} extraClaims - Additional claims to include
 * @returns {string} JWT token
 */
function generateTenantToken(tenantId, extraClaims = {}) {
  const payload = {
    tenant_id: tenantId,
    iat: Math.floor(Date.now() / 1000),
    ...extraClaims
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

/**
 * Generate sample tokens for demo
 */
function generateSampleTokens() {
  console.log('🔑 JWT Tokens for Tenant Isolation Demo');
  console.log('========================================\n');

  const tenants = ['tenant-a', 'tenant-b', 'tenant-c'];

  tenants.forEach(tenantId => {
    const token = generateTenantToken(tenantId, {
      username: `user@${tenantId}.com`,
      role: 'authenticated'
    });

    console.log(`Tenant: ${tenantId}`);
    console.log(`Token: ${token}`);
    console.log(`Use header: X-Tenant-Token: ${token}\n`);

    // Also show decoded payload for verification
    const decoded = jwt.decode(token);
    console.log(`Decoded payload:`, JSON.stringify(decoded, null, 2));
    console.log('----------------------------------------\n');
  });

  console.log('📝 Usage in API requests (use X-Tenant-Token so Strapi Public auth works):');
  console.log('POST http://localhost:1337/api/articles');
  console.log('X-Tenant-Token: [token-above]');
  console.log('Content-Type: application/json');
  console.log('');
  console.log('Body (tenant_id auto from token):');
  console.log(`{
  "data": {
    "title": "Test Article",
    "content": "Article content here"
  }
}`);
}

/**
 * Verify a token and extract tenant info
 * @param {string} token - JWT token to verify
 */
function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('✅ Token is valid');
    console.log('Tenant ID:', decoded.tenant_id);
    console.log('Expires:', new Date(decoded.exp * 1000).toLocaleString());
    return decoded;
  } catch (error) {
    console.log('❌ Token verification failed:', error.message);
    return null;
  }
}

// Command line interface
const command = process.argv[2];

if (command === 'verify' && process.argv[3]) {
  console.log('Verifying token...');
  verifyToken(process.argv[3]);
} else {
  generateSampleTokens();
}