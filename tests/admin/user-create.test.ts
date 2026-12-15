import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  AdminUserIdentifierConflictError,
  createAdminUser,
} from "../../lib/admin/users";
import { createInitialPassword } from "../../lib/admin/users/initial-password";
import {
  adminUserCreateSchema,
  adminUserUpdateSchema,
} from "../../lib/admin/users/validation";
import { PasswordUtils } from "../../lib/auth/password";
import { Prisma, type PrismaClient } from "../../lib/generated/prisma/client";

const input = {
  fullName: " Maria   dos Santos ",
  username: "maria",
  email: " maria@example.com ",
  rca: "007430",
  gender: "female" as const,
  isActive: true,
  isAdmin: false,
};

test("cadastro exige e-mail, usuário, nome completo e RCA, mas aceita CPF ausente", () => {
  assert.equal(adminUserCreateSchema.safeParse(input).success, true);
  for (const key of ["email", "username", "fullName", "rca"]) {
    assert.equal(
      adminUserCreateSchema.safeParse({ ...input, [key]: "  " }).success,
      false,
      key,
    );
  }
  for (const fullName of [
    "Maria",
    `${"a".repeat(51)} Santos`,
    `Maria ${"a".repeat(51)}`,
  ]) {
    assert.equal(
      adminUserCreateSchema.safeParse({ ...input, fullName }).success,
      false,
    );
  }
  for (const cpf of ["", "52998224725", "529.982.247-25"]) {
    assert.equal(
      adminUserCreateSchema.safeParse({ ...input, cpf }).success,
      true,
      cpf,
    );
  }
  for (const cpf of ["123", "11111111111", "52998224726", "abc52998224725"]) {
    assert.equal(
      adminUserCreateSchema.safeParse({ ...input, cpf }).success,
      false,
      cpf,
    );
  }
});

test("edição mantém compatibilidade com contas legadas sem nome e e-mail", () => {
  assert.equal(
    adminUserUpdateSchema.safeParse({
      ...input,
      firstName: "",
      lastName: "",
      email: "",
    }).success,
    true,
  );
});

test("senha inicial usa as extremidades do CPF e preserva zeros", () => {
  assert.equal(createInitialPassword("529.982.247-25"), "529725");
  assert.equal(createInitialPassword("01234567890"), "012890");
  for (let i = 0; i < 100; i++)
    assert.match(createInitialPassword(), /^\d{6}$/);
});

test("criação salva CPF normalizado, nome e hash; conflito impede escrita", async () => {
  const shared = globalThis as typeof globalThis & {
    academiaPrisma?: PrismaClient;
    academiaPrismaSchema?: string;
  };
  const previous = {
    client: shared.academiaPrisma,
    schema: shared.academiaPrismaSchema,
  };
  let conflict = false;
  const writes: Prisma.usersCreateInput[] = [];
  shared.academiaPrismaSchema = createHash("sha256")
    .update(
      JSON.stringify(
        Object.entries(Prisma).filter(
          ([name]) => name === "ModelName" || name.endsWith("ScalarFieldEnum"),
        ),
      ),
    )
    .digest("hex");
  shared.academiaPrisma = {
    users: {
      findFirst: async () => (conflict ? { id: 1 } : null),
      create: async ({ data }: { data: Prisma.usersCreateInput }) => {
        writes.push(data);
        return { id: 42 };
      },
    },
  } as unknown as PrismaClient;
  try {
    for (const cpf of ["529.982.247-25", undefined]) {
      const parsed = adminUserCreateSchema.parse({
        ...input,
        cpf,
        password: "ignored",
        mustChangePassword: true,
      });
      const result = await createAdminUser(parsed);
      const saved = writes.at(-1)!;
      assert.equal(saved.cpf, cpf ? "52998224725" : null);
      assert.equal(saved.first_name, "Maria");
      assert.equal(saved.last_name, "dos Santos");
      assert.equal(saved.gender, "female");
      assert.equal(saved.must_change_password, false);
      assert.equal(saved.email, "maria@example.com");
      assert.match(result.temporaryPassword!, /^\d{6}$/);
      if (cpf) assert.equal(result.temporaryPassword, "529725");
      assert.notEqual(saved.password, result.temporaryPassword);
      assert.equal(
        await PasswordUtils.comparePassword(
          result.temporaryPassword!,
          saved.password as string,
        ),
        true,
      );
    }
    conflict = true;
    await assert.rejects(
      createAdminUser(adminUserCreateSchema.parse(input)),
      AdminUserIdentifierConflictError,
    );
    assert.equal(writes.length, 2);
  } finally {
    shared.academiaPrisma = previous.client;
    shared.academiaPrismaSchema = previous.schema;
  }
});
