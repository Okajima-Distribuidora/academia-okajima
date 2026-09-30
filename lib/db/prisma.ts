import "server-only";
import { createHash } from "node:crypto";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { databaseConfig } from "./config";

const shared = globalThis as typeof globalThis & {
  academiaPrisma?: PrismaClient;
  academiaPrismaSchema?: string;
};

// Hot reload preserves globalThis even after prisma generate changes the models.
const schemaFingerprint = createHash("sha256")
  .update(
    JSON.stringify(
      Object.entries(Prisma).filter(
        ([name]) => name === "ModelName" || name.endsWith("ScalarFieldEnum"),
      ),
    ),
  )
  .digest("hex");

export function getPrisma(): PrismaClient {
  if (
    shared.academiaPrisma &&
    shared.academiaPrismaSchema !== schemaFingerprint
  ) {
    void shared.academiaPrisma.$disconnect().catch(() => {
      console.warn("Não foi possível encerrar a conexão Prisma anterior.");
    });
    shared.academiaPrisma = undefined;
  }
  if (!shared.academiaPrisma) {
    const config = databaseConfig(process.env.DATABASE_URL);
    const adapter = new PrismaMariaDb({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      connectionLimit: config.connectionLimit,
    });

    shared.academiaPrisma = new PrismaClient({ adapter });
    shared.academiaPrismaSchema = schemaFingerprint;
  }

  return shared.academiaPrisma;
}
