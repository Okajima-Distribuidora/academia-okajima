import "server-only";
import { getPrisma } from "@/lib/db/prisma";
import {
  MAX_VIDEO_COMMENT_LENGTH,
  normalizeVideoCommentText,
} from "@/lib/home/video-comment-rules";
import { VIDEO_COMMENT_POST_LIMIT } from "@/lib/home/video-comments";
import type { CommentCommand, LibraryCommentsPage } from "./contracts";
import { libraryFile } from "./server";

export async function listLibraryComments(
  postId: number,
  userId: number,
  moderator: boolean,
  page = 1,
): Promise<LibraryCommentsPage> {
  const db = getPrisma();
  const pin = await db.academy_library_comment_pins.findUnique({
    where: { post_id: postId },
  });
  const [total, rootCount] = await Promise.all([
    db.academy_library_comments.count({
      where: { post_id: postId, ...(moderator ? {} : { hidden: false }) },
    }),
    db.academy_library_comments.count({
      where: {
        post_id: postId,
        parent_id: null,
        ...(moderator ? {} : { hidden: false }),
        ...(pin ? { id: { not: pin.comment_id } } : {}),
      },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(rootCount / 20));
  page = Math.min(
    totalPages,
    Math.max(1, Number.isSafeInteger(page) ? page : 1),
  );
  const roots = await db.academy_library_comments.findMany({
    where: {
      post_id: postId,
      parent_id: null,
      ...(moderator ? {} : { hidden: false }),
      ...(pin ? { id: { not: pin.comment_id } } : {}),
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20,
    take: 21,
  });
  const more = roots.length > 20;
  roots.splice(20);
  if (page === 1 && pin) {
    const pinned = await db.academy_library_comments.findFirst({
      where: {
        id: pin.comment_id,
        post_id: postId,
        ...(moderator ? {} : { hidden: false }),
      },
    });
    if (pinned) roots.unshift(pinned);
  }
  // Replies point at their immediate parent; collect descendants without mixing documents.
  const rows = [...roots];
  let parentIds = roots.map((c) => c.id);
  while (parentIds.length) {
    const replies = await db.academy_library_comments.findMany({
      where: {
        post_id: postId,
        parent_id: { in: parentIds },
        ...(moderator ? {} : { hidden: false }),
      },
      orderBy: [{ created_at: "asc" }, { id: "asc" }],
    });
    rows.push(...replies);
    parentIds = replies.map((c) => c.id);
  }
  const [authors, reactions] = await Promise.all([
    db.users.findMany({
      where: { id: { in: [...new Set(rows.map((c) => c.user_id))] } },
      select: { id: true, first_name: true, last_name: true, username: true },
    }),
    db.academy_library_comment_reactions.findMany({
      where: { comment_id: { in: rows.map((c) => c.id) } },
    }),
  ]);
  return {
    more,
    total,
    totalPages,
    page,
    comments: rows.map((c) => {
      const author = authors.find((a) => a.id === c.user_id);
      const votes = reactions.filter((r) => r.comment_id === c.id);
      return {
        id: c.id,
        parentId: c.parent_id,
        author:
          [author?.first_name, author?.last_name].filter(Boolean).join(" ") ||
          author?.username ||
          "Usuário",
        text: c.text,
        hidden: c.hidden,
        pinned: pin?.comment_id === c.id,
        createdAt: c.created_at.toISOString(),
        likes: votes.filter((v) => v.reaction === "like").length,
        dislikes: votes.filter((v) => v.reaction === "dislike").length,
        reaction: votes.find((v) => v.user_id === userId)?.reaction ?? null,
      };
    }),
  };
}
export async function libraryCommentCommand(
  postId: number,
  userId: number,
  moderator: boolean,
  command: CommentCommand,
) {
  if (!(await libraryFile(postId, moderator)))
    throw new Error("Arquivo não disponível.");
  const db = getPrisma();
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM pt_posts WHERE id = ${postId} FOR UPDATE`;
    const post = await tx.pt_posts.findUniqueOrThrow({ where: { id: postId } });
    if (post.library_deleted_at) throw new Error("Arquivo não disponível.");
    if (
      !moderator &&
      (post.active !== 1 ||
        post.library_privacy === "unlisted" ||
        post.library_archived_at)
    )
      throw new Error("Arquivo não disponível.");
    if (
      command.action === "comment" &&
      ((post.active !== 1 &&
        !(moderator && post.library_privacy === "unlisted")) ||
        post.library_archived_at)
    )
      throw new Error(
        "Comentários disponíveis somente em arquivos publicados.",
      );
    if (command.action === "comment") {
      const text = normalizeVideoCommentText(command.text);
      if (!text)
        throw new Error(
          `Escreva entre 1 e ${MAX_VIDEO_COMMENT_LENGTH} caracteres.`,
        );
      if (command.parentId) {
        const parent = await tx.academy_library_comments.findFirst({
          where: { id: command.parentId, post_id: postId, hidden: false },
        });
        if (!parent) throw new Error("Comentário indisponível para resposta.");
      }
      await tx.academy_library_comment_quota.upsert({
        where: { user_id: userId },
        create: { user_id: userId },
        update: {},
      });
      await tx.$queryRaw`SELECT user_id FROM academy_library_comment_quota WHERE user_id = ${userId} FOR UPDATE`;
      const quota = await tx.academy_library_comment_quota.findUniqueOrThrow({
        where: { user_id: userId },
      });
      const reset = Date.now() - quota.started_at.getTime() >= 86400000;
      if (!reset && quota.count >= VIDEO_COMMENT_POST_LIMIT)
        throw new Error(
          "Limite de 10 comentários ou respostas em 24 horas atingido.",
        );
      await tx.academy_library_comment_quota.update({
        where: { user_id: userId },
        data: {
          count: reset ? 1 : quota.count + 1,
          started_at: reset ? new Date() : quota.started_at,
        },
      });
      await tx.academy_library_comments.create({
        data: {
          post_id: postId,
          parent_id: command.parentId,
          user_id: userId,
          text,
        },
      });
      return;
    }
    const comment = await tx.academy_library_comments.findFirst({
      where: { id: command.commentId, post_id: postId },
    });
    if (!comment || (!moderator && comment.hidden))
      throw new Error("Comentário não disponível.");
    if (command.action === "react") {
      if (command.reaction === null)
        await tx.academy_library_comment_reactions.deleteMany({
          where: { comment_id: comment.id, user_id: userId },
        });
      else
        await tx.academy_library_comment_reactions.upsert({
          where: {
            comment_id_user_id: { comment_id: comment.id, user_id: userId },
          },
          create: {
            comment_id: comment.id,
            user_id: userId,
            reaction: command.reaction,
          },
          update: { reaction: command.reaction, updated_at: new Date() },
        });
      return;
    }
    if (!moderator) throw new Error("Sem permissão para moderar comentários.");
    if (command.action === "hide")
      await tx.academy_library_comments.update({
        where: { id: comment.id },
        data: {
          hidden: command.value,
          moderated_at: new Date(),
          moderated_by: userId,
        },
      });
    else {
      if (comment.parent_id !== null || comment.hidden)
        throw new Error(
          "Somente comentários principais visíveis podem ser fixados.",
        );
      if (!command.value)
        await tx.academy_library_comment_pins.deleteMany({
          where: { post_id: postId, comment_id: comment.id },
        });
      else
        await tx.academy_library_comment_pins.upsert({
          where: { post_id: postId },
          create: { post_id: postId, comment_id: comment.id, user_id: userId },
          update: {
            comment_id: comment.id,
            user_id: userId,
            updated_at: new Date(),
          },
        });
    }
  });
}
