import { Router } from 'express';
import { z } from 'zod';
import type { AccountEligibilityClient } from '../clients/account.js';

interface AuthorLike { authorUserId: string }
interface PostLike extends AuthorLike { id?: string; comments?: AuthorLike[] }

async function attachPublicIdentities<T extends PostLike>(
  client: AccountEligibilityClient,
  posts: T[],
): Promise<Array<T & { authorDisplayName: string | null; authorAvatarUrl: string | null; comments?: Array<AuthorLike & { authorDisplayName: string | null; authorAvatarUrl: string | null }> }>> {
  const ids = new Set<string>();
  for (const post of posts) {
    if (post.authorUserId) ids.add(post.authorUserId);
    for (const comment of post.comments ?? []) if (comment.authorUserId) ids.add(comment.authorUserId);
  }
  if (ids.size === 0) return posts as never;
  let lookup = new Map<string, { displayName: string | null; avatarUrl: string | null }>();
  try {
    const rows = await client.getPublicDisplayNames(Array.from(ids));
    lookup = new Map(rows.map((row) => [row.userId, { displayName: row.displayName, avatarUrl: row.avatarUrl }]));
  } catch {
    // Bỏ qua lỗi lookup — vẫn trả về bài viết với displayName=null để UI dùng fallback.
  }
  return posts.map((post) => ({
    ...post,
    authorDisplayName: lookup.get(post.authorUserId)?.displayName ?? null,
    authorAvatarUrl: lookup.get(post.authorUserId)?.avatarUrl ?? null,
    comments: post.comments?.map((comment) => ({ ...comment, authorDisplayName: lookup.get(comment.authorUserId)?.displayName ?? null, authorAvatarUrl: lookup.get(comment.authorUserId)?.avatarUrl ?? null })),
  })) as never;
}

interface ImageBearing { images?: Array<{ objectKey: string }> }

// Replaces each image's stored objectKey with a browser-usable read URL so the
// client can render <img src>. Without storage (e.g. unit context) keys pass through.
async function attachImageUrls<T extends ImageBearing>(
  resolveObjectStorage: (() => ObjectStorageClient) | undefined,
  entities: T[],
): Promise<T[]> {
  const storage = resolveObjectStorage?.();
  if (!storage) return entities;
  return Promise.all(entities.map(async (entity) => {
    if (!entity.images?.length) return entity;
    const images = await Promise.all(
      entity.images.map(async (image) => ({ ...image, objectKey: await storage.getReadUrl(image.objectKey) })),
    );
    return { ...entity, images };
  }));
}

async function attachTicketEvidenceUrls<T extends { evidence?: Array<{ objectKey: string }> }>(
  resolveObjectStorage: (() => ObjectStorageClient) | undefined,
  ticket: T,
): Promise<T> {
  const storage = resolveObjectStorage?.();
  if (!storage || !ticket.evidence?.length) return ticket;
  return { ...ticket, evidence: await Promise.all(ticket.evidence.map(async (image) => ({ ...image, objectKey: await storage.getReadUrl(image.objectKey, { visibility: 'private' }) }))) };
}
import {
  addTicketMessage,
  createComment,
  createPost,
  createReport,
  createTicket,
  editPost,
  getPublishedPost,
  getTicket,
  listOpenReports,
  listOwnPosts,
  listOwnReports,
  listPublishedPosts,
  listTickets,
  moderateReport,
  removeComment,
  removePost,
  restoreContent,
  setTicketStatus,
  decideRatingCorrection,
} from '../domain/community.js';
import { requireAdmin, requireAuth, requirePlayer, type AuthenticatedRequest } from '../middleware/auth.js';
import { withErrorHandling } from '@khoaluantn/server-kit';
import type { ObjectStorageClient } from '@khoaluantn/object-storage';

const uuid = z.string().uuid();
const postImage = z.object({
  objectKey: z.string().min(1).max(500),
  width: z.number().int().min(1).max(20_000),
  height: z.number().int().min(1).max(20_000),
  alt: z.string().trim().min(1).max(500),
  position: z.number().int().min(0).max(3),
}).strict();
const postBody = z.object({ body: z.string().trim().min(1).max(5_000), images: z.array(postImage).max(4).optional() }).strict();
const shortBody = z.object({ body: z.string().trim().min(1).max(1_000) }).strict();
const reportBody = z
  .object({
    targetType: z.enum(['post', 'comment']),
    targetId: uuid,
    reason: z.string().trim().min(1).max(1_000),
  })
  .strict();
