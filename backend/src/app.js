import express from "express"
import { requireActiveProfile } from "./auth/profile.js"
import { dashboardRoute } from "./routes/dashboard.js"
import { inviteUserRoute, updateUserRoute, usersRoute } from "./routes/users.js"
import { listClientsRoute, saveClientRoute } from "./routes/clients.js"
import { listEquipmentRoute, saveEquipmentRoute } from "./routes/equipment.js"
import { changeOrderStatusRoute, listOrdersRoute, openOrderRoute, orderDiagnosticRoutes, orderHistoryRoute } from "./routes/orders.js"
import { budgetDecisionRoute, budgetRoutes } from "./routes/budgets.js"
import { inventoryListRoute, savePieceRoute, stockMovementRoute } from "./routes/inventory.js"
import { orderPartRoutes } from "./routes/order-parts.js"
import { createSupportTicketRoute } from "./routes/support.js"

export function createApp({ frontendOrigin, verifyToken, findUser, readDashboard, readUsers, createUser, updateUser, clients, equipment, orders, budgets, inventory, support }) {
  const app = express()
  app.disable("x-powered-by")

  app.use((request, response, next) => {
    const origin = request.get("Origin")
    response.vary("Origin")
    if (origin === frontendOrigin) {
      response.set("Access-Control-Allow-Origin", frontendOrigin)
    }
    if (request.method === "OPTIONS") {
      if (origin !== frontendOrigin) return response.sendStatus(403)
      return response.set({
        "Access-Control-Allow-Methods": "GET, POST, PATCH",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
      }).sendStatus(204)
    }
    next()
  })

  app.get("/", (_request, response) => {
    response.json({ sistema: "TechFix", mensagem: "API disponível" })
  })

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" })
  })

  const authenticate = requireActiveProfile({ verifyToken, findUser })
  app.get("/me", authenticate, (_request, response) => response.json(response.locals.profile))
  app.get("/dashboard", authenticate, dashboardRoute(readDashboard))
  app.get("/users", authenticate, usersRoute(readUsers))
  const userBody = express.json({ limit: "8kb" })
  app.post("/support/tickets", authenticate, express.json({ limit: "24kb" }), createSupportTicketRoute(support))
  app.post("/users", authenticate, userBody, inviteUserRoute(createUser))
  app.patch("/users/:id", authenticate, userBody, updateUserRoute(updateUser))
  app.get("/clients", authenticate, listClientsRoute(clients?.read))
  app.get("/clients/eligible-users", authenticate, listClientsRoute(clients?.eligible, true))
  app.post("/clients", authenticate, userBody, saveClientRoute(clients?.create, true))
  app.patch("/clients/:id", authenticate, userBody, saveClientRoute(clients?.update))
  app.get("/equipment", authenticate, listEquipmentRoute(equipment?.read))
  app.get("/me/equipment", authenticate, listEquipmentRoute(equipment?.read, true))
  app.post("/equipment", authenticate, userBody, saveEquipmentRoute(equipment?.create, true))
  app.patch("/equipment/:id", authenticate, userBody, saveEquipmentRoute(equipment?.update))
  app.get("/orders", authenticate, listOrdersRoute(orders?.read))
  app.get("/me/orders", authenticate, listOrdersRoute(orders?.read, true))
  app.post("/orders", authenticate, userBody, openOrderRoute(orders?.create))
  app.post("/orders/:id/status", authenticate, userBody, changeOrderStatusRoute(orders?.changeStatus))
  const diagnostics = orderDiagnosticRoutes(orders?.diagnostics, orders?.recordDiagnostic)
  app.get("/orders/:id/diagnostic", authenticate, diagnostics.list)
  app.post("/orders/:id/diagnostic", authenticate, express.json({ limit: "24kb" }), diagnostics.create)
  app.get("/orders/:id/history", authenticate, orderHistoryRoute(orders?.history))
  const orderParts = orderPartRoutes(orders?.parts, orders?.registerPart)
  app.get("/orders/:id/parts", authenticate, orderParts.read)
  app.post("/orders/:id/parts", authenticate, userBody, orderParts.register)
  const budget = budgetRoutes(budgets?.read, budgets?.publish)
  app.get("/orders/:id/budget", authenticate, budget.read)
  app.post("/orders/:id/budget", authenticate, express.json({ limit: "192kb" }), budget.publish)
  app.post("/orders/:id/budget/approve", authenticate, budgetDecisionRoute(budgets?.decide, true))
  app.post("/orders/:id/budget/reject", authenticate, budgetDecisionRoute(budgets?.decide, false))
  app.get("/inventory", authenticate, inventoryListRoute(inventory?.read))
  app.post("/inventory", authenticate, userBody, savePieceRoute(inventory?.create, true))
  app.patch("/inventory/:id", authenticate, userBody, savePieceRoute(inventory?.update))
  app.post("/inventory/movements", authenticate, userBody, stockMovementRoute(inventory?.move))

  app.use((_request, response) => {
    response.status(404).json({ error: "Rota não encontrada." })
  })
  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error)
    if (error.type === "entity.parse.failed") {
      return response.status(400).json({ error: "Corpo JSON inválido." })
    }
    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "Corpo da requisição muito grande." })
    }
    return response.status(500).json({ error: "Falha ao processar a requisição." })
  })
  return app
}
