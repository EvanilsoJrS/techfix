import { request } from "../api/client.js"

const endpoints = {
  dashboard: "/dashboard", users: "/users", clients: "/clients",
  "eligible-client-users": "/clients/eligible-users",
  equipment: "/equipment", orders: "/orders", inventory: "/inventory", "budget-pieces": "/inventory",
  "my-orders": "/me/orders", "my-equipment": "/me/equipment",
}
function list(screen) {
  return request(endpoints[screen])
}
function create(resource, data) {
  if (!endpoints[resource]) throw new Error("Recurso inválido.")
  return request(endpoints[resource], { method: "POST", body: JSON.stringify(data) })
}
function orderAction(id, action, data) {
  const actions = ["status", "diagnostic", "parts", "budget", "budget/approve", "budget/reject"]
  if (!id || !actions.includes(action)) throw new Error("Operação inválida.")
  return request("/orders/" + encodeURIComponent(id) + "/" + action, {
    method: "POST", body: JSON.stringify(data),
  })
}
function orderSection(id, section) {
  const suffix = { "order-history": "/history", diagnostic: "/diagnostic", budget: "/budget", "used-parts": "/parts" }
  if (!id || !suffix[section]) throw new Error("Selecione uma ordem de serviço.")
  return request("/orders/" + encodeURIComponent(id) + suffix[section])
}
export { list, create, orderAction, orderSection, endpoints }

export function normalizeOrderBudget(result) {
  if (result === null || result?.status === "none") return { status: "none", items: [] }
  const status = ({ PENDENTE: "pending", APROVADO: "approved", REJEITADO: "rejected" })[result?.status] || result?.status
  if (!["pending", "approved", "rejected"].includes(status) || !Array.isArray(result?.items) ||
    result.total == null || !Number.isFinite(Number(result.total))) {
    throw new Error("Resposta de orçamento inválida.")
  }
  return { ...result, status }
}
