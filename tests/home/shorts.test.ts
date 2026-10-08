import assert from "node:assert/strict";
import { test } from "node:test";
import {
  publicShortsQuery,
  shuffleShortsAfterNewest,
} from "../../lib/home/shorts";
import { nextShortIndex } from "../../lib/home/shorts-contracts";

test("Shorts: embaralha preservando o mais novo, todos os IDs e a lista original", () => {
  const videos = [5, 4, 3, 2, 1].map((id) => ({
    id,
    title: `Short ${id}`,
    vimeoId: "123456789",
    views: 0,
  }));
  const original = [...videos];
  const result = shuffleShortsAfterNewest(videos, () => 0);
  assert.equal(result[0], videos[0]);
  assert.notDeepEqual(result.slice(1), videos.slice(1));
  assert.deepEqual(
    result.map((video) => video.id).sort(),
    videos.map((video) => video.id).sort(),
  );
  assert.deepEqual(videos, original);
  for (const length of [0, 1, 2]) {
    assert.deepEqual(
      shuffleShortsAfterNewest(videos.slice(0, length)),
      videos.slice(0, length),
    );
  }
});

test("Shorts: navegação respeita o primeiro, o último e listas de um item", () => {
  assert.equal(nextShortIndex(0, -1, 35), 0);
  assert.equal(nextShortIndex(34, 1, 35), 34);
  assert.equal(nextShortIndex(0, 1, 1), 0);
  assert.equal(nextShortIndex(5, -1, 35), 4);
});

test("Shorts: consulta exclui vídeos comuns, privados, removidos e uploads incompletos", () => {
  // Compilation only: no connection or mutations are performed.
  process.env.DATABASE_URL ||= "mysql://test:test@127.0.0.1:3307/test";
  const query = publicShortsQuery().select("id").compile();
  assert.match(query.sql, /`is_short` = \?/);
  assert.match(query.sql, /`privacy` = \?/);
  assert.match(query.sql, /`deleted_at` is null/);
  assert.match(query.sql, /`upload_status` = \?/);
  assert.deepEqual(query.parameters, [1, 0, 1, 2, 0, 0, "ready"]);
});