const moderationBody = z
  .object({
    action: z.enum(['hide', 'remove', 'dismiss']),
    reason: z.string().trim().min(1).max(1_000),
  })
  .strict();
const restorationBody = z.object({ reason: z.string().trim().min(1).max(1_000) }).strict();
const skillTierSchema = z.enum(['newcomer', 'beginner', 'intermediate', 'intermediate_plus', 'advanced']);
const ticketBody = z
  .object({
    subject: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(1_000),
    evidence: z.array(z.string().min(1).max(500)).max(5).optional(),
    type: z.enum(['general', 'rating_correction']).default('general'),
    metadata: z.object({
      discipline: z.enum(['singles', 'doubles']),
      requestedTier: skillTierSchema,
    }).strict().optional(),
  })
  .strict()
  .refine((input) => (input.type === 'rating_correction') === (input.metadata !== undefined), {
    message: 'metadata is required exactly for rating_correction tickets', path: ['metadata'],
  });
const correctionDecisionBody = z.object({
  decision: z.enum(['approve', 'reject']),
  approvedTier: skillTierSchema.optional(),
  reason: z.string().trim().min(1).max(1_000),
}).strict().refine((input) => input.decision === 'approve' || input.approvedTier === undefined, {
  message: 'approvedTier only applies to approval', path: ['approvedTier'],
});
const ticketStatus = z.object({ status: z.enum(['resolved', 'closed']) }).strict();
const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export function createCommunityRouter(accountEligibilityClient: AccountEligibilityClient, resolveObjectStorage?: () => ObjectStorageClient) {
  const router = Router();

  router.get(
    '/posts',
    withErrorHandling(async (req, res) => {
      const { page, pageSize } = pagination.parse(req.query);
      const posts = await listPublishedPosts(page, pageSize);
      res.status(200).json({ posts: await attachImageUrls(resolveObjectStorage, await attachPublicIdentities(accountEligibilityClient, posts)) });
    }),
  );
  router.get(
    '/posts/mine',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const userId = (req as AuthenticatedRequest).user!.id;
      const posts = await listOwnPosts(userId);
      res.status(200).json({ posts: await attachImageUrls(resolveObjectStorage, await attachPublicIdentities(accountEligibilityClient, posts)) });
    }),
  );
  router.get(
    '/posts/:postId',
    withErrorHandling(async (req, res) => {
      const post = await getPublishedPost(uuid.parse(req.params.postId));
      const [enriched] = await attachImageUrls(resolveObjectStorage, await attachPublicIdentities(accountEligibilityClient, [post]));
      res.status(200).json(enriched);
    }),
  );
  router.post(
    '/posts',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const { body, images = [] } = postBody.parse(req.body);
      const created = await createPost(accountEligibilityClient, (req as AuthenticatedRequest).user!.id, body, images, images.length ? resolveObjectStorage?.() : undefined);
      const [withUrls] = await attachImageUrls(resolveObjectStorage, [created]);
      res.status(201).json(withUrls);
    }),
  );
  router.patch(
    '/posts/:postId',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const { body, images } = postBody.parse(req.body);
      const updated = await editPost(
        accountEligibilityClient,
        uuid.parse(req.params.postId),
        (req as AuthenticatedRequest).user!.id,
        body,
        images,
        images?.length ? resolveObjectStorage?.() : undefined,
      );
      const [withUrls] = await attachImageUrls(resolveObjectStorage, [updated]);
      res.status(200).json(withUrls);
    }),
  );
  router.delete(
    '/posts/:postId',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      res
        .status(200)
        .json(
          await removePost(
            accountEligibilityClient,
            uuid.parse(req.params.postId),
            (req as AuthenticatedRequest).user!.id,
          ),
        );
    }),
  );

  router.post(
    '/posts/:postId/comments',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const { body } = shortBody.parse(req.body);
      res
        .status(201)
        .json(
          await createComment(
            accountEligibilityClient,
            uuid.parse(req.params.postId),
            (req as AuthenticatedRequest).user!.id,
            body,
          ),
        );
    }),
  );
  router.delete(
    '/comments/:commentId',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      res
        .status(200)
        .json(
          await removeComment(
            accountEligibilityClient,
            uuid.parse(req.params.commentId),
            (req as AuthenticatedRequest).user!.id,
          ),
        );
    }),
  );

  router.post(
    '/reports',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const input = reportBody.parse(req.body);
      res
        .status(201)
        .json(
          await createReport(
            accountEligibilityClient,
            (req as AuthenticatedRequest).user!.id,
            input.targetType,
            input.targetId,
            input.reason,
          ),
        );
    }),
  );
  router.get(
    '/reports/mine',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const userId = (req as AuthenticatedRequest).user!.id;
      res.status(200).json({ reports: await listOwnReports(userId) });
    }),
  );
  router.get(
    '/admin/reports',
    requireAuth,
    requireAdmin,
    withErrorHandling(async (_req, res) => {
      res.status(200).json({ reports: await listOpenReports() });
    }),
  );
  router.post(
    '/admin/reports/:reportId/actions',
    requireAuth,
    requireAdmin,
    withErrorHandling(async (req, res) => {
      const input = moderationBody.parse(req.body);
      res
        .status(200)
        .json(
          await moderateReport(
            uuid.parse(req.params.reportId),
            (req as AuthenticatedRequest).user!.id,
            input.action,
            input.reason,
          ),
        );
    }),
  );
  router.post(
    '/admin/content/:targetType/:targetId/restore',
    requireAuth,
    requireAdmin,
    withErrorHandling(async (req, res) => {
      const targetType = z.enum(['post', 'comment']).parse(req.params.targetType);
      const targetId = uuid.parse(req.params.targetId);
      const { reason } = restorationBody.parse(req.body);
      res.status(200).json(await restoreContent(targetType, targetId, (req as AuthenticatedRequest).user!.id, reason));
    }),
  );

  router.get(
    '/tickets',
    requireAuth,
    withErrorHandling(async (req, res) => {
      const user = (req as AuthenticatedRequest).user!;
      res.status(200).json({
        tickets: await listTickets(user.id, user.roles.includes('admin')),
      });
    }),
  );
  router.post(
    '/tickets',
    requireAuth,
    requirePlayer,
    withErrorHandling(async (req, res) => {
      const input = ticketBody.parse(req.body);
      const ticket = await createTicket(
            accountEligibilityClient,
            (req as AuthenticatedRequest).user!.id,
            input.subject,
            input.body,
            input.evidence ?? [],
            input.evidence?.length ? resolveObjectStorage?.() : undefined,
            input.metadata,
          );
      res.status(201).json(await attachTicketEvidenceUrls(resolveObjectStorage, ticket));
    }),
  );
  router.get(
    '/tickets/:ticketId',
    requireAuth,
    withErrorHandling(async (req, res) => {
      const user = (req as AuthenticatedRequest).user!;
      res.status(200).json(await attachTicketEvidenceUrls(resolveObjectStorage, await getTicket(uuid.parse(req.params.ticketId), user.id, user.roles.includes('admin'))));
    }),
  );
  router.post(
    '/tickets/:ticketId/messages',
    requireAuth,
    withErrorHandling(async (req, res) => {
      const user = (req as AuthenticatedRequest).user!;
      const { body } = shortBody.parse(req.body);
      res
        .status(201)
        .json(
          await addTicketMessage(
            accountEligibilityClient,
            uuid.parse(req.params.ticketId),
            user.id,
            user.roles.includes('admin'),
            body,
          ),
        );
    }),
  );
  router.post(
    '/tickets/:ticketId/rating-correction-decision',
    requireAuth,
    requireAdmin,
    withErrorHandling(async (req, res) => {
      const input = correctionDecisionBody.parse(req.body);
      res.status(200).json(await decideRatingCorrection(uuid.parse(req.params.ticketId), (req as AuthenticatedRequest).user!.id, input));
    }),
  );
  router.post(
    '/tickets/:ticketId/status',
    requireAuth,
    requireAdmin,
    withErrorHandling(async (req, res) => {
      const { status } = ticketStatus.parse(req.body);
      res.status(200).json(await setTicketStatus(uuid.parse(req.params.ticketId), status));
    }),
  );

  return router;
}
