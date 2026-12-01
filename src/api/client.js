import { getAccessToken } from "../services/session.js"

const baseUrl = import.meta.env?.VITE_API_URL?.replace(/\/$/, "")

const hasApi = Boolean(baseUrl)

async function request(path, options = {}) {
  if (!baseUrl) throw new Error("Configure VITE_API_URL para conectar o back-end.")
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Caminho da API inválido.")
  const headers = new Headers(options.headers)
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json")
  headers.set("Authorization", `Bearer ${await getAccessToken()}`)
  let response
  try {
    response = await fetch(baseUrl + path, { ...options, credentials: "omit", headers })
  } catch (cause) {
    const error = new Error("Não foi possível conectar à API do TechFix.", { cause })
    error.status = 0
    throw error
  }
  if (!response.ok) {
    const isUserInvite = path === "/users" && options.method === "POST"
    const isUserEdit = /^\/users\/\d+$/.test(path) && options.method === "PATCH"
    const isClientWrite = (path === "/clients" && options.method === "POST") ||
      (/^\/clients\/\d+$/.test(path) && options.method === "PATCH")
    const isEquipmentWrite = (path === "/equipment" && options.method === "POST") ||
      (/^\/equipment\/\d+$/.test(path) && options.method === "PATCH")
    const isOrderOpen = path === "/orders" && options.method === "POST"
    const isOrderAction = /^\/orders\/\d+\/(status|diagnostic|parts|budget(?:\/(?:approve|reject))?)$/.test(path) && options.method === "POST"
    const isInventoryWrite = (["/inventory", "/inventory/movements"].includes(path) && options.method === "POST") ||
      (/^\/inventory\/\d+$/.test(path) && options.method === "PATCH")
    const isSupportWrite = path === "/support/tickets" && options.method === "POST"
    const operationError = (isUserInvite || isUserEdit || isClientWrite || isEquipmentWrite || isOrderOpen || isOrderAction || isInventoryWrite || isSupportWrite) && [400, 404, 409, 413, 429, 503].includes(response.status)
      ? (await response.json().catch(() => null))?.error
      : null
    const messages = {
      401: "Acesso não autorizado. Confira suas credenciais ou entre novamente.",
      403: "Você não possui permissão para esta operação.",
      404: "Operação indisponível na API do TechFix.",
    }
    const error = new Error(operationError || messages[response.status] || "Não foi possível concluir a operação.")
    error.status = response.status
    throw error
  }
  if (response.status === 204) return null
  return response.json()
}
export { request, hasApi }
