import { z } from "zod";
import { adminUserCreateSchema } from "../validation";
import {
  type ImportField,
  type ImportMatch,
  type ImportValues,
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
  type UserImportCorrection,
  UserImportError,
  type UserImportReport,
  type UserImportRow,
  type UserImportUpdate,
} from "./contracts";

export const userImportValuesSchema = adminUserCreateSchema.pick({
  email: true,
  cpf: true,
  username: true,
  fullName: true,
});
export const normalizeImportKey = (value: string) =>
  value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
const headerKey = (value: string) =>
  normalizeImportKey(value).replace(/[\s_-]/g, "");

export function parseUserImportUpdates(
  value: FormDataEntryValue | null,
): UserImportUpdate[] {
  try {
    if (typeof value !== "string" || value.length > 64 * 1024)
      throw new Error();
    return z
      .array(
        z
          .object({
            line: z
              .number()
              .int()
              .min(2)
              .max(USER_IMPORT_LIMITS.rows + 1),
            targetId: z.number().int().positive(),
          })
          .strict(),
      )
      .max(USER_IMPORT_LIMITS.rows)
      .refine(
        (rows) =>
          new Set(rows.map((r) => r.line)).size === rows.length &&
          new Set(rows.map((r) => r.targetId)).size === rows.length,
      )
      .parse(JSON.parse(value));
  } catch {
    throw new UserImportError(
      "A seleção de atualizações é inválida ou contém linhas ou cadastros repetidos.",
    );
  }
}

export function parseUserImportCreates(
  value: FormDataEntryValue | null,
): number[] {
  if (value === null) return [];
  try {
    if (typeof value !== "string" || value.length > 16 * 1024)
      throw new Error();
    return z
      .array(
        z
          .number()
          .int()
          .min(2)
          .max(USER_IMPORT_LIMITS.rows + 1),
      )
      .max(USER_IMPORT_LIMITS.rows)
      .refine((lines) => new Set(lines).size === lines.length)
      .parse(JSON.parse(value));
  } catch {
    throw new UserImportError(
      "A seleção de novos usuários é inválida. Reanalise a planilha.",
    );
  }
}

export function parseUserImportCorrections(
  value: FormDataEntryValue | null,
): UserImportCorrection[] {
  if (value === null) return [];
  if (
    typeof value !== "string" ||
    new TextEncoder().encode(value).length > USER_IMPORT_LIMITS.correctionsBytes
  ) {
    throw new UserImportError(
      "As correções ultrapassam o limite permitido. Reduza o lote e tente novamente.",
    );
  }
  const text = z.string().max(1024);
  const correctionSchema = z
    .array(
      z
        .object({
          line: z
            .number()
            .int()
            .min(2)
            .max(USER_IMPORT_LIMITS.rows + 1),
          values: z
            .object({ email: text, cpf: text, username: text, fullName: text })
            .strict(),
        })
        .strict(),
    )
    .max(USER_IMPORT_LIMITS.rows)
    .refine(
      (rows) => new Set(rows.map((row) => row.line)).size === rows.length,
    );
  try {
    return correctionSchema.parse(JSON.parse(value));
  } catch {
    throw new UserImportError(
      "As correções são inválidas. Confira os campos e tente novamente.",
    );
  }
}

