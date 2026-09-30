import assert from "node:assert/strict";
import { test } from "node:test";
import { getPrisma } from "../../lib/db/prisma";
import type { PrismaClient } from "../../lib/generated/prisma/client";

test("renova o Prisma obsoleto e reutiliza o cliente do schema atual", async () => {
  const shared = globalThis as typeof globalThis & {
    academiaPrisma?: PrismaClient;
    academiaPrismaSchema?: string;
  };
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL ??= "mysql://test:test@127.0.0.1:3307/test";
  let disconnected = false;
  shared.academiaPrisma = {
    $disconnect: async () => {
      disconnected = true;
    },
  } as unknown as PrismaClient;
  shared.academiaPrismaSchema = "schema-anterior";
  try {
    const client = getPrisma();
    assert.equal(disconnected, true);
    assert.equal(
      typeof client.academy_library_subcategories.findMany,
      "function",
    );
    assert.equal(getPrisma(), client);
    await client.$disconnect();
  } finally {
    delete shared.academiaPrisma;
    delete shared.academiaPrismaSchema;
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});
