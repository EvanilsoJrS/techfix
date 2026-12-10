import { positiveId } from "./clients.js"

const errors = {
  "missing-order": [404, "Ordem de serviço não encontrada."],
  "missing-piece": [404, "Peça não encontrada no estoque."],
  "wrong-status": [409, "Só é possível registrar peças em uma OS em manutenção."],
  balance: [409, "Saldo insuficiente para registrar esta peça."],
}

export function orderPartRoutes(read, register) {
  return {
    async read(request, response) {
      if (!["administrator", "technician"].includes(response.locals.profile.role)) {
        return response.status(403).json({ error: "Seu perfil não pode consultar as peças utilizadas." })
      }
      const id = positiveId(request.params.id)
      if (!id) return response.status(400).json({ error: "Número de ordem inválido." })
      try {
        const items = await read(id)
        if (!items) return response.status(404).json({ error: errors["missing-order"][1] })
        return response.json({ items })
      } catch {
        return response.status(503).json({ error: "Não foi possível consultar as peças utilizadas." })
      }
    },
    async register(request, response) {
      const profile = response.locals.profile
      if (profile.role !== "technician") {
        return response.status(403).json({ error: "Apenas técnicos podem registrar peças utilizadas." })
      }
      const id = positiveId(request.params.id)
      const body = request.body
      const pieceId = positiveId(body?.pieceId)
      const quantity = positiveId(body?.quantity)
      const note = typeof body?.note === "string" ? body.note.trim() : ""
      if (!id || !pieceId || !quantity || (body.note != null && typeof body.note !== "string") ||
          note.length > 1000 || note.includes("\0") ||
          Object.keys(body).some(key => !["pieceId", "quantity", "note"].includes(key))) {
        return response.status(400).json({ error: "Selecione uma peça e informe uma quantidade inteira maior que zero." })
      }
      try {
        const result = await register(id, profile.id, { pieceId, quantity, note: note || null })
        if (result.kind === "recorded") return response.status(201).json({ id: result.id, balance: result.balance })
        const [status, error] = errors[result.kind]
        return response.status(status).json({ error })
      } catch {
        return response.status(503).json({ error: "Não foi possível confirmar o registro. Confira as peças utilizadas antes de repetir." })
      }
    },
  }
}
