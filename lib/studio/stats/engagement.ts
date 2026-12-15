import "server-only";

import { sql } from "kysely";
import { getDb } from "@/lib/db";
import { decodeLegacyText, extractVimeoId } from "@/lib/home/catalog";
import { getVimeoVideoPresentation } from "@/lib/vimeo/videos";
import type {
  EngagementFormat,
  EngagementReport,
} from "./engagement-contracts";

function publishedVideos(format: EngagementFormat) {
  return getDb()
    .selectFrom("videos")
    .select("id")
    .where("converted", "!=", 2)
    .where("privacy", "=", 0)
    .where("is_movie", "=", 0)
    .where("live_time", "=", 0)
    .where("approved", "=", 1)
    .where("upload_status", "=", "ready")
    .where("deleted_at", "is", null)
    .$if(format !== "all", (q) =>
      q.where("is_short", "=", format === "shorts" ? 1 : 0),
    );
}

// Replies inherit the visibility of their root comment. Legacy counters are not
// added to current reactions: those likes were already imported by migration.
function visibleComments() {
  return getDb()
    .selectFrom("comments")
    .leftJoin(
      "academy_video_comment_moderation as moderation",
      "moderation.comment_id",
      "comments.id",
    )
    .select([
      "comments.id",
      "comments.video_id",
      "comments.user_id",
      "comments.text",
      "comments.time",
    ])
    .where(sql<number>`coalesce(moderation.is_hidden, 0)`, "=", 0)
    .where("comments.text", "is not", null)
    .where(sql<string>`trim(comments.text)`, "!=", "");
}

type EngagementRange = { start: number; end: number } | null;

function interactions(format: EngagementFormat, range: EngagementRange) {
  const reactions = getDb()
    .selectFrom("academy_video_reactions")
    .select(["video_id", "user_id", sql<string>`reaction`.as("kind")])
    .where("video_id", "in", publishedVideos(format))
    .$if(range !== null, (q) =>
      q
        .where("updated_at", ">=", new Date(range!.start))
        .where("updated_at", "<", new Date(range!.end)),
    );
  const comments = visibleComments()
    .select(sql<string>`'comment'`.as("kind"))
    .where("comments.video_id", "in", publishedVideos(format))
    .$if(range !== null, (q) =>
      q
        .where("comments.time", ">=", Math.ceil(range!.start / 1000))
        .where("comments.time", "<", range!.end / 1000),
    );
  const replies = getDb()
    .selectFrom("academy_video_comment_replies as reply")
    .innerJoin(visibleComments().as("root"), "root.id", "reply.comment_id")
    .select([
      "reply.video_id",
      "reply.user_id",
      sql<string>`'reply'`.as("kind"),
    ])
    .whereRef("root.video_id", "=", "reply.video_id")
    .where("reply.video_id", "in", publishedVideos(format))
    .where(sql<string>`trim(reply.text)`, "!=", "")
    .$if(range !== null, (q) =>
      q
        .where("reply.created_at", ">=", new Date(range!.start))
        .where("reply.created_at", "<", new Date(range!.end)),
    );
  return reactions
    .unionAll(
      comments
        .clearSelect()
        .select([
          sql<number>`comments.video_id`.as("video_id"),
          "comments.user_id",
          sql<string>`'comment'`.as("kind"),
        ]),
    )
    .unionAll(replies);
}

export async function getVideoEngagementCounts(videoId: number) {
  const [likes, comments] = await Promise.all([
    getDb()
      .selectFrom("academy_video_reactions")
      .select(({ fn }) => fn.countAll<number>().as("total"))
      .where("video_id", "=", videoId)
      .where("reaction", "=", "like")
      .executeTakeFirstOrThrow(),
    visibleComments()
      .where("comments.video_id", "=", videoId)
      .clearSelect()
      .select(({ fn }) => fn.countAll<number>().as("total"))
      .executeTakeFirstOrThrow(),
  ]);
  return { likes: Number(likes.total), comments: Number(comments.total) };
}

