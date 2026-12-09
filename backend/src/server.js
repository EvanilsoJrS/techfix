import { createApp } from "./app.js"
import { createAuthInviter, createTokenVerifier } from "./auth/supabase.js"
import { createInvitedUser, readUsers, updateUser } from "./database/users.js"

let databasePromise
function getDatabase() {
  databasePromise ??= import("./database/client.js")
    .then(({ createDatabaseClient }) => createDatabaseClient())
    .catch(error => {
      databasePromise = undefined
      throw error
    })
  return databasePromise
}

async function findUser(authUserId) {
  const database = await getDatabase()
  return database.usuario.findUnique({
    where: { authUserId },
    select: { id: true, nome: true, email: true, perfil: true, ativo: true },
  })
}

const frontendOrigin = process.env.FRONTEND_ORIGIN?.trim().replace(/\/$/, "") || "http://localhost:5173"
const supabaseUrl = process.env.SUPABASE_URL?.trim()
const invite = createAuthInviter({
  url: supabaseUrl,
  secretKey: process.env.SUPABASE_SECRET_KEY?.trim(),
  redirectTo: frontendOrigin,
})

const app = createApp({
  frontendOrigin,
  verifyToken: createTokenVerifier({
    url: supabaseUrl,
    key: process.env.SUPABASE_PUBLISHABLE_KEY?.trim(),
  }),
  findUser,
  readUsers: async () => readUsers(await getDatabase()),
  createUser: async user => createInvitedUser(await getDatabase(), invite, user),
  updateUser: async (actorId, targetId, changes) => updateUser(await getDatabase(), actorId, targetId, changes),

})

const port = Number(process.env.PORT ?? 3000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("Defina PORT como um número inteiro entre 1 e 65535.")
  process.exitCode = 1
} else {
  const host = "127.0.0.1"
  app.listen(port, host, (error) => {
    if (error) {
      console.error("Falha ao iniciar a API TechFix:", error.message)
      process.exitCode = 1
      return
    }

    console.log(`API TechFix disponível em http://${host}:${port}`)
  })
}
