import "server-only";
import { type Kysely, sql } from "kysely";
import { getDb } from "@/lib/db";
import type { Database } from "@/lib/db/types";
import { getAdminUserDisplayName } from "../display";
import type { ImportField, ImportMatch, UserImportRow } from "./contracts";

interface Capabilities {
  userCpf: boolean;
  legacyCpf: boolean;
}
interface MatchRecord {
  line: number;
  id: number;
  first_name: string;
  last_name: string;
  username: string;
  email_match: number;
  username_match: number;
  cpf_match: number;
}

export async function readCapabilities(
  db: Kysely<Database>,
): Promise<Capabilities> {
  const result = await sql<{ TABLE_NAME: string; COLUMN_NAME: string }>`
    SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND
      ((TABLE_NAME = 'users' AND COLUMN_NAME = 'cpf') OR
       (TABLE_NAME = 'app_login' AND COLUMN_NAME IN ('CPF', 'CODIGORCA')))
  `.execute(db);
  return {
    userCpf: result.rows.some((row) => row.TABLE_NAME === "users"),
    legacyCpf:
      result.rows.filter((row) => row.TABLE_NAME === "app_login").length === 2,
  };
}

export async function findUserImportMatches(
  rows: UserImportRow[],
  db = getDb(),
  capabilities?: Capabilities,
): Promise<Map<number, ImportMatch[]>> {
  const available = capabilities ?? (await readCapabilities(db));
  const found = new Map<number, Map<number, ImportMatch>>();
  const collect = (records: MatchRecord[]) => {
    for (const record of records) {
      const fields: ImportField[] = [];
      if (record.email_match) fields.push("email");
      if (record.username_match) fields.push("username");
      if (record.cpf_match) fields.push("cpf");
      const rowMatches =
        found.get(record.line) ?? new Map<number, ImportMatch>();
      const previous = rowMatches.get(record.id);
      rowMatches.set(record.id, {
        id: record.id,
        name: getAdminUserDisplayName(record),
        fields: [...new Set([...(previous?.fields ?? []), ...fields])],
      });
      found.set(record.line, rowMatches);
    }
  };
  // Compare on the server using MySQL collation, including accent/case aliases.
  // Chunking bounds SQL size; these queries never write or select passwords.
  for (let offset = 0; offset < rows.length; offset += 100) {
    const source = sql.join(
      rows.slice(offset, offset + 100).map(
        (row) => sql`
      SELECT ${row.line} AS line,
        CAST(${row.values.email} AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS email,
        CAST(${row.values.username} AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS username,
        CAST(${row.values.cpf.replace(/\D/g, "")} AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS cpf
    `,
      ),
      sql` UNION ALL `,
    );
    const cpfMatch = available.userCpf
      ? sql`(i.cpf <> '' AND u.cpf = i.cpf)`
      : sql`0`;
    const matches = await sql<MatchRecord>`
      SELECT i.line, u.id, u.first_name, u.last_name, u.username,
        (i.email <> '' AND (u.email = i.email OR u.codigorca = i.email)) AS email_match,
        (i.username <> '' AND u.username = i.username) AS username_match,
        ${cpfMatch} AS cpf_match
      FROM (${source}) i
      JOIN users u ON
        (i.email <> '' AND (u.email = i.email OR u.codigorca = i.email)) OR
        (i.username <> '' AND u.username = i.username) OR ${cpfMatch}
      ORDER BY i.line, u.id
    `.execute(db);
    collect(matches.rows);
    if (available.legacyCpf) {
      const legacy = await sql<MatchRecord>`
        SELECT i.line, u.id, u.first_name, u.last_name, u.username,
          0 AS email_match, 0 AS username_match, 1 AS cpf_match
        FROM (${source}) i
        JOIN app_login a ON i.cpf <> '' AND
          REPLACE(REPLACE(REPLACE(TRIM(a.CPF), '.', ''), '-', ''), ' ', '') = i.cpf
        JOIN users u ON TRIM(u.codigorca) REGEXP '^[0-9]+$' AND
          CAST(TRIM(u.codigorca) AS UNSIGNED) = a.CODIGORCA
        ORDER BY i.line, u.id
      `.execute(db);
      collect(legacy.rows);
    }
  }
  return new Map(
    [...found].map(([line, matches]) => [line, [...matches.values()]]),
  );
}
