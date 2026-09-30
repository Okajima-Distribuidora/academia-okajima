import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { Prisma } from "../../lib/generated/prisma/client";
import {
  updateStudioCategory,
  updateStudioSubcategory,
} from "../../lib/studio/categories";

test("category edits validate input, preserve relationships and handle missing records and failures", async () => {
  const shared = globalThis as typeof globalThis & {
    academiaPrisma?: unknown;
    academiaPrismaSchema?: string;
  };
  const previous = shared.academiaPrisma;
  const previousSchema = shared.academiaPrismaSchema;
  shared.academiaPrismaSchema = createHash("sha256")
    .update(
      JSON.stringify(
        Object.entries(Prisma).filter(
          ([name]) => name === "ModelName" || name.endsWith("ScalarFieldEnum"),
        ),
      ),
    )
    .digest("hex");
  let writes = 0;
  let exists = true;
  let fails = false;
  let saved: unknown;
  shared.academiaPrisma = {
    academy_categories: {
      updateMany: async (args: unknown) => {
        writes++;
        if (fails) throw new Error("Database unavailable");
        saved = args;
        return { count: exists ? 1 : 0 };
      },
    },
  };
  const form = (values: Record<string, string> = {}) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({
      name: " Nova categoria ",
      description: " Texto ",
      status: "active",
      ...values,
    })) {
      data.set(key, value);
    }
    return data;
  };
  try {
    const invalidInputs: Record<string, string>[] = [
      { name: "   " },
      { name: "x".repeat(121) },
      { description: "x".repeat(501) },
      { status: "" },
      { status: "archived" },
    ];
    for (const values of invalidInputs) {
      assert.equal(
        (await updateStudioCategory(7, form(values))).status,
        "error",
      );
    }
    assert.equal((await updateStudioCategory(-1, form())).status, "error");
    assert.equal(writes, 0);
    assert.equal((await updateStudioCategory(7, form())).status, "success");
    assert.deepEqual(saved, {
      where: { id: 7 },
      data: { name: "Nova categoria", description: "Texto", is_active: true },
    });
    assert.equal(
      (await updateStudioCategory(7, form({ status: "inactive" }))).status,
      "success",
    );
    assert.deepEqual(saved, {
      where: { id: 7 },
      data: { name: "Nova categoria", description: "Texto", is_active: false },
    });
    // Repeating the same save updates the existing category, without recreating links or a slug.
    assert.equal((await updateStudioCategory(7, form())).status, "success");
    assert.equal(writes, 3);
    exists = false;
    assert.equal((await updateStudioCategory(7, form())).status, "error");
    fails = true;
    await assert.rejects(
      updateStudioCategory(7, form()),
      /Database unavailable/,
    );
  } finally {
    shared.academiaPrisma = previous;
    shared.academiaPrismaSchema = previousSchema;
  }
});

test("subcategory edits validate input and preserve slug, category, order and content links", async () => {
  const shared = globalThis as typeof globalThis & {
    academiaPrisma?: unknown;
    academiaPrismaSchema?: string;
  };
  const previous = shared.academiaPrisma;
  const previousSchema = shared.academiaPrismaSchema;
  shared.academiaPrismaSchema = createHash("sha256")
    .update(
      JSON.stringify(
        Object.entries(Prisma).filter(
          ([name]) => name === "ModelName" || name.endsWith("ScalarFieldEnum"),
        ),
      ),
    )
    .digest("hex");
  let writes = 0;
  let exists = true;
  let saved: unknown;
  shared.academiaPrisma = {
    academy_subcategories: {
      updateMany: async (args: unknown) => {
        writes++;
        saved = args;
        return { count: exists ? 1 : 0 };
      },
    },
  };
  const form = (values: Record<string, string> = {}) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({
      subcategoryId: "12",
      name: " Nova subcategoria ",
      description: " Texto ",
      status: "active",
      ...values,
    }))
      data.set(key, value);
    return data;
  };
  try {
    const invalidInputs: Record<string, string>[] = [
      { subcategoryId: "0" },
      { subcategoryId: "nope" },
      { name: "   " },
      { name: "x".repeat(121) },
      { description: "x".repeat(501) },
      { status: "archived" },
    ];
    for (const values of invalidInputs)
      assert.equal(
        (await updateStudioSubcategory(6, form(values))).status,
        "error",
      );
    assert.equal(writes, 0);
    assert.equal((await updateStudioSubcategory(6, form())).status, "success");
    assert.deepEqual(saved, {
      where: { id: 12, category_id: 6 },
      data: {
        name: "Nova subcategoria",
        description: "Texto",
        is_active: true,
      },
    });
    assert.equal(
      (await updateStudioSubcategory(6, form({ status: "inactive" }))).status,
      "success",
    );
    assert.deepEqual(saved, {
      where: { id: 12, category_id: 6 },
      data: {
        name: "Nova subcategoria",
        description: "Texto",
        is_active: false,
      },
    });
    exists = false;
    assert.equal((await updateStudioSubcategory(6, form())).status, "error");
  } finally {
    shared.academiaPrisma = previous;
    shared.academiaPrismaSchema = previousSchema;
  }
});
