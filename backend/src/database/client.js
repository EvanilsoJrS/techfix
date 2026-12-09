import { PrismaPg } from "@prisma/adapter-pg"
import prismaPackage from "../generated/prisma/index.js"

const { PrismaClient } = prismaPackage

export function createDatabaseClient(connectionString = process.env.DATABASE_URL) {
  if (!connectionString?.trim()) {
    throw new Error("Configure DATABASE_URL no arquivo backend/.env.")
  }

  const adapter = new PrismaPg(
    { connectionString, connectionTimeoutMillis: 5000 },
    { schema: "techfix" },
  )
  return new PrismaClient({ adapter })
}
