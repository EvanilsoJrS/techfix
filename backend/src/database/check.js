import { createDatabaseClient } from "./client.js"

if (!process.env.DATABASE_URL?.trim()) {
  console.error("Configure DATABASE_URL no arquivo backend/.env.")
  process.exitCode = 1
} else {
  let database
  try {
    database = createDatabaseClient()
    await database.usuario.findFirst({ select: { id: true } })
    console.log("Conexão OK. O Prisma conseguiu consultar techfix.usuarios.")
  } catch (error) {
    const code = /^[A-Z0-9_]+$/.test(error.code || "") ? ` (${error.code})` : ""
    console.error(`Falha na verificação do banco${code}. Confira a conexão e o acesso ao esquema techfix.`)
    process.exitCode = 1
  } finally {
    await database?.$disconnect()
  }
}
