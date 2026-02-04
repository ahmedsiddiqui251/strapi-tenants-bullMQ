'use strict';

/**
 * Article controller with tenant isolation
 *
 * This controller overrides the default Strapi controller to use our custom
 * tenant-aware service methods instead of the generic entity service.
 */

module.exports = ({ strapi }) => ({
  /**
   * Find articles (tenant-scoped)
   * @param {Object} ctx - Koa context
   */
  async find(ctx) {
    try {
      const articles = await strapi.service('api::article.article').findArticles(ctx);
      // Echo tenant in response so client can verify isolation
      ctx.set('X-Tenant-Id', ctx.state.tenantId || '');
      ctx.send({ data: articles, meta: { count: articles.length } });
    } catch (error) {
      strapi.log.error('Error finding articles:', error.message);
      ctx.badRequest('Failed to retrieve articles');
    }
  },

  /**
   * Find one article (tenant-scoped)
   * @param {Object} ctx - Koa context
   */
  async findOne(ctx) {
    try {
      const { id } = ctx.params;
      const article = await strapi.service('api::article.article').findOne(ctx, id);

      if (!article) {
        return ctx.notFound('Article not found');
      }

      ctx.send({ data: article });
    } catch (error) {
      strapi.log.error('Error finding article:', error.message);
      ctx.badRequest('Failed to retrieve article');
    }
  },

  /**
   * Create article (tenant-scoped)
   * @param {Object} ctx - Koa context
   */
  async create(ctx) {
    try {
      const { title, content } = ctx.request.body.data || ctx.request.body;

      if (!title || !content) {
        return ctx.badRequest('Title and content are required');
      }

      // tenant_id token se auto aata hai (ctx.state.tenantId), body mein bhejne ki zaroorat nahi
      const article = await strapi.service('api::article.article').createArticle(ctx, {
        title,
        content,
      });

      ctx.send({ data: article }, 201);
    } catch (error) {
      strapi.log.error('Error creating article:', error.message);
      ctx.badRequest(error.message || 'Failed to create article');
    }
  },

  /**
   * Update article (tenant-scoped)
   * @param {Object} ctx - Koa context
   */
  async update(ctx) {
    try {
      const { id } = ctx.params;
      const { title, content } = ctx.request.body.data || ctx.request.body;

      const updatedArticle = await strapi.service('api::article.article').update(ctx, id, {
        title,
        content
      });

      ctx.send({ data: updatedArticle });
    } catch (error) {
      strapi.log.error('Error updating article:', error.message);
      ctx.badRequest(error.message || 'Failed to update article');
    }
  },

  /**
   * Delete article (tenant-scoped)
   * @param {Object} ctx - Koa context
   */
  async delete(ctx) {
    try {
      const { id } = ctx.params;
      const deletedArticle = await strapi.service('api::article.article').delete(ctx, id);

      ctx.send({ data: deletedArticle });
    } catch (error) {
      strapi.log.error('Error deleting article:', error.message);
      ctx.badRequest(error.message || 'Failed to delete article');
    }
  }
});