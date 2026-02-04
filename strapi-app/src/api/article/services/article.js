'use strict';

/**
 * Article service with tenant isolation
 *
 * - Service-layer scoping on reads/writes (client requirement).
 * - Relation validation on create/update: use validateRelationBelongsToTenant
 *   when Article (or any entity) has a relation to another tenant-scoped type (e.g. Venue).
 */

/**
 * Relation validation: ensure a related entity belongs to the current tenant.
 * Call this on create/update when the payload includes a relation (e.g. venue_id, category_id).
 * @param {Object} strapi - Strapi instance
 * @param {string} tenantId - ctx.state.tenantId
 * @param {string} contentTypeUid - e.g. 'api::venue.venue'
 * @param {string|number} relationId - ID of the related document (optional; skip if no relation)
 * @throws {Error} if relationId is set and the related entity does not belong to tenantId
 */
async function validateRelationBelongsToTenant(strapi, tenantId, contentTypeUid, relationId) {
  if (relationId == null || relationId === '') return;
  const entity = await strapi.entityService.findOne(contentTypeUid, relationId);
  if (!entity) throw new Error(`Related entity not found: ${contentTypeUid} ${relationId}`);
  if (entity.tenant_id !== tenantId) {
    throw new Error(`Relation validation failed: ${contentTypeUid} does not belong to your tenant`);
  }
}

module.exports = ({ strapi }) => ({
  /**
   * Find articles for the current tenant only
   * @param {Object} ctx - Strapi context object containing tenantId in ctx.state.tenantId
   * @returns {Promise<Array>} Array of articles belonging to the tenant
   */
  async findArticles(ctx) {
    const tenantId = ctx.state?.tenantId;

    if (!tenantId) {
      throw new Error('Tenant ID not found in context. Ensure tenant middleware is active.');
    }

    // Fetch and filter in-memory so tenant isolation is guaranteed (Strapi v5 filter quirk)
    const all = await strapi.documents('api::article.article').findMany({
      sort: { createdAt: 'desc' },
    });
    const list = Array.isArray(all) ? all : [];
    const articles = list.filter((a) => a && a.tenant_id === tenantId);

    strapi.log.info(`Found ${articles.length} articles for tenant: ${tenantId} (total in DB: ${list.length})`);

    return articles;
  },

  /**
   * Create a new article for the current tenant
   * tenant_id JWT/token se auto aata hai (ctx.state.tenantId), body mein bhejne ki zaroorat nahi
   * @param {Object} ctx - Strapi context (ctx.state.tenantId set by tenant middleware)
   * @param {Object} data - Article data (title, content only)
   * @returns {Promise<Object>} Created article
   */
  async createArticle(ctx, data) {
    const tenantId = ctx.state.tenantId;

    if (!tenantId) {
      throw new Error('Tenant ID not found in context. Ensure tenant middleware is active.');
    }

    // Relation validation on create (client requirement): when Article has relation to e.g. Venue,
    // ensure the related entity belongs to the same tenant before saving.
    // Example: await validateRelationBelongsToTenant(strapi, tenantId, 'api::venue.venue', data.venue_id);
    // (This repo has no relation on Article; the helper is in this file for use when you add one.)

    // tenant_id hamesha token se; body se accept nahi karte (security)
    const article = await strapi.entityService.create('api::article.article', {
      data: {
        title: data.title,
        content: data.content,
        tenant_id: tenantId,
        publishedAt: new Date() // Auto-publish for demo
      }
    });

    strapi.log.info(`Created article "${article.title}" for tenant: ${tenantId}`);

    return article;
  },

  /**
   * Find a single article by ID (tenant-scoped)
   * @param {Object} ctx - Strapi context object
   * @param {string|number} id - Article ID
   * @returns {Promise<Object|null>} Article if found and belongs to tenant, null otherwise
   */
  async findOne(ctx, id) {
    const tenantId = ctx.state.tenantId;

    if (!tenantId) {
      throw new Error('Tenant ID not found in context.');
    }

    const article = await strapi.entityService.findOne('api::article.article', id, {
      populate: ['*']
    });

    // Ensure the article belongs to the current tenant
    if (article && article.tenant_id !== tenantId) {
      return null; // Return null instead of throwing to avoid information leakage
    }

    return article;
  },

  /**
   * Update an article (tenant-scoped)
   * @param {Object} ctx - Strapi context object
   * @param {string|number} id - Article ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated article
   */
  async update(ctx, id, data) {
    const tenantId = ctx.state.tenantId;

    // First check if the article exists and belongs to the tenant
    const existingArticle = await this.findOne(ctx, id);
    if (!existingArticle) {
      throw new Error('Article not found or access denied');
    }

    // Relation validation on update (client requirement): if payload includes a relation (e.g. venue_id),
    // validate it belongs to the same tenant. Example:
    // if (data.venue_id) await validateRelationBelongsToTenant(strapi, tenantId, 'api::venue.venue', data.venue_id);

    // Update the article
    const updatedArticle = await strapi.entityService.update('api::article.article', id, {
      data: {
        title: data.title,
        content: data.content,
        // tenant_id should not be updatable for security
      }
    });

    strapi.log.info(`Updated article "${updatedArticle.title}" for tenant: ${tenantId}`);

    return updatedArticle;
  },

  /**
   * Delete an article (tenant-scoped)
   * @param {Object} ctx - Strapi context object
   * @param {string|number} id - Article ID
   * @returns {Promise<Object>} Deleted article
   */
  async delete(ctx, id) {
    const tenantId = ctx.state.tenantId;

    // First check if the article exists and belongs to the tenant
    const existingArticle = await this.findOne(ctx, id);
    if (!existingArticle) {
      throw new Error('Article not found or access denied');
    }

    // Delete the article
    const deletedArticle = await strapi.entityService.delete('api::article.article', id);

    strapi.log.info(`Deleted article "${deletedArticle.title}" for tenant: ${tenantId}`);

    return deletedArticle;
  }
});