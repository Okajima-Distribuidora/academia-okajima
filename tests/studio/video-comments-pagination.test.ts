import assert from "node:assert/strict";
import test from "node:test";
import {
  type CompiledQuery,
  DummyDriver,
  Kysely,
  MysqlAdapter,
  MysqlIntrospector,
  MysqlQueryCompiler,
} from "kysely";
import type { Database } from "../../lib/db/types";
import { listVideoCommentsPage } from "../../lib/home/catalog";

test("Studio paginates comments in batches of 20 without changing watch cursor queries", async () => {
  const queries: CompiledQuery[] = [];
  const fixtures = Array.from({ length: 45 }, (_, index) => ({
    id: 45 - index,
    text: `Comment ${index}`,
    time: 1000 - index,
    pinned: index === 0 ? 1 : 0,
    hidden: index === 1 ? 1 : 0,
    firstName: "Test",
    lastName: "User",
    username: "test",
  }));
  class Driver extends DummyDriver {
    async acquireConnection() {
      const connection = await super.acquireConnection();
      return {
        ...connection,
        async executeQuery<R>(query: CompiledQuery) {
          if (!query.sql.includes("from `comments`"))
            return { rows: [] as R[] };
          queries.push(query);
          const offset = query.sql.includes("offset ?")
            ? Number(query.parameters.at(-1))
            : 0;
          return { rows: fixtures.slice(offset, offset + 21) as R[] };
        },
        streamQuery: connection.streamQuery.bind(connection),
      };
    }
  }
  const db = new Kysely<Database>({
    dialect: {
      createAdapter: () => new MysqlAdapter(),
      createDriver: () => new Driver(),
      createIntrospector: (client) => new MysqlIntrospector(client),
      createQueryCompiler: () => new MysqlQueryCompiler(),
    },
  });
  const shared = globalThis as typeof globalThis & {
    academiaDb?: Kysely<Database>;
  };
  const previous = shared.academiaDb;
  shared.academiaDb = db;
  try {
    const first = await listVideoCommentsPage({
      videoId: 1,
      includeHidden: true,
    });
    const second = await listVideoCommentsPage({
      videoId: 1,
      includeHidden: true,
      offset: 20,
    });
    const last = await listVideoCommentsPage({
      videoId: 1,
      includeHidden: true,
      offset: 40,
    });
    assert.equal(first.comments.length, 20);
    assert.equal(second.comments.length, 20);
    assert.equal(last.comments.length, 5);
    assert.equal(
      new Set(
        [...first.comments, ...second.comments, ...last.comments].map(
          (comment) => comment.id,
        ),
      ).size,
      45,
    );
    assert.equal(first.comments[0].isPinned, true);
    assert.equal(first.comments[1].isHidden, true);
    assert.equal(last.nextCursor, null);
    assert.match(
      queries[1].sql,
      /order by .* desc, `comments`.`time` desc, `comments`.`id` desc limit \? offset \?/,
    );
    await listVideoCommentsPage({
      videoId: 1,
      cursor: first.nextCursor,
      offset: 20,
    });
    assert.doesNotMatch(queries[3].sql, /offset/);
    assert.match(queries[3].sql, /coalesce.* = \?/);
  } finally {
    shared.academiaDb = previous;
    await db.destroy();
  }
});
