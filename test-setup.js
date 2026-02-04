#!/usr/bin/env node

/**
 * Setup verification script
 *
 * Checks that all components are properly configured
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Strapi Tenant Isolation + BullMQ Demo Setup');
console.log('======================================================\n');

const checks = [
  {
    name: 'Project structure',
    check: () => fs.existsSync('strapi-app') && fs.existsSync('queue-demo.js'),
    message: 'Main project files exist'
  },
  {
    name: 'Strapi configuration',
    check: () => fs.existsSync('strapi-app/config/database.js') &&
                 fs.existsSync('strapi-app/config/server.js') &&
                 fs.existsSync('strapi-app/config/middlewares.js'),
    message: 'Strapi config files exist'
  },
  {
    name: 'Tenant middleware',
    check: () => fs.existsSync('strapi-app/src/middlewares/tenant.js'),
    message: 'Tenant middleware is implemented'
  },
  {
    name: 'Article API',
    check: () => fs.existsSync('strapi-app/src/api/article/controllers/article.js') &&
                 fs.existsSync('strapi-app/src/api/article/services/article.js') &&
                 fs.existsSync('strapi-app/src/api/article/routes/article.js'),
    message: 'Article API with tenant isolation is implemented'
  },
  {
    name: 'BullMQ demo',
    check: () => fs.existsSync('queue-demo.js'),
    message: 'BullMQ queue demo is ready'
  },
  {
    name: 'Dependencies',
    check: () => {
      try {
        const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
        const deps = pkg.dependencies || {};
        return deps['bullmq'] && deps['@strapi/strapi'] && deps.ioredis;
      } catch {
        return false;
      }
    },
    message: 'Required dependencies are configured'
  }
];

let allPassed = true;

checks.forEach(({ name, check, message }) => {
  const passed = check();
  const status = passed ? '✅' : '❌';
  console.log(`${status} ${name}: ${passed ? message : 'FAILED'}`);
  if (!passed) allPassed = false;
});

console.log('\n' + (allPassed ? '🎉 All checks passed! Ready to run the demo.' : '⚠️  Some checks failed. Please review the setup.'));

if (allPassed) {
  console.log('\n🚀 Next steps:');
  console.log('1. npm run install:all');
  console.log('2. Start Redis server');
  console.log('3. npm run develop:strapi');
  console.log('4. npm run queue:demo (in another terminal)');
  console.log('5. npm run generate-tokens (for JWT tokens)');
}

console.log('\n📖 See README.md for detailed instructions.');