import { positiveId } from "./clients.js"

const fields = {
  type: ["tipo", 80],
  brand: ["marca", 80],
  model: ["modelo", 100],
  serialNumber: ["numeroSerie", 100],
}

function equipmentData(body, creating) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null
  const keys = Object.keys(body)
  if (!keys.length || keys.some(key => !Object.hasOwn(fields, key) && !(creating && key === "clientId"))) return null
  const data = {}
  if (creating) {
    data.clienteId = positiveId(body.clientId)
    if (!data.clienteId || !["type", "brand", "model"].every(key => Object.hasOwn(body, key))) return null
  }
  for (const [key, [column, maxLength]] of Object.entries(fields)) {
    if (!Object.hasOwn(body, key)) continue
    if (typeof body[key] !== "string" && !(key === "serialNumber" && body[key] === null)) return null
    const value = body[key]?.trim() || ""
    if (value.length > maxLength || (!value && key !== "serialNumber")) return null
    data[column] = value || null
  }
  return data
}

export function listEquipmentRoute(read, ownOnly = false) {
  return async function listEquipment(_request, response) {
    const profile = response.locals.profile
    const permitted = ownOnly ? profile.role === "client" : ["administrator", "technician"].includes(profile.role)
    if (!permitted) return response.status(403).json({ error: "Seu perfil não tem acesso a esta lista." })
    try {
      return response.json({ items: await read(ownOnly ? profile.id : undefined) })
    } catch {
      return response.status(503).json({ error: "A consulta de equipamentos está temporariamente indisponível." })
    }
  }
}

export function saveEquipmentRoute(save, creating = false) {
  return async function saveEquipment(request, response) {
    if (response.locals.profile.role !== "technician") {
      return response.status(403).json({ error: "Apenas técnicos podem cadastrar ou editar equipamentos." })
    }
    const id = creating ? null : positiveId(request.params.id)
    const data = equipmentData(request.body, creating)
    if (!data || (!creating && !id)) {
      return response.status(400).json({ error: "Confira o cliente, o tipo, a marca e o modelo do equipamento." })
    }
    try {
      const record = creating ? await save(data) : await save(id, data)
      return response.status(creating ? 201 : 200).json(record)
    } catch (error) {
      if (error.code === "P2003") return response.status(409).json({ error: "A ficha do cliente selecionado não está disponível." })
      if (error.code === "P2025") return response.status(404).json({ error: "Equipamento não encontrado." })
      return response.status(503).json({ error: "O cadastro de equipamentos está temporariamente indisponível." })
    }
  }
}
