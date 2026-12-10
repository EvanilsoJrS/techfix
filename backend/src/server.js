import { createApp } from "./app.js"
import { createAuthInviter, createTokenVerifier } from "./auth/supabase.js"
import { readDashboard } from "./database/dashboard.js"
import { createInvitedUser, readUsers, updateUser } from "./database/users.js"
import { createClient, readClients, readEligibleClientUsers, updateClient } from "./database/clients.js"
import { createEquipment, readEquipment, updateEquipment } from "./database/equipment.js"
import { changeOrderStatus, openOrder, readOrderDiagnostics, readOrderHistory, readOrders, recordOrderDiagnostic } from "./database/orders.js"
import { decideOrderBudget, publishOrderBudget, readOrderBudget } from "./database/budgets.js"
import { createPiece, readInventory, recordStockMovement, updatePiece } from "./database/inventory.js"
import { readOrderParts, registerOrderPart } from "./database/order-parts.js"
import { createJiraSender } from "./integrations/jira.js"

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

const sendJiraTicket = createJiraSender(process.env)
const app = createApp({
  frontendOrigin,
  support: sendJiraTicket && {
    send: sendJiraTicket,
    async findOrder(id) {
      const database = await getDatabase()
      const [order] = await database.$queryRaw`
        SELECT numero_os AS number FROM techfix.ordens_servico WHERE id = ${id}
      `
      return order
    },
  },
  verifyToken: createTokenVerifier({
    url: supabaseUrl,
    key: process.env.SUPABASE_PUBLISHABLE_KEY?.trim(),
  }),
  findUser,
  readDashboard: async () => readDashboard(await getDatabase()),
  inventory: {
    read: async () => readInventory(await getDatabase()),
    create: async piece => createPiece(await getDatabase(), piece),
    update: async (id, piece) => updatePiece(await getDatabase(), id, piece),
    move: async (userId, movement) => recordStockMovement(await getDatabase(), userId, movement),
  },
  readUsers: async () => readUsers(await getDatabase()),
  createUser: async user => createInvitedUser(await getDatabase(), invite, user),
  updateUser: async (actorId, targetId, changes) => updateUser(await getDatabase(), actorId, targetId, changes),
  clients: {
    read: async administrator => readClients(await getDatabase(), administrator),
    eligible: async () => readEligibleClientUsers(await getDatabase()),
    create: async data => createClient(await getDatabase(), data),
    update: async (id, data) => updateClient(await getDatabase(), id, data),
  },
  equipment: {
    read: async userId => readEquipment(await getDatabase(), userId),
    create: async data => createEquipment(await getDatabase(), data),
    update: async (id, data) => updateEquipment(await getDatabase(), id, data),
  },
  orders: {
    read: async userId => readOrders(await getDatabase(), userId),
    create: async (userId, equipmentId, description) => openOrder(await getDatabase(), userId, equipmentId, description),
    changeStatus: async (...args) => changeOrderStatus(await getDatabase(), ...args),
    diagnostics: async orderId => readOrderDiagnostics(await getDatabase(), orderId),
    recordDiagnostic: async (...args) => recordOrderDiagnostic(await getDatabase(), ...args),
    history: async (orderId, userId) => readOrderHistory(await getDatabase(), orderId, userId),
    parts: async orderId => readOrderParts(await getDatabase(), orderId),
    registerPart: async (...args) => registerOrderPart(await getDatabase(), ...args),
  },
  budgets: {
    read: async (...args) => readOrderBudget(await getDatabase(), ...args),
    publish: async (...args) => publishOrderBudget(await getDatabase(), ...args),
    decide: async (...args) => decideOrderBudget(await getDatabase(), ...args),
  },
})

const port = Number(process.env.PORT ?? 3000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("Defina PORT como um número inteiro entre 1 e 65535.")
  process.exitCode = 1
} else {
  const host = process.env.HOST || "127.0.0.1"
  app.listen(port, host, (error) => {
    if (error) {
      console.error("Falha ao iniciar a API TechFix:", error.message)
      process.exitCode = 1
      return
    }

    console.log(`API TechFix disponível em http://${host}:${port}`)
  })
}
