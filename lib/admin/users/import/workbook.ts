import "server-only";
import { strFromU8, unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";
import writeXlsxFile, { type Row } from "write-excel-file/node";
import {
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
  type UserImportCorrection,
  UserImportError,
} from "./contracts";
import { parseUserImportMatrix } from "./model";

export async function readUserImportWorkbook(
  buffer: Uint8Array,
  corrections: UserImportCorrection[] = [],
) {
  if (
    !buffer.length ||
    buffer.length > USER_IMPORT_LIMITS.bytes ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b
  )
    throw new UserImportError(
      "O conteúdo não é uma planilha Excel válida. Baixe o modelo e tente novamente.",
    );
  let total = 0;
  let entries = 0;
  try {
    unzipSync(buffer, {
      filter: (entry) => {
        total += entry.originalSize;
        entries++;
        if (total > USER_IMPORT_LIMITS.expandedBytes || entries > 256)
          throw new UserImportError(
            "A planilha é complexa demais. Use o modelo, sem imagens, e no máximo 1.000 usuários.",
          );
        if (/vbaProject\.bin$/i.test(entry.name))
          throw new UserImportError("Use um arquivo .xlsx sem macros.");
        return false;
      },
    });
    const worksheets = unzipSync(buffer, {
      filter: (entry) => /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name),
    });
    for (const data of Object.values(worksheets)) {
      const xml = strFromU8(data);
      if (/<(?:\w+:)?f(?:\s|>)/.test(xml)) {
        throw new UserImportError(
          "A planilha contém fórmulas. Substitua-as pelos valores antes de analisar.",
        );
      }
      // Bound coordinates before the reader allocates its rectangular matrix.
      // A tiny XML can otherwise declare an enormous, mostly empty sheet.
      const coordinates = xml.matchAll(
        /\b(?:r|ref)\s*=\s*["']([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?["']/g,
      );
      for (const coordinate of coordinates) {
        for (const [column, row] of [
          [coordinate[1], coordinate[2]],
          [coordinate[3], coordinate[4]],
        ]) {
          if (
            column &&
            row &&
            (column.length > 1 ||
              column > "D" ||
              Number(row) > USER_IMPORT_LIMITS.rows + 1)
          ) {
            throw new UserImportError(
              "A planilha ultrapassa as quatro colunas ou 1.000 linhas do modelo. Remova os dados ou a formatação excedente.",
            );
          }
        }
      }
      if (
        (xml.match(/<(?:\w+:)?row(?:\s|>)/g)?.length ?? 0) >
        USER_IMPORT_LIMITS.rows + 1
      ) {
        throw new UserImportError(
          "A planilha deve ter no máximo 1.000 linhas de usuários.",
        );
      }
    }
    const data = await readSheet(Buffer.from(buffer), "Usuarios", {
      worker: false,
      trim: false,
    });
    return parseUserImportMatrix(data, corrections);
  } catch (error) {
    if (error instanceof UserImportError) throw error;
    throw new UserImportError(
      "Não foi possível ler a planilha. Use o modelo com a aba “Usuarios” e confira se o arquivo está íntegro.",
    );
  }
}

export async function createUserImportTemplate() {
  const header = USER_IMPORT_COLUMNS.map((column) => ({
    value: column.label,
    type: String,
    fontWeight: "bold" as const,
    textColor: "#FFFFFF",
    backgroundColor: "#880078",
    height: 28,
  }));
  const columns = [{ width: 36 }, { width: 20 }, { width: 28 }, { width: 48 }];
  const examples = [
    ["ana.silva@example.com", "529.982.247-25", "ana.silva", "Ana Silva"],
    ["bruno.costa@example.com", "", "bruno.costa", "Bruno Costa"],
    ["carla.souza@example.com", "01234567890", "carla.souza", "Carla Souza"],
  ].map((row) => row.map((value) => ({ value, type: String, format: "@" })));
  const notes = [
    "Os exemplos são fictícios. Preencha somente a aba Usuarios.",
    "Casos acima: CPF com pontuação, sem CPF e CPF com zero à esquerda.",
    "E-mail, Usuário e Nome completo são obrigatórios. Informe nome e sobrenome.",
    "CPF é opcional. Quando preenchido, informe 11 dígitos, com ou sem pontuação. Mantenha o formato Texto.",
    "Uma pessoa por linha, a partir da linha 2. Não altere os títulos e não use fórmulas.",
    "Limites: até 1.000 usuários e 20 MB. A análise sinaliza dados inválidos e usuários já cadastrados.",
  ].map(
    (value): Row => [
      {
        value,
        type: String,
        columnSpan: 4,
        wrap: true,
        height: 26,
        fontSize: 11,
      },
    ],
  );
  // Empty cells styled as text retain leading zeros when the user fills the template.
  const blanks = Array.from({ length: USER_IMPORT_LIMITS.rows }, () =>
    USER_IMPORT_COLUMNS.map(() => ({ value: "", type: String, format: "@" })),
  );
  return writeXlsxFile(
    [
      {
        sheet: "Exemplos",
        data: [header, ...examples, [], ...notes],
        columns,
        stickyRowsCount: 1,
      },
      {
        sheet: "Usuarios",
        data: [header, ...blanks],
        columns,
        stickyRowsCount: 1,
      },
    ],
    { worker: false },
  ).toArrayBuffer();
}
