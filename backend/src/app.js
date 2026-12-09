import express from "express"
import { requireActiveProfile } from "./auth/profile.js"
import { inviteUserRoute, updateUserRoute, usersRoute } from "./routes/users.js"

export function createApp({ frontendOrigin, verifyToken, findUser, readUsers, createUser, updateUser }) {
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

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" })
  })

  const authenticate = requireActiveProfile({ verifyToken, findUser })
  app.get("/me", authenticate, (_request, response) => response.json(response.locals.profile))
  app.get("/users", authenticate, usersRoute(readUsers))
  const userBody = express.json({ limit: "8kb" })
  app.post("/users", authenticate, userBody, inviteUserRoute(createUser))
  app.patch("/users/:id", authenticate, userBody, updateUserRoute(updateUser))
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
