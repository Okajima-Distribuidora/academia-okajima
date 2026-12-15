import "server-only";
import { randomInt } from "node:crypto";

export function createInitialPassword(cpf = "") {
  const digits = cpf.replace(/\D/g, "");
  return digits
    ? digits.slice(0, 3) + digits.slice(-3)
    : String(randomInt(0, 1_000_000)).padStart(6, "0");
}
