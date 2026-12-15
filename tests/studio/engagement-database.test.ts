import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Kysely, MysqlDialect, sql } from "kysely";
import { createPool } from "mysql2";
import { databaseConfig } from "../../lib/db/config";
import type { Database } from "../../lib/db/types";
import {
  getStudioEngagement,
  getVideoEngagementCounts,
} from "../../lib/studio/stats/engagement";

test("engagement: agregações, formatos, moderação e mudança de reação sem duplicação", {
  skip: process.env.ENGAGEMENT_TEST_DATABASE !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "mysql://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/academia_local");
  const db = new Kysely<Database>({
    dialect: new MysqlDialect({
      pool: createPool(databaseConfig(process.env.DATABASE_URL)),
    }),
  });
  const shared = globalThis as typeof globalThis & {
    academiaDb?: Kysely<Database>;
  };
  const previous = shared.academiaDb;
  const rollback = new Error("Fixture rollback");
  try {
    const engines = await sql<{
      ENGINE: string;
    }>`SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('videos', 'users', 'comments', 'academy_video_reactions', 'academy_video_comment_replies', 'academy_video_comment_moderation')`.execute(
      db,
    );
    assert.equal(engines.rows.length, 6);
    assert.ok(engines.rows.every((row) => row.ENGINE === "InnoDB"));
    await assert.rejects(
      db.transaction().execute(async (trx) => {
        shared.academiaDb = trx;
        // All changes, including hiding the existing local catalog, roll back.
        await trx.updateTable("videos").set({ privacy: 1 }).execute();
        const slug = randomUUID().slice(0, 16);
        const people: number[] = [];
        for (let i = 0; i < 3; i++) {
          const user = await trx
            .insertInto("users")
            .values({
              username: `engagement-${slug}-${i}`,
              email: `${slug}-${i}@example.test`,
              codigorca: `${slug}-${i}`,
              password: null,
              active: 1,
              admin: 0,
              two_factor: 0,
            })
            .executeTakeFirstOrThrow();
          people.push(Number(user.insertId));
        }
        const ids: number[] = [];
        for (let i = 0; i < 8; i++) {
          const video = await trx
            .insertInto("videos")
            .values({
              title: `Engagement ${i}`,
              video_id: `${slug}-${i}`,
              privacy: i === 2 ? 1 : 0,
              approved: i === 3 ? 0 : 1,
              upload_status: i === 4 ? "processing" : "ready",
              deleted_at: i === 5 ? new Date() : null,
              is_short: i === 1 ? 1 : 0,
              is_movie: i === 6 ? 1 : 0,
              live_time: i === 7 ? 1 : 0,
              converted: 1,
            })
            .executeTakeFirstOrThrow();
          ids.push(Number(video.insertId));
          await trx
            .insertInto("academy_video_reactions")
            .values({
              video_id: ids[i],
              user_id: people[0],
              reaction: "like",
              created_at: new Date(),
              updated_at: new Date(),
            })
            .execute();
        }
        await trx
          .insertInto("academy_video_reactions")
          .values({
            video_id: ids[0],
            user_id: people[1],
            reaction: "dislike",
            created_at: new Date(),
            updated_at: new Date(),
          })
          .execute();
        const roots: number[] = [];
        for (let i = 0; i < 3; i++) {
          const comment = await trx
            .insertInto("comments")
            .values({
              user_id: people[0],
              video_id: ids[0],
              post_id: 0,
              activity_id: 0,
              text: i === 2 ? "   " : `Conversa ${i}`,
              time: 1700000000 + i,
              pinned: "0",
              likes: 99,
              dis_likes: 0,
            })
            .executeTakeFirstOrThrow();
          roots.push(Number(comment.insertId));
        }
        await trx
          .insertInto("academy_video_comment_moderation")
          .values({
            comment_id: roots[1],
            video_id: ids[0],
            is_hidden: 1,
            hidden_at: new Date(),
            hidden_by_user_id: people[0],
            restored_at: null,
            restored_by_user_id: null,
            updated_at: new Date(),
          })
          .execute();
        for (const commentId of roots.slice(0, 2)) {
          await trx
            .insertInto("academy_video_comment_replies")
            .values({
              legacy_reply_id: null,
              comment_id: commentId,
              parent_reply_id: null,
              user_id: people[2],
              video_id: ids[0],
              text: "Resposta",
              created_at: new Date(),
            })
            .execute();
        }
        const all = await getStudioEngagement("all");
        assert.deepEqual(all.summary, {
          likes: 2,
          dislikes: 1,
          comments: 1,
          replies: 1,
          people: 3,
        });
        assert.equal(all.topVideos.length, 2);
        assert.equal(all.topVideos[0].id, ids[0]);
        assert.equal(all.topVideos[0].interactions, 3);
        assert.equal(all.conversations.length, 2);
        assert.equal(all.conversations[0].kind, "reply");
        assert.ok(
          all.conversations.every((entry) => entry.publicId === `${slug}-0`),
        );
        assert.deepEqual(await getVideoEngagementCounts(ids[0]), {
          likes: 1,
          comments: 1,
        });
        assert.deepEqual((await getStudioEngagement("shorts")).summary, {
          likes: 1,
          dislikes: 0,
          comments: 0,
          replies: 0,
          people: 1,
        });
        assert.deepEqual((await getStudioEngagement("videos")).summary, {
          likes: 1,
          dislikes: 1,
          comments: 1,
          replies: 1,
          people: 3,
        });
        const historical = await getStudioEngagement("all", {
          start: 1700000000 * 1000,
          end: 1700000001 * 1000,
        });
        assert.deepEqual(historical.summary, {
          likes: 0,
          dislikes: 0,
          comments: 1,
          replies: 0,
          people: 1,
        });
        assert.equal(historical.conversations.length, 1);
        assert.equal(historical.conversations[0].kind, "comment");
        assert.equal(historical.topVideos[0].interactions, 1);
        const afterComment = await getStudioEngagement("all", {
          start: 1700000001 * 1000,
          end: 1700000002 * 1000,
        });
        assert.equal(afterComment.summary.comments, 0);
        assert.equal(afterComment.conversations.length, 0);
        const recent = await getStudioEngagement("all", {
          start: Date.now() - 60_000,
          end: Date.now() + 1000,
        });
        assert.deepEqual(recent.summary, {
          likes: 2,
          dislikes: 1,
          comments: 0,
          replies: 1,
          people: 3,
        });
        assert.equal(recent.conversations.length, 1);
        assert.equal(recent.conversations[0].kind, "reply");
        // Reversal and removal reflect current state, rather than inventing events.
        await trx
          .updateTable("academy_video_reactions")
          .set({ reaction: "like" })
          .where("video_id", "=", ids[0])
          .where("user_id", "=", people[1])
          .execute();
        assert.equal((await getStudioEngagement("all")).summary.likes, 3);
        await trx
          .deleteFrom("academy_video_reactions")
          .where("video_id", "=", ids[0])
          .where("user_id", "=", people[1])
          .execute();
        assert.equal((await getStudioEngagement("all")).summary.people, 2);
        await trx
          .updateTable("academy_video_comment_moderation")
          .set({ is_hidden: 0 })
          .where("comment_id", "=", roots[1])
          .execute();
        assert.equal((await getStudioEngagement("all")).summary.replies, 2);
        await trx
          .updateTable("videos")
          .set({ privacy: 1 })
          .where("id", "in", ids)
          .execute();
        const empty = await getStudioEngagement("all");
        assert.deepEqual(empty.summary, {
          likes: 0,
          dislikes: 0,
          comments: 0,
          replies: 0,
          people: 0,
        });
        assert.deepEqual(empty.topVideos, []);
        assert.deepEqual(empty.conversations, []);
        throw rollback;
      }),
      (error) => error === rollback,
    );
  } finally {
    shared.academiaDb = previous;
    await db.destroy();
  }
});
