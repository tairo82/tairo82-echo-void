import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // process.env вместо env(): генерация клиента при сборке не требует подключения к БД
    url: process.env.DATABASE_URL ?? "",
  },
});
