import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import readXlsxFile from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";
import {
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
} from "../../lib/admin/users/import/contracts";
import { validateUserImportFile } from "../../lib/admin/users/import/file";
import {
  buildUserImportReport,
  parseUserImportCorrections,
  parseUserImportMatrix,
} from "../../lib/admin/users/import/model";
import { getUserImportUpdateTarget } from "../../lib/admin/users/import/review";
import {
  createUserImportTemplate,
  readUserImportWorkbook,
} from "../../lib/admin/users/import/workbook";

const header = USER_IMPORT_COLUMNS.map((column) => column.label);
const person = ["pessoa@example.com", "", "pessoa.teste", "Pessoa de Teste"];

test("correções preservam linhas e tipos originais e recalculam duplicidades em todo o lote", () => {
  const matrix = [
    header,
    person,
    [],
    [...person],
    ["outra@example.com", true, "outra", "Outra Pessoa"],
  ];
  const original = structuredClone(matrix);
  const values = {
    email: "corrigida@example.com",
    cpf: "01234567890",
    username: "corrigida",
    fullName: "Pessoa Corrigida",
  };
  const corrections = parseUserImportCorrections(
    JSON.stringify([{ line: 4, values }]),
  );
  const rows = parseUserImportMatrix(matrix, corrections);
  assert.deepEqual(
    rows.map((row) => row.line),
    [2, 4, 5],
  );
  assert.equal(rows[0].issues.length, 0);
  assert.equal(rows[1].issues.length, 0);
  assert.equal(rows[1].values.cpf, "01234567890");
  assert.ok(
    rows[2].issues.some((issue) => /valores lógicos/.test(issue.message)),
  );
  assert.deepEqual(matrix, original);
  assert.throws(
    () => parseUserImportMatrix(matrix, [{ line: 3, values }]),
    /não existe/,
  );
  assert.throws(
    () => parseUserImportMatrix(matrix, [{ line: 99, values }]),
    /não existe/,
  );
  for (const payload of [
    "{",
    JSON.stringify([...corrections, ...corrections]),
    JSON.stringify([{ line: 1, values }]),
    JSON.stringify([{ line: 2, values: { ...values, admin: true } }]),
  ])
    assert.throws(() => parseUserImportCorrections(payload), /inválidas/);
  assert.deepEqual(parseUserImportCorrections(null), []);
});

test("marcação de atualização exige uma única conta e uma única linha sem inconsistências", () => {
  const [row] = buildUserImportReport(
    "usuarios.xlsx",
    parseUserImportMatrix([header, person]),
    new Map([[2, [{ id: 7, name: "Pessoa Existente", fields: ["username"] }]]]),
  ).rows;
  assert.equal(getUserImportUpdateTarget(row, [row]).target?.id, 7);
  const invalid = {
    ...row,
    issues: [{ field: "cpf" as const, message: "CPF inválido" }],
  };
  assert.equal(getUserImportUpdateTarget(invalid, [invalid]).target, null);
  const ambiguous = {
    ...row,
    matchCount: 2,
    matches: [
      ...row.matches,
      { id: 8, name: "Outra Pessoa", fields: ["email" as const] },
    ],
  };
  assert.equal(getUserImportUpdateTarget(ambiguous, [ambiguous]).target, null);
  assert.equal(
    getUserImportUpdateTarget(row, [row, { ...row, line: 3 }]).target,
    null,
  );
});

test("modelo separa três exemplos e instruções da aba de cadastro, mantendo as quatro colunas", async () => {
  const template = new Uint8Array(await createUserImportTemplate());
  assert.ok(template.length < USER_IMPORT_LIMITS.bytes);
  const sheets = await readXlsxFile(Buffer.from(template), { worker: false });
  assert.deepEqual(
    sheets.map((sheet) => sheet.sheet),
    ["Exemplos", "Usuarios"],
  );
  assert.deepEqual(sheets[0].data[0], header);
  const examples = sheets[0].data.slice(1, 4);
  assert.equal(examples.length, 3);
  assert.equal(examples[0][1], "529.982.247-25");
  assert.equal(examples[1][1], null);
  assert.equal(examples[2][1], "01234567890");
  assert.equal(
    parseUserImportMatrix([header, ...examples]).every(
      (row) => !row.issues.length,
    ),
    true,
  );
  assert.deepEqual(sheets[1].data, [header]);
  await assert.rejects(
    readUserImportWorkbook(template),
    /Nenhum usuário preenchido/,
  );
  const filled = await writeXlsxFile(
    [sheets[0], { sheet: "Usuarios", data: [header, person] }],
    { worker: false },
  ).toArrayBuffer();
  const imported = await readUserImportWorkbook(new Uint8Array(filled));
  assert.equal(imported.length, 1);
  assert.equal(imported[0].values.email, person[0]);
});