export function parseUserImportMatrix(
  matrix: unknown[][],
  corrections: UserImportCorrection[] = [],
): UserImportRow[] {
  if (!matrix.length)
    throw new UserImportError(
      "A planilha está vazia. Use o modelo e preencha os usuários a partir da linha 2.",
    );
  if (matrix.length > USER_IMPORT_LIMITS.rows + 1)
    throw new UserImportError(
      "A planilha deve ter no máximo 1.000 linhas de usuários.",
    );
  const header = matrix[0].map((cell) => headerKey(String(cell ?? "")));
  const positions = new Map<ImportField, number>();
  for (const column of USER_IMPORT_COLUMNS) {
    const found = header.flatMap((value, index) =>
      value === headerKey(column.label) ? [index] : [],
    );
    if (found.length !== 1)
      throw new UserImportError(
        `A coluna “${column.label}” deve aparecer uma única vez na primeira linha. Baixe o modelo atualizado.`,
      );
    positions.set(column.key, found[0]);
  }
  if (
    header.some(
      (value, index) => value && ![...positions.values()].includes(index),
    )
  ) {
    throw new UserImportError(
      "A planilha contém colunas não reconhecidas. Use apenas E-mail, CPF, Usuário e Nome completo.",
    );
  }
  const rows: UserImportRow[] = [];
  const remainingCorrections = new Map(
    corrections.map((correction) => [correction.line, correction.values]),
  );
  for (let index = 1; index < matrix.length; index++) {
    let cells = matrix[index];
    if (
      cells.every(
        (cell) =>
          cell === null || cell === undefined || String(cell).trim() === "",
      )
    )
      continue;
    const correction = remainingCorrections.get(index + 1);
    if (correction) {
      cells = [...cells];
      for (const column of USER_IMPORT_COLUMNS)
        cells[positions.get(column.key)!] = correction[column.key];
      remainingCorrections.delete(index + 1);
    }
    const row: UserImportRow = {
      line: index + 1,
      values: { email: "", cpf: "", username: "", fullName: "" },
      issues: [],
      matches: [],
      matchCount: 0,
      status: "ready",
    };
    for (const column of USER_IMPORT_COLUMNS) {
      const cell = cells[positions.get(column.key) ?? -1];
      if (
        cell !== null &&
        cell !== undefined &&
        typeof cell !== "string" &&
        typeof cell !== "number"
      ) {
        row.issues.push({
          field: column.key,
          message: `${column.label}: use texto, sem datas ou valores lógicos.`,
        });
      }
      const value =
        cell === null || cell === undefined ? "" : String(cell).trim();
      row.values[column.key] = value.slice(0, 1024);
      if (value.length > 1024)
        row.issues.push({
          field: column.key,
          message: `${column.label}: o conteúdo da célula é longo demais.`,
        });
      if (
        column.key === "cpf" &&
        typeof cell === "number" &&
        (!Number.isSafeInteger(cell) || String(cell).length !== 11)
      ) {
        row.issues.push({
          field: "cpf",
          message:
            "CPF: o Excel pode ter removido zeros à esquerda. Formate como texto e informe os 11 dígitos.",
        });
      }
    }
    if (
      cells.some(
        (value, i) =>
          value !== null &&
          value !== undefined &&
          String(value).trim() &&
          ![...positions.values()].includes(i),
      )
    ) {
      row.issues.push({
        field: "row",
        message:
          "Há dados fora das quatro colunas do modelo. Remova-os para conferir esta linha.",
      });
    }
    const parsed = userImportValuesSchema.safeParse(row.values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        row.issues.push({
          field: issue.path[0] as ImportField,
          message: issue.message,
        });
    } else {
      row.values = { ...row.values, ...parsed.data } as ImportValues;
    }
    rows.push(row);
  }
  if (remainingCorrections.size)
    throw new UserImportError(
      "Uma das linhas corrigidas não existe no arquivo original. Selecione o arquivo novamente.",
    );
  if (!rows.length)
    throw new UserImportError(
      "Nenhum usuário preenchido. Inclua os dados a partir da linha 2 e envie novamente.",
    );
  // Every occurrence is marked, including the first, so no arbitrary row wins.
  for (const field of ["email", "cpf", "username"] as const) {
    const seen = new Map<string, UserImportRow[]>();
    for (const row of rows) {
      const value =
        field === "cpf"
          ? row.values.cpf.replace(/\D/g, "")
          : normalizeImportKey(row.values[field]);
      if (value) seen.set(value, [...(seen.get(value) ?? []), row]);
    }
    for (const repeated of seen.values()) {
      if (repeated.length < 2) continue;
      const label = USER_IMPORT_COLUMNS.find(
        (column) => column.key === field,
      )?.label;
      const lines = repeated
        .map((row) => row.line)
        .slice(0, 8)
        .join(", ");
      for (const row of repeated)
        row.issues.push({
          field,
          message: `${label} repetido na própria planilha (linhas ${lines}${repeated.length > 8 ? ", …" : ""}). Mantenha uma única ocorrência.`,
        });
    }
  }
  return rows;
}

export function buildUserImportReport(
  fileName: string,
  rows: UserImportRow[],
  matches: Map<number, ImportMatch[]>,
): UserImportReport {
  const report: UserImportReport = {
    fileName,
    analyzedAt: new Date().toISOString(),
    totals: { total: rows.length, ready: 0, existing: 0, invalid: 0 },
    rows: [],
  };
  for (const row of rows) {
    const found = matches.get(row.line) ?? [];
    const status = found.length
      ? "existing"
      : row.issues.length
        ? "invalid"
        : "ready";
    report.rows.push({
      ...row,
      status,
      matches: found.slice(0, 5),
      matchCount: found.length,
    });
    report.totals[status]++;
  }
  return report;
}
