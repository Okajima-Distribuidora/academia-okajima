import "server-only";
import { PasswordUtils } from "@/lib/auth/password";
import { getDb } from "@/lib/db";
import { createInitialPassword } from "../initial-password";
import {
  type UserImportApplied,
  UserImportConflictError,
  type UserImportCreated,
  UserImportError,
  type UserImportRow,
  type UserImportUpdate,
} from "./contracts";
import { buildUserImportReport } from "./model";
import { findUserImportMatches, readCapabilities } from "./repository";
import { getUserImportUpdateTarget } from "./review";

export function applyUserImportFile(
  rows: UserImportRow[],
  updates: UserImportUpdate[],
  db = getDb(),
  capabilities?: { userCpf: boolean; legacyCpf: boolean },
): Promise<UserImportApplied> {
  // New accounts are a server decision. An omitted or stale browser plan must never skip valid new rows.
  const selected = new Set(updates.map((update) => update.line));
  const creates = rows
    .filter((row) => !row.issues.length && !selected.has(row.line))
    .map((row) => row.line);
  return applyUserImportBatch(rows, { updates, creates }, db, capabilities);
}

export async function applyUserImportBatch(
  rows: UserImportRow[],
  batch: { updates: UserImportUpdate[]; creates: number[] },
  db = getDb(),
  capabilities?: { userCpf: boolean; legacyCpf: boolean },
): Promise<UserImportApplied> {
  const { updates, creates } = batch;
  if (
    new Set(updates.map((u) => u.line)).size !== updates.length ||
    new Set(updates.map((u) => u.targetId)).size !== updates.length ||
    new Set(creates).size !== creates.length ||
    creates.some((line) => updates.some((u) => u.line === line))
  )
    throw new UserImportError(
      "A seleção contém linhas ou cadastros repetidos. Reanalise a planilha.",
    );
  const empty = (): UserImportApplied => ({
    created: 0,
    createdUsers: [],
    updated: 0,
    unchanged: 0,
    ignored: rows.length,
  });
  if (!updates.length && !creates.length) return empty();
  for (const line of creates) {
    const row = rows.find((r) => r.line === line);
    if (!row || row.issues.length)
      throw new UserImportConflictError(
        `A linha ${line} tem inconsistências ou não existe no arquivo. Reanalise a planilha.`,
      );
  }
  const available = capabilities ?? (await readCapabilities(db));
  const preliminary = buildUserImportReport(
    "",
    rows,
    await findUserImportMatches(rows, db, available),
  );
  const candidates = preliminary.rows.filter(
    (row) => creates.includes(row.line) && row.status === "ready",
  );
  if (!updates.length && !candidates.length) return empty();
  if (!available.userCpf)
    throw new UserImportConflictError(
      "O banco ainda precisa da atualização de estrutura para armazenar CPF. Nenhum cadastro foi alterado.",
    );
  // Prepare expensive password hashes before taking database locks. Never reuse an existing account's password.
  const preparationStarted = Date.now();
  const prepared = new Map<
    number,
    { temporaryPassword: string; hash: string }
  >();
  for (const row of candidates) {
    const temporaryPassword = createInitialPassword(row.values.cpf);
    const hash = await PasswordUtils.hashPassword(temporaryPassword);
    if (Date.now() - preparationStarted > 240_000)
      throw new UserImportError(
        "A preparação das senhas excedeu o tempo disponível. Divida a planilha em arquivos menores e tente novamente. Nenhum cadastro foi alterado.",
      );
    prepared.set(row.line, { temporaryPassword, hash });
  }
  return db
    .transaction()
    .setIsolationLevel("serializable")
    .execute(async (trx) => {
      const current = updates.length
        ? await trx
            .selectFrom("users")
            .select([
              "id",
              "email",
              "username",
              "cpf",
              "first_name",
              "last_name",
            ])
            .where(
              "id",
              "in",
              updates.map((u) => u.targetId),
            )
            .orderBy("id")
            .forUpdate()
            .execute()
        : [];
      // Recheck identities and lock their ranges. Concurrent changes cannot turn a new row into an overwrite.
      const report = buildUserImportReport(
        "",
        rows,
        await findUserImportMatches(rows, trx, available),
      );
      const selected = updates
        .map((update) => {
          const row = report.rows.find((r) => r.line === update.line);
          const target =
            row && getUserImportUpdateTarget(row, report.rows).target;
          const user = current.find((u) => u.id === update.targetId);
          if (!row || !target || target.id !== update.targetId || !user)
            throw new UserImportConflictError(
              `A linha ${update.line} mudou, tem inconsistências ou não identifica uma única conta. Reanalise e confirme novamente. Nenhum cadastro foi alterado.`,
            );
          return { row, user };
        })
        .sort((a, b) => a.user.id - b.user.id);
      const newRows = report.rows.filter(
        (row) => creates.includes(row.line) && row.status === "ready",
      );
      if (newRows.some((row) => !prepared.has(row.line)))
        throw new UserImportConflictError(
          "Os cadastros mudaram durante a conferência. Reanalise a planilha. Nenhum cadastro foi alterado.",
        );
      const createdUsers: UserImportCreated[] = [];
      const now = new Date();
      for (const row of newRows) {
        const credentials = prepared.get(row.line)!;
        const [firstName, ...rest] = row.values.fullName.split(/\s+/);
        const inserted = await trx
          .insertInto("users")
          .values({
            username: row.values.username,
            email: row.values.email,
            cpf: row.values.cpf.replace(/\D/g, "") || null,
            first_name: firstName,
            last_name: rest.join(" "),
            codigorca: "",
            active: 1,
            admin: 0,
            two_factor: 0,
            must_change_password: 0,
            password: credentials.hash,
            time: Math.floor(now.getTime() / 1000),
            registered: `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`,
          })
          .executeTakeFirstOrThrow();
        createdUsers.push({
          id: Number(inserted.insertId),
          line: row.line,
          fullName: row.values.fullName,
          username: row.values.username,
          email: row.values.email,
          temporaryPassword: credentials.temporaryPassword,
        });
      }
      let updated = 0,
        unchanged = 0;
      for (const { row, user } of selected) {
        const [firstName, ...rest] = row.values.fullName.split(/\s+/);
        const values = {
          email: row.values.email,
          username: row.values.username,
          cpf: row.values.cpf.replace(/\D/g, "") || null,
          first_name: firstName,
          last_name: rest.join(" "),
        };
        if (
          user.email === values.email &&
          user.username === values.username &&
          user.cpf === values.cpf &&
          user.first_name === values.first_name &&
          user.last_name === values.last_name
        ) {
          unchanged++;
          continue;
        }
        await trx
          .updateTable("users")
          .set(values)
          .where("id", "=", user.id)
          .executeTakeFirstOrThrow();
        updated++;
      }
      return {
        created: createdUsers.length,
        createdUsers,
        updated,
        unchanged,
        ignored: rows.length - selected.length - createdUsers.length,
      };
    });
}
