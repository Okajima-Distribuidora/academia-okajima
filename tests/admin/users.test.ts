import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAdminUserDisplayName,
  getAdminUsersSearchWhere,
} from "../../lib/admin/users/display";

test("nomes reais substituem usernames e RCA sem aproveitar partes numéricas", () => {
  const cases = [
    ["7430", " Maria  Clara ", "dos Santos", "Maria Clara dos Santos"],
    ["igorf reitas", "Igor", "Freitas", "Igor Freitas"],
    ["7408", "7408", "Silva", "Silva"],
    ["7411", "José", "7411", "José"],
    ["7430", "7430", "7430", "Nome não informado"],
    ["teste2", "", "", "Nome não informado"],
    ["PAMELA", "", "", "PAMELA"],
    ["ana", "Ana-Maria", "D’Ávila", "Ana-Maria D’Ávila"],
    ["", "", "", "Nome não informado"],
  ];

  for (const [username, first_name, last_name, expected] of cases) {
    assert.equal(
      getAdminUserDisplayName({ username, first_name, last_name }),
      expected,
    );
  }
});

test("busca por nome completo combina termos e preserva zeros à esquerda do RCA", () => {
  assert.equal(getAdminUsersSearchWhere("   "), undefined);
  const fullName = getAdminUsersSearchWhere(" Maria   Santos ");
  assert.equal(fullName?.AND.length, 2);
  assert.deepEqual(fullName?.AND[0].OR[0], {
    first_name: { contains: "Maria" },
  });
  assert.deepEqual(fullName?.AND[1].OR[1], {
    last_name: { contains: "Santos" },
  });
  assert.deepEqual(getAdminUsersSearchWhere("007430")?.AND[0].OR[3], {
    codigorca: { contains: "007430" },
  });
});
