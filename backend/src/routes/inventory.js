import { positiveId } from "./clients.js"

function canUseInventory(response) {
  return ["administrator", "technician"].includes(response.locals.profile.role)
}

const forbidden = { error: "Seu perfil não tem acesso ao estoque." }

export function inventoryListRoute(read) {
  return async function inventoryList(_request, response) {
    if (!canUseInventory(response)) return response.status(403).json(forbidden)
    try {
      return response.json({ items: await read() })
    } catch {
      return response.status(503).json({ error: "O catálogo de peças está indisponível." })
    }
  }
}

function pieceData(body, creating) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null
  const keys = Object.keys(body)
  if (!keys.length || keys.some(key => !["name", "sku", "minimum", "unitPrice"].includes(key))) return null
  const piece = {}
  for (const [key, maxLength] of [["name", 120], ["sku", 50]]) {
    if (!creating && !Object.hasOwn(body, key)) continue
    const value = typeof body[key] === "string" ? body[key].trim() : ""
    if (!value || value.length > maxLength || value.includes("\0")) return null
    piece[key] = value
  }
  if (Object.hasOwn(body, "minimum")) {
    if (!Number.isInteger(body.minimum) || body.minimum < 0 || body.minimum > 2147483647) return null
    piece.minimum = body.minimum
  }
  if (Object.hasOwn(body, "unitPrice")) {
    if (body.unitPrice !== null && (typeof body.unitPrice !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(body.unitPrice))) return null
    piece.unitPrice = body.unitPrice
  }
  return piece
}

export function savePieceRoute(save, creating = false) {
  return async function savePiece(request, response) {
    if (!canUseInventory(response)) return response.status(403).json(forbidden)
    const id = creating ? null : positiveId(request.params.id)
    const piece = pieceData(request.body, creating)
    if (!piece || (!creating && !id)) {
      return response.status(400).json({ error: "Confira o nome, o SKU, o estoque mínimo e o preço de referência." })
    }

    const duplicated = { error: "Já existe uma peça com este SKU." }
    try {
      const row = creating ? await save(piece) : await save(id, piece)
      if (!row) return creating ? response.status(409).json(duplicated) :
        response.status(404).json({ error: "Peça não encontrada." })
      return response.status(creating ? 201 : 200).json(row)
    } catch (error) {
      const sqlState = error.meta?.driverAdapterError?.cause?.originalCode ?? error.meta?.code
      if (error.code === "P2002" || sqlState === "23505") return response.status(409).json(duplicated)
      return response.status(503).json({ error: "O cadastro de peças está temporariamente indisponível." })
    }
  }
}

export function stockMovementRoute(record) {
  return async function stockMovement(request, response) {
    if (!canUseInventory(response)) return response.status(403).json(forbidden)
    const body = request.body
    const pieceId = positiveId(body?.pieceId)
    const quantity = positiveId(body?.quantity)
    const type = body?.type === "entrada" ? "ENTRADA" : body?.type === "saida" ? "SAIDA" : null
    const note = typeof body?.note === "string" ? body.note.trim() : ""
    if (!pieceId || !quantity || !type ||
        (body.note != null && typeof body.note !== "string") || note.length > 1000 || note.includes("\0") ||
        Object.keys(body).some(key => !["pieceId", "quantity", "type", "note"].includes(key))) {
      return response.status(400).json({ error: "Selecione uma peça e informe uma quantidade inteira maior que zero." })
    }
    try {
      const result = await record(response.locals.profile.id, { pieceId, quantity, type, note: note || null })
      if (result.kind === "missing") return response.status(404).json({ error: "Peça não encontrada." })
      if (result.kind === "balance") return response.status(409).json({ error: type === "SAIDA" ? "Saldo insuficiente para esta saída." : "A entrada ultrapassa o saldo máximo." })
      return response.status(201).json({ id: result.id, quantity: result.quantity })
    } catch {
      return response.status(503).json({ error: "Não foi possível confirmar a movimentação. Confira o saldo da peça antes de repetir." })
    }
  }
}
