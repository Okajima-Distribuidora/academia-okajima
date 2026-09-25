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
import { listFeaturedVideoRows } from "../../lib/home/catalog";

test("shared home and Studio selection fills the fourth slot without writing", async () => {
  const queries: CompiledQuery[] = [];
  class Driver extends DummyDriver {
    async acquireConnection() {
      const connection = await super.acquireConnection();
      return {
        ...connection,
        async executeQuery<R>(query: CompiledQuery) {
          queries.push(query);
          if (query.sql.includes("from `config`"))
            return { rows: [{ id: 1 }] as R[] };
          return {
            rows: (query.sql.includes("`featured` >")
              ? [{ id: 2 }, { id: 3 }, { id: 4 }]
              : [{ id: 5 }]) as R[],
          };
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
    const rows = await listFeaturedVideoRows({ count: 4, intervalSeconds: 8 });
    assert.deepEqual(
      rows.map((row) => row.id),
      [2, 3, 4, 5],
    );
    assert.equal(queries.length, 3);
    for (const query of queries) assert.match(query.sql, /^select /);
    for (const query of queries.slice(1)) {
      assert.match(query.sql, /`privacy` = \?/);
      assert.match(query.sql, /`upload_status` = \?/);
      assert.match(query.sql, /`deleted_at` is null/);
    }
    assert.match(queries[2].sql, /`id` not in/);
    assert.match(queries[2].sql, /greatest/);
    assert.equal(queries[2].parameters.at(-1), 1);
  } finally {
    shared.academiaDb = previous;
    await db.destroy();
  }
});
