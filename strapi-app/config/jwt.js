'use strict';

/**
 * JWT configuration
 */

module.exports = {
  jwt: {
    secret: process.env.JWT_SECRET || 'demo-jwt-secret-key-change-in-production',
  },
};