'use strict';

module.exports = {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }) {
    // Register custom middlewares
    strapi.middleware('global::tenant', require('./middlewares/tenant'));
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }) {
    strapi.log.info('Strapi tenant isolation demo is starting...');

    // Allow Public role to call Article API (auth = our tenant middleware only)
    try {
      const publicRole = await strapi.db.query('plugin::users-permissions.role').findOne({
        where: { type: 'public' },
      });
      if (publicRole) {
        const actions = ['find', 'findOne', 'create', 'update', 'delete'];
        for (const action of actions) {
          const existing = await strapi.db.query('plugin::users-permissions.permission').findOne({
            where: {
              action: `api::article.article.${action}`,
              role: publicRole.id,
            },
          });
          if (!existing) {
            await strapi.db.query('plugin::users-permissions.permission').create({
              data: {
                action: `api::article.article.${action}`,
                role: publicRole.id,
              },
            });
            strapi.log.info(`Granted Public role permission: api::article.article.${action}`);
          }
        }
      }
    } catch (e) {
      strapi.log.warn('Bootstrap: could not set Article permissions (set manually in Admin → Settings → Roles → Public → Article):', e.message);
    }
  },
};