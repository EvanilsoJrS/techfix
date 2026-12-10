import { positiveId } from "./clients.js"

const maximumCents = 99999999999999n

function decimal(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`
}

function validateItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 100) return null
  let total = 0n
  const items = []
  for (const raw of rawItems) {
    if (!raw || !["piece", "service"].includes(raw.type) ||
        !Number.isInteger(raw.quantity) || raw.quantity < 1 || raw.quantity > 2147483647 ||
        typeof raw.unitPrice !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(raw.unitPrice)) return null
    const [whole, cents = ""] = raw.unitPrice.split(".")
    const unitCents = BigInt(whole) * 100n + BigInt(cents.padEnd(2, "0"))
    if (unitCents < 1n) return null
    total += unitCents * BigInt(raw.quantity)
    if (total > maximumCents) return null

    const pieceId = raw.type === "piece" ? positiveId(raw.pieceId) : null
    const description = typeof raw.description === "string" ? raw.description.trim() : ""
    if (raw.type === "piece" && !pieceId) return null
    if (raw.type === "service" && (raw.pieceId != null || !description || description.length > 255 || description.includes("\0"))) return null
    items.push({ pieceId, description, quantity: raw.quantity, unitPrice: decimal(unitCents) })
  }
  return { items, total: decimal(total) }
}

export function budgetRoutes(read, publish) {
  const missing = { error: "Ordem de serviço não encontrada." }
  return {
    async read(request, response) {
      const id = positiveId(request.params.id)
      const profile = response.locals.profile
      if (!id) return response.status(400).json({ error: "Número de ordem inválido." })
      try {
        const budget = await read(id, profile.role === "client" ? profile.id : undefined)
        return budget ? response.json(budget) : response.status(404).json(missing)
      } catch {
        return response.status(503).json({ error: "O orçamento está indisponível." })
      }
    },
    async publish(request, response) {
      const profile = response.locals.profile
      if (profile.role !== "technician") return response.status(403).json({ error: "Apenas técnicos podem publicar orçamentos." })
      const id = positiveId(request.params.id)
      const data = validateItems(request.body?.items)
      if (!id || !data) return response.status(400).json({ error: "Confira os itens. Informe quantidade inteira, preço positivo e uma descrição válida para o serviço." })
      try {
        const result = await publish(id, profile.id, data.items, data.total)
        if (result.kind === "missing") return response.status(404).json(missing)
        if (result.kind === "conflict") return response.status(409).json({ error: "A OS precisa estar em Diagnóstico e sem orçamento publicado." })
        if (result.kind === "invalid-piece") return response.status(409).json({ error: "Uma das peças selecionadas não está mais no catálogo." })
        return response.status(201).json(result.budget)
      } catch {
        return response.status(503).json({ error: "Não foi possível confirmar a publicação. Confira o orçamento da OS antes de tentar novamente." })
      }
    },
  }
}


export function budgetDecisionRoute(decide, approved) {
  return async function budgetDecision(request, response) {
    const profile = response.locals.profile
    if (profile.role !== "client") {
      return response.status(403).json({ error: "Apenas o cliente titular pode responder ao orçamento." })
    }
    const orderId = positiveId(request.params.id)
    if (!orderId) return response.status(400).json({ error: "Número de ordem inválido." })
    try {
      const result = await decide(orderId, profile.id, approved)
      if (result.kind === "missing") return response.status(404).json({ error: "Ordem de serviço não encontrada." })
      if (result.kind === "conflict") {
        return response.status(409).json({ error: "Esta OS não tem um orçamento pendente para decisão." })
      }
      return response.json({ status: result.budgetStatus, orderStatus: result.orderStatus })
    } catch {
      return response.status(503).json({ error: "Não foi possível confirmar a decisão. Consulte o orçamento antes de tentar novamente." })
    }
  }
}
