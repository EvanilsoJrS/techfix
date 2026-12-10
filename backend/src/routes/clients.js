const fields = {
  name: ["nome", 120, true],
  email: ["email", 120, true],
  phone: ["telefone", 20, false],
  cpf: ["cpf", 18, false],
  address: ["endereco", 255, false],
}

export function positiveId(value) {
  if (!["number", "string"].includes(typeof value) || !/^[1-9]\d*$/.test(String(value))) return null
  const id = Number(value)
  return id <= 2147483647 ? id : null
}

function clientData(body, creating) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null
  const keys = Object.keys(body)
  if (!keys.length || keys.some(key => !Object.hasOwn(fields, key) && !(creating && key === "userId"))) return null
  const data = {}
  if (creating) {
    data.usuarioId = positiveId(body.userId)
    if (!data.usuarioId || !Object.hasOwn(body, "name") || !Object.hasOwn(body, "email")) return null
  }
  for (const [input, [column, maxLength, required]] of Object.entries(fields)) {
    if (!Object.hasOwn(body, input)) continue
    const raw = body[input]
    if (typeof raw !== "string" && (required || raw !== null)) return null
    let value = raw?.trim() || ""
    if (value.length > maxLength || (required && !value)) return null
    if (input === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null
    if (input === "cpf" && value) {
      if (!/^\d{11}$|^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(value)) return null
      value = value.replace(/[.-]/g, "")
    }
    data[column] = value || null
  }
  return data
}

export function listClientsRoute(read, eligible = false) {
  return async function listClients(_request, response) {
    const { role } = response.locals.profile
    const administrator = role === "administrator"
    if (!administrator && (eligible || role !== "technician")) {
      return response.status(403).json({ error: "Seu perfil não tem acesso a esta lista." })
    }
    try {
      return response.json({ items: await read(administrator) })
    } catch {
      return response.status(503).json({ error: "A consulta de clientes está temporariamente indisponível." })
    }
  }
}

export function saveClientRoute(save, creating = false) {
  return async function saveClient(request, response) {
    if (response.locals.profile.role !== "administrator") {
      return response.status(403).json({ error: "Apenas administradores podem editar fichas de clientes." })
    }
    const data = clientData(request.body, creating)
    const id = creating ? null : positiveId(request.params.id)
    if (!data || (!creating && !id)) {
      return response.status(400).json({ error: "Confira o nome, o e-mail, o CPF e os demais dados da ficha." })
    }
    try {
      const result = creating ? await save(data) : await save(id, data)
      if (!result) {
        return response.status(409).json({ error: "Selecione uma conta Cliente vinculada ao Supabase Auth." })
      }
      return response.status(creating ? 201 : 200).json(result)
    } catch (error) {
      if (error.code === "P2002") {
        return response.status(409).json({ error: "A conta selecionada ou o CPF já pertence a uma ficha." })
      }
      if (error.code === "P2025") return response.status(404).json({ error: "Cliente não encontrado." })
      return response.status(503).json({ error: "O cadastro de clientes está temporariamente indisponível." })
    }
  }
}
