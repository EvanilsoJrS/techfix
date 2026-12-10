import { positiveId } from "./clients.js"

export function listOrdersRoute(read, ownOnly = false) {
  return async function listOrders(_request, response) {
    const { role, id } = response.locals.profile
    const allowed = ownOnly ? role === "client" : ["administrator", "technician"].includes(role)
    if (!allowed) return response.status(403).json({ error: "Seu perfil não tem acesso a esta lista." })
    try {
      return response.json({ items: await read(ownOnly ? id : undefined) })
    } catch {
      return response.status(503).json({ error: "A lista de ordens está indisponível." })
    }
  }
}

export function openOrderRoute(create) {
  return async function openOrder(request, response) {
    const profile = response.locals.profile
    if (profile.role !== "client") {
      return response.status(403).json({ error: "Apenas clientes podem solicitar ordens de serviço." })
    }
    const body = request.body
    const equipmentId = positiveId(body?.equipmentId)
    const description = typeof body?.description === "string" ? body.description.trim() : ""
    if (!equipmentId || !description || description.length > 2000 || description.includes("\0") ||
        Object.keys(body ?? {}).some(key => !["equipmentId", "description"].includes(key))) {
      return response.status(400).json({ error: "Selecione um equipamento e descreva o problema em até 2.000 caracteres." })
    }
    try {
      const order = await create(profile.id, equipmentId, description)
      if (!order) return response.status(404).json({ error: "Equipamento indisponível na sua ficha." })
      return response.status(201).json(order)
    } catch {
      return response.status(503).json({ error: "Não foi possível confirmar a abertura. Confira Minhas ordens antes de tentar novamente." })
    }
  }
}

const statusChanges = new Map([
  ["DIAGNOSTICO", { previous: "RECEBIDA", event: "Diagnóstico iniciado" }],
  ["AGUARDANDO_PECA", { previous: "EM_MANUTENCAO", event: "Ordem aguardando peça" }],
  ["EM_MANUTENCAO", { previous: "AGUARDANDO_PECA", event: "Manutenção retomada" }],
  ["CONCLUIDA", { previous: "EM_MANUTENCAO", event: "Reparo concluído" }],
  ["ENTREGUE", { previous: "CONCLUIDA", event: "Equipamento entregue" }],
])

export function changeOrderStatusRoute(changeStatus) {
  return async function changeOrderStatus(request, response) {
    const profile = response.locals.profile
    if (profile.role !== "technician") {
      return response.status(403).json({ error: "Apenas técnicos podem atualizar o status da OS." })
    }
    const orderId = positiveId(request.params.id)
    const body = request.body
    const note = typeof body?.note === "string" ? body.note.trim() : ""
    const transition = statusChanges.get(body?.status)
    if (!orderId || !transition ||
        (body.note !== undefined && typeof body.note !== "string") ||
        note.length > 1000 || note.includes("\0") ||
        Object.keys(body).some(key => !["status", "note"].includes(key))) {
      return response.status(400).json({ error: "Selecione um novo status válido e, se desejar, informe uma observação de até 1.000 caracteres." })
    }
    try {
      const description = note ? `${transition.event}: ${note}` : transition.event
      const result = await changeStatus(profile.id, orderId, { previous: transition.previous, status: body.status, description })
      if (result === "missing") return response.status(404).json({ error: "Ordem de serviço não encontrada." })
      if (result === "conflict") return response.status(409).json({ error: "A mudança não é permitida neste status da OS. Atualize a lista." })
      return response.json({ id: orderId, status: body.status })
    } catch {
      return response.status(503).json({ error: "Não foi possível confirmar a mudança. Confira o status atual antes de tentar novamente." })
    }
  }
}

export function orderDiagnosticRoutes(read, record) {
  const unavailable = { error: "O diagnóstico está temporariamente indisponível." }
  const forbidden = { error: "Apenas técnicos podem consultar e registrar o laudo." }
  const missing = { error: "Ordem de serviço não encontrada." }

  return {
    async list(request, response) {
      if (response.locals.profile.role !== "technician") return response.status(403).json(forbidden)
      const id = positiveId(request.params.id)
      if (!id) return response.status(400).json({ error: "Número de ordem inválido." })
      try {
        const items = await read(id)
        if (!items) return response.status(404).json(missing)
        return response.json({ items })
      } catch {
        return response.status(503).json(unavailable)
      }
    },
    async create(request, response) {
      const technician = response.locals.profile
      if (technician.role !== "technician") return response.status(403).json(forbidden)
      const id = positiveId(request.params.id)
      const body = request.body
      const description = typeof body?.description === "string" ? body.description.trim() : ""
      const procedures = typeof body?.procedures === "string" ? body.procedures.trim() : ""
      if (!id || !description || description.length > 2000 || procedures.length > 2000 ||
          description.includes("\0") || procedures.includes("\0") ||
          (body.procedures != null && typeof body.procedures !== "string") ||
          Object.keys(body).some(key => !["description", "procedures"].includes(key))) {
        return response.status(400).json({ error: "Informe o laudo e, se desejar, os procedimentos. Use até 2.000 caracteres por campo." })
      }
      try {
        const result = await record(id, technician.id, description, procedures || null)
        if (!result.found) return response.status(404).json(missing)
        if (result.id === null) return response.status(409).json({ error: "A OS precisa estar em Diagnóstico para registrar um laudo." })
        return response.status(201).json({ id: result.id })
      } catch {
        return response.status(503).json(unavailable)
      }
    },
  }
}

export function orderHistoryRoute(read) {
  return async function orderHistory(request, response) {
    const { id, role } = response.locals.profile
    const orderId = positiveId(request.params.id)
    if (!orderId) return response.status(400).json({ error: "Número de ordem inválido." })
    try {
      const items = await read(orderId, role === "client" ? id : undefined)
      if (!items) return response.status(404).json({ error: "Ordem de serviço não encontrada." })
      return response.json({ items })
    } catch {
      return response.status(503).json({ error: "O histórico da ordem está indisponível." })
    }
  }
}
