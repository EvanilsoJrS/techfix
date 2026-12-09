const roles = new Map([
  ["ADMINISTRADOR", "administrator"],
  ["TECNICO", "technician"],
  ["CLIENTE", "client"],
])

export function profileRole(value) {
  return roles.get(value)
}

export function requireActiveProfile({ verifyToken, findUser }) {
  return async function authenticate(request, response, next) {
    response.set("Cache-Control", "no-store")
    const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(request.get("Authorization") || "")?.[1]

    try {
      const authUserId = token ? await verifyToken(token) : null
      if (!authUserId) {
        return response.set("WWW-Authenticate", "Bearer")
          .status(401).json({ error: "Token de acesso ausente ou inválido." })
      }

      const user = await findUser(authUserId)
      const role = profileRole(user?.perfil)
      if (!user?.ativo || !role) {
        return response.status(403).json({ error: "Conta sem perfil ativo no TechFix." })
      }

      const { id, nome: name, email } = user
      response.locals.profile = { id, name, email, role }
    } catch {
      return response.status(503).json({ error: "A verificação do perfil está indisponível." })
    }

    next()
  }
}
