export function usersRoute(readUsers) {
  return async function users(_request, response) {
    if (response.locals.profile.role !== "administrator") {
      return response.status(403).json({ error: "Apenas administradores podem consultar usuários." })
    }

    try {
      return response.json({ items: await readUsers() })
    } catch {
      return response.status(503).json({ error: "A lista de usuários está temporariamente indisponível." })
    }
  }
}

const inviteProfiles = new Map([["technician", "TECNICO"], ["client", "CLIENTE"]])
const editableProfiles = new Map([...inviteProfiles, ["administrator", "ADMINISTRADOR"]])
const inviteErrors = {
  duplicate: [409, "Já existe um cadastro ou convite para este e-mail."],
  "rate-limited": [429, "Limite de convites atingido. Tente novamente mais tarde."],
  unavailable: [503, "O envio de convites está indisponível."],
  uncertain: [503, "O envio não pôde ser confirmado. Verifique a conta no Supabase antes de tentar novamente."],
}

export function inviteUserRoute(createUser) {
  return async function inviteUser(request, response) {
    if (response.locals.profile.role !== "administrator") {
      return response.status(403).json({ error: "Apenas administradores podem convidar usuários." })
    }

    const name = typeof request.body?.name === "string" ? request.body.name.trim() : ""
    const email = typeof request.body?.email === "string" ? request.body.email.trim().toLowerCase() : ""
    const perfil = inviteProfiles.get(request.body?.role)
    if (!name || name.length > 120 || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !perfil) {
      return response.status(400).json({ error: "Informe nome, e-mail válido e perfil Técnico ou Cliente." })
    }

    try {
      const result = await createUser({ name, email, perfil })
      if (result.kind === "sent") return response.status(201).json({ id: result.id })
      const [status, error] = inviteErrors[result.kind]
      return response.status(status).json({ error })
    } catch {
      return response.status(503).json({ error: inviteErrors.uncertain[1] })
    }
  }
}

const updateErrors = {
  forbidden: [403, "Apenas administradores ativos podem editar usuários."],
  missing: [404, "Usuário não encontrado."],
  "self-lockout": [409, "Você pode editar seu nome, mas não pode mudar seu próprio perfil ou desativar sua conta."],
  unlinked: [409, "Vincule esta conta ao Supabase Auth antes de ativá-la."],
  "linked-client": [409, "Esta conta tem uma ficha de cliente vinculada e deve manter o perfil Cliente."],
}

export function updateUserRoute(updateUser) {
  return async function editUser(request, response) {
    const actor = response.locals.profile
    if (actor.role !== "administrator") {
      return response.status(403).json({ error: updateErrors.forbidden[1] })
    }

    const rawId = request.params.id
    const id = Number(rawId)
    const body = request.body
    if (!/^[1-9]\d*$/.test(rawId) || id > 2147483647 || !body || Array.isArray(body) || typeof body !== "object") {
      return response.status(400).json({ error: "Identificador ou dados de edição inválidos." })
    }
    const keys = Object.keys(body)
    if (!keys.length || keys.some(field => !["name", "role", "active"].includes(field))) {
      return response.status(400).json({ error: "Informe apenas nome, perfil ou situação. O e-mail da conta é somente leitura." })
    }

    const changes = {}
    if (Object.hasOwn(body, "name")) {
      const name = typeof body.name === "string" ? body.name.trim() : ""
      if (!name || name.length > 120) return response.status(400).json({ error: "Informe um nome de até 120 caracteres." })
      changes.nome = name
    }
    if (Object.hasOwn(body, "role")) {
      const perfil = editableProfiles.get(body.role)
      if (!perfil) return response.status(400).json({ error: "Selecione um perfil válido." })
      changes.perfil = perfil
    }
    if (Object.hasOwn(body, "active")) {
      if (typeof body.active !== "boolean") return response.status(400).json({ error: "Informe uma situação válida." })
      changes.ativo = body.active
    }

    try {
      const result = await updateUser(actor.id, id, changes)
      if (result.kind === "updated") return response.json(result.user)
      const [status, error] = updateErrors[result.kind]
      return response.status(status).json({ error })
    } catch {
      return response.status(503).json({ error: "A edição de usuários está temporariamente indisponível." })
    }
  }
}