test("xlsx real preserva CPF com zero à esquerda e a linha original após linha vazia", async () => {
  const data = await writeXlsxFile(
    [
      header,
      [],
      ["pessoa@example.com", "012.345.678-90", "pessoa", "Pessoa de Teste"],
    ],
    { sheet: "Usuarios" },
    { worker: false },
  ).toArrayBuffer();
  const rows = await readUserImportWorkbook(new Uint8Array(data));
  assert.equal(rows[0].values.cpf, "012.345.678-90");
  assert.equal(rows[0].line, 3);
});

test("colunas fora de ordem funcionam; ausentes, repetidas e desconhecidas são rejeitadas", () => {
  assert.equal(
    parseUserImportMatrix([
      ["Nome completo", "Usuario", "CPF", "Email"],
      ["Pessoa de Teste", "pessoa", "", "pessoa@example.com"],
    ])[0].values.username,
    "pessoa",
  );
  for (const titles of [
    ["E-mail", "CPF", "Nome completo"],
    [...header, "CPF"],
    [...header, "Senha"],
  ])
    assert.throws(() => parseUserImportMatrix([titles, person]));
});

test("inconsistências são individuais e CPF é opcional", () => {
  const rows = parseUserImportMatrix([
    header,
    person,
    ["email-invalido", "123", "", "Pessoa"],
    ["outra@example.com", 1234567890, "outra", "Outra Pessoa"],
  ]);
  assert.equal(rows[0].issues.length, 0);
  assert.deepEqual(
    new Set(rows[1].issues.map((issue) => issue.field)),
    new Set(["email", "cpf", "username", "fullName"]),
  );
  assert.ok(
    rows[2].issues.some((issue) => /zeros à esquerda/.test(issue.message)),
  );
});

test("todos os envolvidos em duplicidade na planilha são sinalizados", () => {
  const rows = parseUserImportMatrix([
    header,
    ["Pessoa@example.com", "529.982.247-25", "José", "Pessoa de Teste"],
    ["pessoa@example.com", "52998224725", "jose", "Outra Pessoa"],
  ]);
  for (const row of rows)
    for (const field of ["email", "cpf", "username"])
      assert.ok(
        row.issues.some(
          (issue) => issue.field === field && /repetido/.test(issue.message),
        ),
      );
});

test("relatório separa novos, existentes e inconsistentes sem confundir análise com cadastro", () => {
  const rows = parseUserImportMatrix([
    header,
    person,
    ["existente@example.com", "", "existente", "Pessoa Existente"],
    ["invalido", "", "ruim", "Pessoa Incompleta"],
  ]);
  const report = buildUserImportReport(
    "usuarios.xlsx",
    rows,
    new Map([[3, [{ id: 7, name: "Pessoa Existente", fields: ["email"] }]]]),
  );
  assert.deepEqual(report.totals, {
    total: 3,
    ready: 1,
    existing: 1,
    invalid: 1,
  });
  assert.equal(report.rows[1].matchCount, 1);
});

test("limites, arquivos adulterados, planilhas vazias e conteúdo descomprimido são validados", async () => {
  assert.doesNotThrow(() =>
    validateUserImportFile({ name: "dados.xlsx", size: 20 * 1024 * 1024 }),
  );
  assert.throws(() => validateUserImportFile({ name: "dados.csv", size: 200 }));
  assert.throws(() =>
    validateUserImportFile({
      name: "dados.xlsx",
      size: USER_IMPORT_LIMITS.bytes + 1,
    }),
  );
  assert.throws(() =>
    parseUserImportMatrix([
      header,
      ...Array.from({ length: 1001 }, () => person),
    ]),
  );
  await assert.rejects(readUserImportWorkbook(strToU8("isto não é excel")));
  const bomb = zipSync({
    "xl/worksheets/sheet1.xml": new Uint8Array(
      USER_IMPORT_LIMITS.expandedBytes + 1,
    ),
  });
  await assert.rejects(readUserImportWorkbook(bomb), /complexa demais/);
  const formula = await writeXlsxFile(
    [
      header,
      [{ type: "Formula", value: '"pessoa@example.com"' }, ...person.slice(1)],
    ],
    { sheet: "Usuarios" },
    { worker: false },
  ).toArrayBuffer();
  await assert.rejects(
    readUserImportWorkbook(new Uint8Array(formula)),
    /fórmulas/,
  );
});
