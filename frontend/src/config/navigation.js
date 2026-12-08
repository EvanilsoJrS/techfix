import { hasRole } from "./permissions.js"

const navigationByRole = {
  administrator: [
    ["Dashboard", "dashboard", "dashboard"],
    ["Clientes", "user", "clients"],
    ["Equipamentos", "monitor", "equipment"],
    ["Ordens de serviço", "clipboard", "orders"],
    ["Estoque", "package", "inventory"],
    ["Usuários", "users", "users"],
  ],
  technician: [
    ["Dashboard", "dashboard", "dashboard"],
    ["Clientes", "user", "clients"],
    ["Equipamentos", "monitor", "equipment"],
    ["Ordens de serviço", "clipboard", "orders"],
    ["Estoque", "package", "inventory"],
    ["Suporte externo", "headphones", "support"],
  ],
  client: [
    ["Abrir OS", "plus", "order-form"],
    ["Minhas OS", "clipboard", "my-orders"],
    ["Meus equipamentos", "monitor", "my-equipment"],
  ],
}

function rootScreen(screen) {
  if (["user-form"].includes(screen)) return "users"
  if (["client-detail", "client-form"].includes(screen)) return "clients"
  if (screen === "equipment-form") return "equipment"
  if (screen === "my-equipment")
    return hasRole("client") ? "my-equipment" : "equipment"
  if (screen === "order-form")
    return hasRole("client") ? "order-form" : "orders"
  if (
    [
      "order-detail",
      "order-status",
      "diagnostic",
      "order-history",
      "budget",
      "used-parts",
    ].includes(screen)
  )
    return "orders"
  if (screen === "my-orders") return hasRole("client") ? "my-orders" : "orders"
  if (["stock-movement", "piece-form"].includes(screen)) return "inventory"
  return screen
}
export { navigationByRole, rootScreen }