export async function getStudioEngagement(
  format: EngagementFormat,
  range: EngagementRange = null,
): Promise<EngagementReport> {
  const db = getDb();
  const events = interactions(format, range);
  const counts = events.as("event");
  const countKind = (kind: string) =>
    sql<number>`sum(case when event.kind = ${kind} then 1 else 0 end)`;
  const ranked = db
    .selectFrom(counts)
    .select([
      "event.video_id",
      countKind("like").as("likes"),
      countKind("comment").as("comments"),
      countKind("reply").as("replies"),
      sql<number>`sum(case when event.kind <> 'dislike' then 1 else 0 end)`.as(
        "interactions",
      ),
    ])
    .groupBy("event.video_id");
  const commentFeed = visibleComments()
    .where("comments.video_id", "in", publishedVideos(format))
    .$if(range !== null, (q) =>
      q
        .where("comments.time", ">=", Math.ceil(range!.start / 1000))
        .where("comments.time", "<", range!.end / 1000),
    )
    .clearSelect()
    .select([
      "comments.id",
      "comments.video_id",
      "comments.user_id",
      "comments.text",
      sql<number>`comments.time`.as("time"),
      sql<string>`'comment'`.as("kind"),
    ]);
  const replyFeed = db
    .selectFrom("academy_video_comment_replies as reply")
    .innerJoin(visibleComments().as("root"), "root.id", "reply.comment_id")
    .whereRef("root.video_id", "=", "reply.video_id")
    .where("reply.video_id", "in", publishedVideos(format))
    .where(sql<string>`trim(reply.text)`, "!=", "")
    .$if(range !== null, (q) =>
      q
        .where("reply.created_at", ">=", new Date(range!.start))
        .where("reply.created_at", "<", new Date(range!.end)),
    )
    .select([
      "reply.id",
      "reply.video_id",
      "reply.user_id",
      "reply.text",
      sql<number>`unix_timestamp(reply.created_at)`.as("time"),
      sql<string>`'reply'`.as("kind"),
    ]);

  const [totals, topRows, recent] = await Promise.all([
    db
      .selectFrom(counts)
      .select([
        countKind("like").as("likes"),
        countKind("dislike").as("dislikes"),
        countKind("comment").as("comments"),
        countKind("reply").as("replies"),
        sql<number>`count(distinct case when event.user_id > 0 then event.user_id end)`.as(
          "people",
        ),
      ])
      .executeTakeFirstOrThrow(),
    db
      .selectFrom(ranked.as("ranked"))
      .innerJoin("videos", "videos.id", "ranked.video_id")
      .select([
        "videos.id",
        "videos.video_id as publicId",
        "videos.title",
        "videos.thumbnail",
        "videos.vimeo",
        "videos.video_location",
        "ranked.likes",
        "ranked.comments",
        "ranked.replies",
        "ranked.interactions",
      ])
      .where("ranked.interactions", ">", 0)
      .orderBy("ranked.interactions", "desc")
      .orderBy("videos.id", "desc")
      .limit(10)
      .execute(),
    db
      .selectFrom(commentFeed.unionAll(replyFeed).as("entry"))
      .innerJoin("videos", "videos.id", "entry.video_id")
      .leftJoin("users", "users.id", "entry.user_id")
      .select([
        "entry.id",
        "entry.kind",
        "entry.text",
        "entry.time",
        "videos.video_id as publicId",
        "videos.title as videoTitle",
        "users.first_name",
        "users.last_name",
        "users.username",
      ])
      .orderBy("entry.time", "desc")
      .orderBy("entry.id", "desc")
      .orderBy("entry.kind")
      .limit(8)
      .execute(),
  ]);
  return {
    summary: {
      likes: Number(totals.likes ?? 0),
      dislikes: Number(totals.dislikes ?? 0),
      comments: Number(totals.comments ?? 0),
      replies: Number(totals.replies ?? 0),
      people: Number(totals.people ?? 0),
    },
    topVideos: await Promise.all(
      topRows.map(async (row) => {
        const vimeoId = extractVimeoId(row.vimeo, row.video_location);
        const presentation = vimeoId
          ? await getVimeoVideoPresentation(vimeoId)
          : null;
        return {
          id: row.id,
          publicId: row.publicId,
          title: decodeLegacyText(row.title),
          thumbnailUrl:
            presentation?.thumbnailUrl ??
            (/^https:\/\/i\.vimeocdn\.com\/video\/[^?#]+$/.test(row.thumbnail)
              ? row.thumbnail
              : null),
          likes: Number(row.likes),
          comments: Number(row.comments),
          replies: Number(row.replies),
          interactions: Number(row.interactions),
        };
      }),
    ),
    conversations: recent.map((row) => ({
      id: row.id,
      kind: row.kind === "reply" ? "reply" : "comment",
      publicId: row.publicId,
      videoTitle: decodeLegacyText(row.videoTitle),
      text: decodeLegacyText(row.text ?? ""),
      author: decodeLegacyText(
        [row.first_name, row.last_name].filter(Boolean).join(" ").trim() ||
          row.username ||
          "Usuário",
      ),
      createdAt: new Date(Number(row.time) * 1000).toISOString(),
    })),
  };
}
