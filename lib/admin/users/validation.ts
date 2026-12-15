import { z } from "zod";
import { newPasswordSchema } from "@/lib/auth/validation";

export const adminUserUpdateSchema = z.object({
  email: z
    .string()
    .trim()
    .max(255, "O e-mail deve ter no máximo 255 caracteres.")
    .refine(
      (value) => !value || z.email().safeParse(value).success,
      "Informe um e-mail válido.",
    ),
  firstName: z
    .string()
    .trim()
    .max(50, "O nome deve ter no máximo 50 caracteres."),
  gender: z.enum(["male", "female"]),
  isActive: z.boolean(),
  isAdmin: z.boolean(),
  lastName: z
    .string()
    .trim()
    .max(50, "O sobrenome deve ter no máximo 50 caracteres."),
  rca: z.string().trim().max(32, "O RCA deve ter no máximo 32 caracteres."),
  username: z
    .string()
    .trim()
    .min(1, "Informe o nome de usuário.")
    .max(255, "O nome de usuário deve ter no máximo 255 caracteres."),
});

export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;

export const adminUserPasswordResetSchema = z.object({
  mustChangePassword: z.boolean(),
  password: newPasswordSchema,
});

export type AdminUserPasswordResetInput = z.infer<
  typeof adminUserPasswordResetSchema
>;

export const adminUserCreateSchema = adminUserUpdateSchema
  .omit({
    firstName: true,
    lastName: true,
  })
  .extend({
    email: z.string().trim().email("Informe um e-mail válido.").max(255),
    fullName: z
      .string()
      .trim()
      .min(1, "Informe o nome completo.")
      .refine((value) => {
        const [first, ...rest] = value.split(/\s+/);
        return (
          Boolean(rest.length) &&
          first.length <= 50 &&
          rest.join(" ").length <= 50
        );
      }, "Informe nome e sobrenome, com até 50 caracteres em cada parte."),
    cpf: z
      .string()
      .trim()
      .refine(
        (value) =>
          !value ||
          /^\d{11}$/.test(value) ||
          /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(value),
        "Informe um CPF com 11 dígitos.",
      )
      .refine((value) => !value || isValidCpf(value), "Informe um CPF válido.")
      .optional(),
    gender: z.enum(["male", "female"]),
    rca: z
      .string()
      .trim()
      .min(1, "Informe o RCA.")
      .max(32, "O RCA deve ter no máximo 32 caracteres."),
  });

export type AdminUserCreateInput = z.infer<typeof adminUserCreateSchema>;

function isValidCpf(value: string) {
  const digits = value.replace(/\D/g, "");
  if (/^(\d)\1{10}$/.test(digits)) return false;
  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i++)
      sum += Number(digits[i]) * (length + 1 - i);
    const digit = ((sum * 10) % 11) % 10;
    if (digit !== Number(digits[length])) return false;
  }
  return true;
}
